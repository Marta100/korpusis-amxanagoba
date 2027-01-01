"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ASSIGNABLE_ROLES, isAdminCollection, type AdminCollection } from "@/lib/admin";
import { hashPassword } from "@/lib/auth/providers/credentials";
import { firstBilledMonth, newApartments, newInviteCode } from "@/lib/building";
import { isValidDate, today } from "@/lib/dates";
import { collections, isDuplicateKey } from "@/lib/db";
import { deleteImage, saveImage } from "@/lib/files";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { coveredMonths, SERVICE_MONTHS, serviceFee } from "@/lib/service";
import {
  ISSUE_STATUSES, PAYMENT_METHODS, PRIORITIES, SUGGESTION_STATUSES, USER_STATUSES,
  type ActionResult, type ApartmentDoc, type LocalizedText, type UserDoc,
} from "@/lib/types";
import {
  authorOf, bothOrNoBankFields, buildingFields, emailSchema, expenseSchema, fail, issueSchema, keepText, nameSchema, parseGel, passwordSchema,
  statusNoteSchema, suggestionSchema, whole, withUser,
} from "./guard";

const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const buildingSchema = buildingFields.extend({
  floors: whole(60), billingStart: monthSchema.or(z.literal("")),
  inviteCode: z.string().trim().toUpperCase().regex(/^([A-Z0-9]{6,20})?$/),
}).refine(bothOrNoBankFields);
const unitsSchema = z.object({ apartmentCount: whole(500), apartmentsPerFloor: whole(500) });

const text = (form: FormData, name: string) => String(form.get(name) ?? "");
const validAmount = (tetri: number) => tetri >= 1 && tetri <= 100_000_000;
const pastDate = (date: string) => isValidDate(date) && date <= today();

/** A new record takes its building from the form; an existing one stays where it is. */
async function buildingFor(form: FormData, existing: { buildingId: string } | null) {
  return (await collections()).buildings.findOne({ _id: existing?.buildingId ?? text(form, "building") });
}

const apartmentFor = async (form: FormData, buildingId: string): Promise<ApartmentDoc | null> =>
  (await collections()).apartments.findOne({ buildingId, number: Number(text(form, "apartmentNumber")) });

/** Keeps the apartment named after someone who really lives there, as approving and deactivating do for the chairperson. */
async function renameApartment(apartmentId: string) {
  const { apartments, users } = await collections();
  const [apartment, residents] = await Promise.all([
    apartments.findOne({ _id: apartmentId }),
    users.find({ apartmentId, pending: { $ne: true }, deactivatedAt: { $exists: false } }).sort({ createdAt: 1 }).toArray(),
  ]);
  if (!apartment || residents.some((r) => pick(r.name, "ka") === pick(apartment.owner, "ka"))) return;
  await apartments.updateOne({ _id: apartmentId }, { $set: { owner: residents[0]?.name ?? "" } });
}

/** `id` is empty for a new record. */
type Save = (admin: UserDoc, form: FormData, id: string) => Promise<ActionResult>;

