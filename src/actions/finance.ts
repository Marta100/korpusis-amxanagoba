"use server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getBilling } from "@/lib/billing";
import { isDemoMode } from "@/lib/config";
import { getBuilding } from "@/lib/data";
import { isValidDate, today } from "@/lib/dates";
import { collections, isDuplicateKey } from "@/lib/db";
import { deleteImage, saveImage } from "@/lib/files";
import { pick } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { EXPENSE_CATEGORIES, type ActionResult, type LocalizedText, type PaymentMethod, type UserDoc } from "@/lib/types";
import { fail, withUser } from "./guard";

const expenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000),
  category: z.enum(EXPENSE_CATEGORIES),
});

/** Creates an expense, or updates one when the form carries an id. */
export async function saveExpense(form: FormData): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const input = expenseSchema.safeParse({
      title: form.get("title"), description: form.get("description") ?? "", category: form.get("category"),
    });
    if (!input.success) return fail("invalid");
    const amountText = String(form.get("amount") ?? "").trim().replace(",", ".");
    const amount = /^\d{1,7}(\.\d{1,2})?$/.test(amountText) ? Math.round(Number(amountText) * 100) : 0;
    if (amount < 1 || amount > 100_000_000) return fail("amount");
    const date = String(form.get("date") ?? "");
    if (!isValidDate(date) || date > today()) return fail("date");

    const { expenses } = await collections();
    const id = String(form.get("id") ?? "");
    const existing = id ? await expenses.findOne({ _id: id, buildingId: user.buildingId }) : null;
    if (id && !existing) return fail("notFound");

    const image = await saveImage(user, form.get("receipt"));
    if (image.error) return fail(image.error);

    if (!existing) {
      const _id = randomUUID();
      await expenses.insertOne({
        _id, buildingId: user.buildingId, ...input.data, amount, date, createdAt: new Date(),
        ...(image.url ? { receiptUrl: image.url } : {}),
      });
      return { ok: true, id: _id };
    }

    // Keep both languages of seeded text unless the person really changed it.
    const { locale } = await getI18n();
    const keep = (old: LocalizedText, next: string) => (pick(old, locale) === next ? old : next);
    const dropReceipt = Boolean(image.url) || form.get("removeReceipt") === "on";
    await expenses.updateOne({ _id: id, buildingId: user.buildingId }, {
      $set: {
        title: keep(existing.title, input.data.title), description: keep(existing.description, input.data.description),
        category: input.data.category, amount, date, ...(image.url ? { receiptUrl: image.url } : {}),
      },
      ...(dropReceipt && !image.url ? { $unset: { receiptUrl: true } } : {}),
    });
    if (dropReceipt) await deleteImage(user, existing.receiptUrl);
    return { ok: true, id };
  });
}

export async function deleteExpense(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const removed = await (await collections()).expenses.findOneAndDelete({ _id: String(id), buildingId: user.buildingId });
    if (!removed) return fail("notFound");
    await deleteImage(user, removed.receiptUrl);
    return { ok: true };
  });
}

/** Only months that are really unpaid are accepted; the amount always comes from the building's fee. */
async function addPayments(user: UserDoc, apartmentId: string, periods: string[], method: PaymentMethod): Promise<ActionResult> {
  const { apartments, payments } = await collections();
  const [building, apartment, paid] = await Promise.all([
    getBuilding(user),
    apartments.findOne({ _id: apartmentId, buildingId: user.buildingId }),
    payments.find({ apartmentId }).toArray(),
  ]);
  if (!apartment) return fail("notFound");
  const date = today();
  const { unpaid } = getBilling(building, new Set(paid.map((p) => p.period)), date);
  const selected = [...new Set(periods)];
  if (!selected.length) return fail("noMonths");
  if (selected.some((p) => !unpaid.includes(p))) return fail("alreadyPaid");
  try {
    await payments.insertMany(selected.map((period) => ({
      _id: randomUUID(), buildingId: user.buildingId, apartmentId, period, amount: building.monthlyFee, method,
      paidOn: date, recordedBy: method === "online" ? null : user._id,
    })));
  } catch (error) {
    if (isDuplicateKey(error)) return fail("alreadyPaid");
    throw error;
  }
  return { ok: true };
}

/** Simulated: records the payment without charging anyone. Disabled when DEMO_MODE=false. */
export async function payOnline(periods: string[]): Promise<ActionResult> {
  return withUser("any", async (user) => {
    if (!isDemoMode()) return fail("demoDisabled");
    const input = z.array(z.string()).safeParse(periods);
    if (!input.success) return fail("invalid");
    return addPayments(user, user.apartmentId, input.data, "online");
  });
}

export async function recordPayment(form: FormData): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const method = z.enum(["cash", "transfer"]).safeParse(form.get("method"));
    if (!method.success) return fail("invalid");
    return addPayments(user, String(form.get("apartmentId")), form.getAll("period").map(String), method.data);
  });
}

export async function deletePayment(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const result = await (await collections()).payments.deleteOne({ _id: String(id), buildingId: user.buildingId });
    return result.deletedCount ? { ok: true } : fail("notFound");
  });
}
