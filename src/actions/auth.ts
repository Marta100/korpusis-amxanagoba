"use server";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import * as credentials from "@/lib/auth/providers/credentials";
import type { AuthResult } from "@/lib/auth/providers/types";
import { isRateLimited } from "@/lib/auth/rate-limit";
import { clearGoogleSignUp, createSession, destroySession, getGoogleSignUp } from "@/lib/auth/session";
import { collections } from "@/lib/db";
import { LOCALE_COOKIE } from "@/lib/i18n";
import type { ActionResult, Locale } from "@/lib/types";
import { fail, parseGel, withUser } from "./guard";

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
// bcrypt only reads the first 72 bytes, so longer passwords are refused instead of silently cut.
const password = z.string().min(8).refine((p) => new TextEncoder().encode(p).length <= 72);
const whole = (max: number) => z.coerce.number().int().min(1).max(max);
const account = z.object({ name: z.string().trim().min(2).max(80), apartmentNumber: whole(9999) });
const newBuilding = account.extend({
  buildingName: z.string().trim().min(2).max(80),
  address: z.string().trim().min(2).max(160),
  floors: whole(60),
  apartmentCount: whole(500),
  dueDay: whole(28),
  monthlyFee: z.preprocess(parseGel, z.number().min(1).max(100_000_000)),
  openingBalance: z.preprocess(parseGel, z.number().max(100_000_000)),
  bankRecipient: z.string().trim().max(120),
  iban: z.string().transform((s) => s.replace(/\s/g, "").toUpperCase()).pipe(z.string().regex(/^([A-Z]{2}\d{2}[A-Z0-9]{11,30})?$/)),
}).refine((b) => !b.bankRecipient === !b.iban); // both or neither

/** For Google sign-ups the email comes from the signed cookie, never from the form. */
async function readLogin(form: FormData): Promise<{ ok: true; login: credentials.Login } | { ok: false; error: string }> {
  if (form.has("google")) {
    const profile = await getGoogleSignUp();
    return profile ? { ok: true, login: { email: profile.email, googleId: profile.googleId } } : { ok: false, error: "googleExpired" };
  }
  const input = z.object({ email, password }).safeParse(Object.fromEntries(form));
  return input.success ? { ok: true, login: input.data } : { ok: false, error: "invalid" };
}

async function finish(result: AuthResult): Promise<ActionResult> {
  if (!result.ok) return result;
  await createSession(result.user._id);
  return { ok: true };
}

export async function signIn(form: FormData): Promise<ActionResult> {
  if (isRateLimited(await headers())) return { ok: false, error: "rateLimited" };
  const input = z.object({ email, password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, error: "badCredentials" };
  return finish(await credentials.credentialsProvider.authenticate(input.data));
}

export async function signUp(form: FormData): Promise<ActionResult> {
  if (isRateLimited(await headers())) return { ok: false, error: "rateLimited" };
  const input = account.extend({ inviteCode: z.string().trim().min(1).max(40) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, error: "invalid" };
  const who = await readLogin(form);
  if (!who.ok) return who;
  // No session yet: the chairperson approves the account first.
  const result = await credentials.registerResident({ ...input.data, ...who.login });
  if (!result.ok) return result;
  await clearGoogleSignUp();
  return { ok: true };
}

export async function registerBuilding(form: FormData): Promise<ActionResult> {
  if (isRateLimited(await headers())) return { ok: false, error: "rateLimited" };
  const input = newBuilding.safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, error: "invalid" };
  const who = await readLogin(form);
  if (!who.ok) return who;
  const { bankRecipient: recipient, iban, ...data } = input.data;
  const result = await credentials.registerBuilding({ ...data, ...who.login, bankAccount: iban ? { recipient, iban } : undefined });
  if (result.ok) await clearGoogleSignUp();
  return finish(result);
}

export async function approveResident(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const { apartments, users } = await collections();
    const waiting = { _id: String(id), buildingId: user.buildingId, pending: true };
    const resident = await users.findOne(waiting);
    if (!resident) return fail("notFound");
    const result = await users.updateOne(waiting, { $unset: { pending: "" } });
    if (!result.matchedCount) return fail("notFound");
    // The first approved resident names the apartment.
    await apartments.updateOne({ _id: resident.apartmentId, owner: "" }, { $set: { owner: resident.name } });
    return { ok: true };
  });
}

export async function rejectResident(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const result = await (await collections()).users.deleteOne({ _id: String(id), buildingId: user.buildingId, pending: true });
    return result.deletedCount ? { ok: true } : fail("notFound");
  });
}

export async function signOut(): Promise<ActionResult> {
  await destroySession();
  return { ok: true };
}

export async function setLocale(locale: Locale): Promise<ActionResult> {
  (await cookies()).set(LOCALE_COOKIE, locale === "en" ? "en" : "ka", { path: "/", maxAge: 31_536_000, sameSite: "lax" });
  return { ok: true };
}