const SAVE: Record<AdminCollection, Save> = {
  async buildings(_admin, form, id) {
    const { apartments, buildings } = await collections();
    const values = Object.fromEntries(form);
    const input = buildingSchema.safeParse(values);
    if (!input.success) return fail("invalid");
    const old = id ? await buildings.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const { buildingName, address, bankRecipient, iban, inviteCode, billingStart, ...numbers } = input.data;
    const { locale } = await getI18n();
    const keep = (before: LocalizedText | undefined, next: string) => (before ? keepText(before, next, locale) : next);
    const fields = {
      ...numbers, name: keep(old?.name, buildingName), address: keep(old?.address, address),
      inviteCode: inviteCode || old?.inviteCode || newInviteCode(),
      billingStart: billingStart || old?.billingStart || firstBilledMonth(today(), numbers.dueDay),
      ...(iban ? { bankAccount: { recipient: keep(old?.bankAccount?.recipient, bankRecipient), iban } } : {}),
    };
    if (old) {
      await buildings.updateOne({ _id: id }, { $set: fields, ...(iban ? {} : { $unset: { bankAccount: "" } }) });
      return { ok: true };
    }
    const units = unitsSchema.safeParse(values);
    if (!units.success) return fail("invalid");
    const { apartmentCount, apartmentsPerFloor } = units.data;
    if (apartmentCount > fields.floors * apartmentsPerFloor) return fail("tooManyApartments");
    const _id = randomUUID();
    await buildings.insertOne({ _id, ...fields });
    await apartments.insertMany(newApartments(_id, apartmentCount, fields.floors, apartmentsPerFloor));
    return { ok: true };
  },

  async apartments(_admin, form, id) {
    const { apartments, users } = await collections();
    const old = id ? await apartments.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const building = await buildingFor(form, old);
    if (!building) return fail("invalid");
    const input = z.object({ number: whole(9999), floor: whole(building.floors), owner: z.string().trim().max(80) }).safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    if (!old) {
      await apartments.insertOne({ _id: randomUUID(), buildingId: building._id, ...input.data });
      return { ok: true };
    }
    const { locale } = await getI18n();
    await apartments.updateOne({ _id: id }, { $set: { ...input.data, owner: keepText(old.owner, input.data.owner, locale) } });
    // Accounts carry a copy of the number.
    if (old.number !== input.data.number) await users.updateMany({ apartmentId: id }, { $set: { apartmentNumber: input.data.number } });
    return { ok: true };
  },

  async users(_admin, form, id) {
    const { users } = await collections();
    const old = id ? await users.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    if (old?.role === "admin") return fail("adminAccess");
    const input = z.object({ name: nameSchema, email: emailSchema, role: z.enum(ASSIGNABLE_ROLES), status: z.enum(USER_STATUSES) }).safeParse(Object.fromEntries(form));
    const password = text(form, "password");
    if (!input.success || ((password || !old) && !passwordSchema.safeParse(password).success)) return fail("invalid");
    const { name, email, role, status } = input.data;
    const building = await buildingFor(form, old);
    if (!building) return fail("invalid");
    const apartment = await apartmentFor(form, building._id);
    if (!apartment) return fail("badApartment");

    const hasPassword = Boolean(password || old?.passwordHash);
    const { locale } = await getI18n();
    const fields = {
      name: old ? keepText(old.name, name, locale) : name, email, role, apartmentId: apartment._id, apartmentNumber: apartment.number,
      identities: [
        ...(old?.identities.filter((i) => i.provider !== "credentials") ?? []),
        ...(hasPassword ? [{ provider: "credentials", providerId: email }] : []),
      ],
      ...(password ? { passwordHash: await hashPassword(password) } : {}),
      ...(status === "pending" ? { pending: true } : {}),
      ...(status === "deactivated" ? { deactivatedAt: old?.deactivatedAt ?? new Date() } : {}),
    };
    try {
      if (old) {
        await users.updateOne({ _id: id }, {
          $set: fields,
          $unset: {
            ...(status === "pending" ? {} : { pending: "" }), ...(status === "deactivated" ? {} : { deactivatedAt: "" }),
            ...(password ? { failedSignIns: "", lockedUntil: "" } : {}),
          },
        });
      } else await users.insertOne({ _id: randomUUID(), buildingId: building._id, ...fields, createdAt: new Date() });
    } catch (error) {
      if (isDuplicateKey(error)) return fail("emailTaken");
      throw error;
    }
    for (const apartmentId of new Set([apartment._id, old?.apartmentId ?? apartment._id])) await renameApartment(apartmentId);
    return { ok: true };
  },

  async servicePayments(admin, form, id) {
    const { apartments, servicePayments } = await collections();
    const old = id ? await servicePayments.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const input = z.object({ period: monthSchema, months: z.enum(SERVICE_MONTHS).transform(Number), method: z.enum(PAYMENT_METHODS) }).safeParse(Object.fromEntries(form));
    const building = await buildingFor(form, old);
    if (!input.success || !building) return fail("invalid");
    const amount = text(form, "amount").trim()
      ? parseGel(form.get("amount"))
      : serviceFee(await apartments.countDocuments({ buildingId: building._id })) * input.data.months;
    if (!validAmount(amount)) return fail("amount");
    const paidOn = text(form, "paidOn");
    if (!pastDate(paidOn)) return fail("date");
    const taken = new Set((await servicePayments.find({ buildingId: building._id, _id: { $ne: id } }).toArray()).flatMap(coveredMonths));
    if (coveredMonths(input.data).some((month) => taken.has(month))) return fail("alreadyPaid");
    const fields = { ...input.data, amount, paidOn };
    try {
      if (old) await servicePayments.updateOne({ _id: id }, { $set: fields });
      else await servicePayments.insertOne({ _id: randomUUID(), buildingId: building._id, ...fields, recordedBy: admin._id });
    } catch (error) {
      if (isDuplicateKey(error)) return fail("alreadyPaid");
      throw error;
    }
    return { ok: true };
  },

  async payments(admin, form, id) {
    const { payments } = await collections();
    const old = id ? await payments.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const input = z.object({ period: monthSchema, method: z.enum(PAYMENT_METHODS) }).safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    const amount = parseGel(form.get("amount"));
    if (!validAmount(amount)) return fail("amount");
    const paidOn = text(form, "paidOn");
    if (!pastDate(paidOn)) return fail("date");
    const building = await buildingFor(form, old);
    if (!building) return fail("invalid");
    const apartment = await apartmentFor(form, building._id);
    if (!apartment) return fail("badApartment");
    const fields = { ...input.data, amount, paidOn, apartmentId: apartment._id };
    try {
      if (old) await payments.updateOne({ _id: id }, { $set: fields });
      else await payments.insertOne({ _id: randomUUID(), buildingId: building._id, ...fields, recordedBy: admin._id });
    } catch (error) {
      if (isDuplicateKey(error)) return fail("alreadyPaid");
      throw error;
    }
    return { ok: true };
  },

  async expenses(admin, form, id) {
    const { expenses } = await collections();
    const old = id ? await expenses.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const input = expenseSchema.safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    const amount = parseGel(form.get("amount"));
    if (!validAmount(amount)) return fail("amount");
    const date = text(form, "date");
    if (!pastDate(date)) return fail("date");
    const building = await buildingFor(form, old);
    if (!building) return fail("invalid");
    const owner = { ...admin, buildingId: building._id };
    const image = await saveImage(owner, form.get("image"));
    if (image.error) return fail(image.error);
    const fields = { ...input.data, amount, date, ...(image.url ? { receiptUrl: image.url } : {}) };
    if (!old) {
      await expenses.insertOne({ _id: randomUUID(), buildingId: building._id, ...fields, createdAt: new Date() });
      return { ok: true };
    }
    const { locale } = await getI18n();
    const drop = Boolean(image.url) || form.get("removeImage") === "on";
    await expenses.updateOne({ _id: id }, {
      $set: { ...fields, title: keepText(old.title, fields.title, locale), description: keepText(old.description, fields.description, locale) },
      ...(drop && !image.url ? { $unset: { receiptUrl: true } } : {}),
    });
    if (drop) await deleteImage(owner, old.receiptUrl);
    return { ok: true };
  },

  async issues(admin, form, id) {
    const { issues } = await collections();
    const old = id ? await issues.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const input = issueSchema.extend({ status: z.enum(ISSUE_STATUSES) }).safeParse(Object.fromEntries(form));
    const building = await buildingFor(form, old);
    if (!input.success || !building) return fail("invalid");
    const floor = text(form, "floor") === "" ? null : Number(text(form, "floor"));
    if (floor !== null && (!Number.isInteger(floor) || floor < 0 || floor > building.floors)) return fail("invalid");
    const owner = { ...admin, buildingId: building._id };
    const image = await saveImage(owner, form.get("image"));
    if (image.error) return fail(image.error);
    const now = new Date();
    const author = authorOf(admin);
    const entry = { status: input.data.status, at: now, by: author };
    const fields = { ...input.data, floor, updatedAt: now, ...(image.url ? { photoUrl: image.url } : {}) };
    if (!old) {
      await issues.insertOne({ _id: randomUUID(), buildingId: building._id, ...fields, reporter: author, votes: [], history: [entry], comments: [], createdAt: now });
      return { ok: true };
    }
    const { locale } = await getI18n();
    const drop = Boolean(image.url) || form.get("removeImage") === "on";
    await issues.updateOne({ _id: id }, {
      $set: {
        ...fields, title: keepText(old.title, fields.title, locale), description: keepText(old.description, fields.description, locale),
        location: keepText(old.location, fields.location, locale),
      },
      ...(old.status !== fields.status ? { $push: { history: entry } } : {}),
      ...(drop && !image.url ? { $unset: { photoUrl: true } } : {}),
    });
    if (drop) await deleteImage(owner, old.photoUrl);
    return { ok: true };
  },

  async suggestions(admin, form, id) {
    const { suggestions } = await collections();
    const old = id ? await suggestions.findOne({ _id: id }) : null;
    if (id && !old) return fail("notFound");
    const input = suggestionSchema.extend({
      status: z.enum(SUGGESTION_STATUSES), statusNote: statusNoteSchema, priority: z.literal("").transform(() => null).or(z.enum(PRIORITIES)),
    }).safeParse(Object.fromEntries(form));
    const building = await buildingFor(form, old);
    if (!input.success || !building) return fail("invalid");
    if (!old) {
      await suggestions.insertOne({ _id: randomUUID(), buildingId: building._id, ...input.data, author: authorOf(admin), votes: [], createdAt: new Date() });
      return { ok: true };
    }
    const { locale } = await getI18n();
    const { title, description, statusNote, ...rest } = input.data;
    await suggestions.updateOne({ _id: id }, {
      $set: {
        ...rest, title: keepText(old.title, title, locale), description: keepText(old.description, description, locale),
        statusNote: keepText(old.statusNote ?? "", statusNote, locale),
      },
    });
    return { ok: true };
  },

  async files(admin, form, id) {
    const { expenses, files, issues } = await collections();
    const old = id ? await files.findOne({ _id: id }, { projection: { buildingId: 1 } }) : null;
    if (id && !old) return fail("notFound");
    const building = await buildingFor(form, old);
    if (!building) return fail("invalid");
    const image = await saveImage({ ...admin, buildingId: building._id }, form.get("image"));
    if (!image.url) return fail(image.error ?? "imageType");
    if (!old) return { ok: true };
    // Browsers keep photos for a year, so a replacement gets a new address and the records using it follow.
    const url = `/api/files/${id}`;
    await expenses.updateMany({ receiptUrl: url }, { $set: { receiptUrl: image.url } });
    await issues.updateMany({ photoUrl: url }, { $set: { photoUrl: image.url } });
    await files.deleteOne({ _id: id });
    return { ok: true };
  },
};

