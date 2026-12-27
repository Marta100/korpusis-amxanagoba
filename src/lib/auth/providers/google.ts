import "server-only";
import { collections } from "../../db";
import type { GoogleProfile } from "../google";
import { blockedReason } from "../lockout";
import type { AuthResult } from "./types";

/** Null means a new person, who still has to choose a building. */
export async function findGoogleUser({ googleId, email }: GoogleProfile): Promise<AuthResult | null> {
  const { users } = await collections();
  const user = await users.findOne({ identities: { $elemMatch: { provider: "google", providerId: googleId } } });
  const blocked = user && blockedReason(user);
  if (user) return blocked ? { ok: false, error: blocked } : { ok: true, user };
  // Never linked automatically: password sign-ups do not prove the email is theirs, so a stranger could have
  // registered this address first and would then share the account.
  return (await users.findOne({ email })) ? { ok: false, error: "googleEmailTaken" } : null;
}
