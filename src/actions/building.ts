"use server";
import { getBuilding } from "@/lib/data";
import { collections } from "@/lib/db";
import { getI18n } from "@/lib/i18n/server";
import type { ActionResult } from "@/lib/types";
import { bothOrNoBankFields, buildingFields, fail, keepText, withUser } from "./guard";

const schema = buildingFields.refine(bothOrNoBankFields);

/** Floors and apartments are left out: payments and accounts already point at them. */
export async function saveBuilding(form: FormData): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const input = schema.safeParse(Object.fromEntries(form));
    if (!input.success) return fail("invalid");
    const { buildingName, address, bankRecipient, iban, ...numbers } = input.data;
    const [old, { locale }] = await Promise.all([getBuilding(user), getI18n()]);
    await (await collections()).buildings.updateOne({ _id: user.buildingId }, {
      $set: {
        ...numbers, name: keepText(old.name, buildingName, locale), address: keepText(old.address, address, locale),
        ...(iban ? { bankAccount: { recipient: keepText(old.bankAccount?.recipient ?? "", bankRecipient, locale), iban } } : {}),
      },
      ...(iban ? {} : { $unset: { bankAccount: "" } }),
    });
    return { ok: true };
  });
}