export async function saveRecord(collection: AdminCollection, form: FormData): Promise<ActionResult> {
  return withUser("admin", async (admin) => {
    if (!isAdminCollection(collection)) return fail("notFound");
    try {
      return await SAVE[collection](admin, form, text(form, "id"));
    } catch (error) {
      if (isDuplicateKey(error)) return fail("duplicate");
      throw error;
    }
  });
}

type Remove = (admin: UserDoc, id: string) => Promise<ActionResult>;
const removed = (deleted: unknown): ActionResult => (deleted ? { ok: true } : fail("notFound"));

const REMOVE: Record<AdminCollection, Remove> = {
  async buildings(_admin, id) {
    const { buildings, users, apartments, servicePayments, payments, expenses, issues, suggestions, files } = await collections();
    // Accounts go first so nobody can sign in to a half-deleted building; the building goes last so a failed delete can be repeated.
    await users.deleteMany({ buildingId: id });
    await Promise.all([apartments, servicePayments, payments, expenses, issues, suggestions, files].map((c) => (c as typeof apartments).deleteMany({ buildingId: id })));
    return removed((await buildings.deleteOne({ _id: id })).deletedCount);
  },
  async apartments(_admin, id) {
    const { apartments, payments, users } = await collections();
    if ((await users.findOne({ apartmentId: id })) || (await payments.findOne({ apartmentId: id }))) return fail("inUse");
    return removed((await apartments.deleteOne({ _id: id })).deletedCount);
  },
  async users(admin, id) {
    if (id === admin._id) return fail("adminAccess");
    const user = await (await collections()).users.findOneAndDelete({ _id: id });
    if (user) await renameApartment(user.apartmentId);
    return removed(user);
  },
  servicePayments: async (_admin, id) => removed((await (await collections()).servicePayments.deleteOne({ _id: id })).deletedCount),
  payments: async (_admin, id) => removed((await (await collections()).payments.deleteOne({ _id: id })).deletedCount),
  async expenses(admin, id) {
    const expense = await (await collections()).expenses.findOneAndDelete({ _id: id });
    if (expense) await deleteImage({ ...admin, buildingId: expense.buildingId }, expense.receiptUrl);
    return removed(expense);
  },
  async issues(admin, id) {
    const issue = await (await collections()).issues.findOneAndDelete({ _id: id });
    if (issue) await deleteImage({ ...admin, buildingId: issue.buildingId }, issue.photoUrl);
    return removed(issue);
  },
  suggestions: async (_admin, id) => removed((await (await collections()).suggestions.deleteOne({ _id: id })).deletedCount),
  async files(_admin, id) {
    const { expenses, files, issues } = await collections();
    const url = `/api/files/${id}`;
    await expenses.updateMany({ receiptUrl: url }, { $unset: { receiptUrl: true } });
    await issues.updateMany({ photoUrl: url }, { $unset: { photoUrl: true } });
    return removed((await files.deleteOne({ _id: id })).deletedCount);
  },
};

export async function deleteRecord(collection: AdminCollection, id: string): Promise<ActionResult> {
  return withUser("admin", async (admin) => (isAdminCollection(collection) ? REMOVE[collection](admin, String(id)) : fail("notFound")));
}
