import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { collections } from "../db";
import { isAdmin, type UserDoc } from "../types";
import type { GoogleProfile } from "./google";
import { blockedReason } from "./lockout";
import { GOOGLE_SIGN_UP_SECONDS, SESSION_COOKIE, SESSION_SECONDS, signGoogleSignUp, signToken, verifyGoogleSignUp, verifyToken } from "./token";

/** Every sign-in method ends here. */
export async function createSession(userId: string) {
  (await cookies()).set(SESSION_COOKIE, await signToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function destroySession() {
  (await cookies()).delete(SESSION_COOKIE);
}

const GOOGLE_SIGN_UP = { name: "korpusi_google_signup", path: "/signup" };

/** Remembers a new Google user while they choose their building. */
export async function saveGoogleSignUp(profile: GoogleProfile) {
  (await cookies()).set({
    ...GOOGLE_SIGN_UP, value: await signGoogleSignUp(profile),
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: GOOGLE_SIGN_UP_SECONDS,
  });
}

export const getGoogleSignUp = async () => verifyGoogleSignUp((await cookies()).get(GOOGLE_SIGN_UP.name)?.value);

export async function clearGoogleSignUp() {
  (await cookies()).delete(GOOGLE_SIGN_UP);
}

/** Cached per request, so layouts and pages can all call it. */
export const getCurrentUser = cache(async (): Promise<UserDoc | null> => {
  const userId = await verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const { users } = await collections();
  const user = await users.findOne({ _id: userId });
  if (!user || blockedReason(user)) return null;
  const now = new Date();
  if (!user.lastSeenAt || now.getTime() - user.lastSeenAt.getTime() > 3_600_000) await users.updateOne({ _id: userId }, { $set: { lastSeenAt: now } });
  return user;
});

/** For the admin panel: everyone else goes back to their own building. */
export async function requireAdmin(): Promise<UserDoc> {
  const user = (await getCurrentUser()) ?? redirect("/login");
  return isAdmin(user) ? user : redirect("/dashboard");
}

/** For a building's pages. Visitors without a session go to the sign-in page, and the admin, who has no building, to the admin panel. */
export async function requireUser(): Promise<UserDoc> {
  const user = (await getCurrentUser()) ?? redirect("/login");
  return isAdmin(user) ? redirect("/admin") : user;
}
