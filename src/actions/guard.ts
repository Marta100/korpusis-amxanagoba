import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { pick } from "@/lib/i18n";
import {
  EXPENSE_CATEGORIES, isAdmin, isChairperson, ISSUE_CATEGORIES, PRIORITIES, SUGGESTION_CATEGORIES,
  type ActionResult, type Author, type Locale, type LocalizedText, type Role, type UserDoc,
} from "@/lib/types";

export const fail = (error: string): ActionResult => ({ ok: false, error });

export const statusNoteSchema = z.string().trim().max(500);

/** "12.50" or "12,50" GEL to tetri; NaN when it is not a valid amount. */
export const parseGel = (value: unknown) => {
  const text = String(value ?? "").trim().replace(",", ".");
  return /^\d{1,7}(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : NaN;
};

export const whole = (max: number) => z.coerce.number().int().min(1).max(max);

export const nameSchema = z.string().trim().min(2).max(80);
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(200));
// bcrypt only reads the first 72 bytes, so longer passwords are refused instead of silently cut.
export const passwordSchema = z.string().min(8).refine((p) => new TextEncoder().encode(p).length <= 72);

export const expenseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().max(1000),
  category: z.enum(EXPENSE_CATEGORIES),
});
export const issueSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  location: z.string().trim().min(2).max(120),
  category: z.enum(ISSUE_CATEGORIES),
  priority: z.enum(PRIORITIES),
});
export const suggestionSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(3).max(2000),
  category: z.enum(SUGGESTION_CATEGORIES),
});

/** What the chairperson enters at registration and can change later. */
export const buildingFields = z.object({
  buildingName: z.string().trim().min(2).max(80),
  address: z.string().trim().min(2).max(160),
  dueDay: whole(28),
  monthlyFee: z.preprocess(parseGel, z.number().min(1).max(100_000_000)),
  openingBalance: z.preprocess(parseGel, z.number().max(100_000_000)),
  bankRecipient: z.string().trim().max(120),
  iban: z.string().transform((s) => s.replace(/\s/g, "").toUpperCase()).pipe(z.string().regex(/^([A-Z]{2}\d{2}[A-Z0-9]{11,30})?$/)),
});
export const bothOrNoBankFields = (b: { bankRecipient: string; iban: string }) => !b.bankRecipient === !b.iban;

/** Keeps both languages of bilingual text unless the person really changed it. */
export const keepText = (old: LocalizedText, next: string, locale: Locale) => (pick(old, locale) === next ? old : next);

export const authorOf = (user: UserDoc): Author => ({
  userId: user._id, name: user.name, role: user.role, apartmentNumber: user.apartmentNumber,
});

/** Server Actions are public endpoints, so every one that needs a user goes through here. */
export async function withUser(role: Role | "any", run: (user: UserDoc) => Promise<ActionResult>): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("unauthorized");
  // The admin has no building, so the actions of a building are closed to them too.
  if (isAdmin(user) !== (role === "admin") || (role === "chairperson" && !isChairperson(user))) return fail("forbidden");
  const result = await run(user);
  if (result.ok) revalidatePath("/", "layout");
  return result;
}
