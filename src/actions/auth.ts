"use server";
import { cookies } from "next/headers";
import { z } from "zod";
import { credentialsProvider, registerResident } from "@/lib/auth/providers/credentials";
import { demoProvider } from "@/lib/auth/providers/demo";
import type { AuthResult } from "@/lib/auth/providers/types";
import { createSession, destroySession } from "@/lib/auth/session";
import { collections } from "@/lib/db";
import { isDemoOnly } from "@/lib/config";
import { LOCALE_COOKIE } from "@/lib/i18n";
import { ROLES, type ActionResult, type Locale, type Role } from "@/lib/types";
import { fail, withUser } from "./guard";

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
// bcrypt only reads the first 72 bytes, so longer passwords are refused instead of silently cut.
const password = z.string().min(8).refine((p) => new TextEncoder().encode(p).length <= 72);

async function finish(result: AuthResult): Promise<ActionResult> {
  if (!result.ok) return result;
  await createSession(result.user._id);
  return { ok: true };
}

export async function signIn(form: FormData): Promise<ActionResult> {
  const input = z.object({ email, password: z.string().min(1).max(200) }).safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, error: "badCredentials" };
  return finish(await credentialsProvider.authenticate(input.data));
}

export async function signUp(form: FormData): Promise<ActionResult> {
  if (isDemoOnly()) return { ok: false, error: "generic" }; // an account could not be kept
  const input = z.object({
    name: z.string().trim().min(2).max(80),
    email,
    password,
    inviteCode: z.string().trim().min(1).max(40),
    apartmentNumber: z.coerce.number().int().positive(),
  }).safeParse(Object.fromEntries(form));
  if (!input.success) return { ok: false, error: "invalid" };
  // No session yet: the chairperson approves the account first.
  const result = await registerResident(input.data);
  return result.ok ? { ok: true } : result;
}

export async function approveResident(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const result = await (await collections()).users.updateOne(
      { _id: String(id), buildingId: user.buildingId, pending: true }, { $unset: { pending: "" } },
    );
    return result.matchedCount ? { ok: true } : fail("notFound");
  });
}

export async function rejectResident(id: string): Promise<ActionResult> {
  return withUser("chairperson", async (user) => {
    const result = await (await collections()).users.deleteOne({ _id: String(id), buildingId: user.buildingId, pending: true });
    return result.deletedCount ? { ok: true } : fail("notFound");
  });
}

export async function demoSignIn(role: Role): Promise<ActionResult> {
  if (!ROLES.includes(role)) return { ok: false, error: "invalid" };
  return finish(await demoProvider.authenticate({ role }));
}

export async function signOut(): Promise<ActionResult> {
  await destroySession();
  return { ok: true };
}

export async function setLocale(locale: Locale): Promise<ActionResult> {
  (await cookies()).set(LOCALE_COOKIE, locale === "en" ? "en" : "ka", { path: "/", maxAge: 31_536_000, sameSite: "lax" });
  return { ok: true };
}
