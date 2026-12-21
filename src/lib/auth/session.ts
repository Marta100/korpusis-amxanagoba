import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { isDemoMode } from "../config";
import { collections } from "../db";
import type { UserDoc } from "../types";
import { SESSION_COOKIE, SESSION_SECONDS, signToken, verifyToken } from "./token";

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

/** Cached per request, so layouts and pages can all call it. */
export const getCurrentUser = cache(async (): Promise<UserDoc | null> => {
  const userId = await verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const user = await (await collections()).users.findOne({ _id: userId });
  return user && !user.pending && (!user.isDemo || isDemoMode()) ? user : null;
});

/** For pages: sends visitors without a session to the sign-in page. */
export async function requireUser(): Promise<UserDoc> {
  return (await getCurrentUser()) ?? redirect("/login");
}
