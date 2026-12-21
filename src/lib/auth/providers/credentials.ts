import "server-only";
import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { collections, isDuplicateKey } from "../../db";
import type { UserDoc } from "../../types";
import { afterFailure, isLocked } from "../lockout";
import type { AuthProvider, AuthResult } from "./types";

const COST = 11;
// Compared against when the email is unknown, so response time does not reveal which emails exist.
const dummyHash = hash("no-such-user", COST);

export const credentialsProvider: AuthProvider<{ email: string; password: string }> = {
  id: "credentials",
  async authenticate({ email, password }) {
    const { users } = await collections();
    const user = await users.findOne({ email });
    const now = new Date();
    if (user && isLocked(user, now)) return { ok: false, error: "tooManyAttempts" };
    const matches = await compare(password, user?.passwordHash ?? (await dummyHash));
    if (!user?.passwordHash || !matches) {
      if (user?.passwordHash) await users.updateOne({ _id: user._id }, afterFailure(user.failedSignIns ?? 0, now));
      return { ok: false, error: "badCredentials" };
    }
    if (user.failedSignIns || user.lockedUntil) await users.updateOne({ _id: user._id }, { $unset: { failedSignIns: "", lockedUntil: "" } });
    return user.pending ? { ok: false, error: "pendingApproval" } : { ok: true, user };
  },
};

/**
 * Creates a resident who waits for the chairperson's approval: anyone with the building code could otherwise
 * claim any apartment and see its owner's details. The role is never taken from input.
 */
export async function registerResident(input: {
  name: string; email: string; password: string; inviteCode: string; apartmentNumber: number;
}): Promise<AuthResult> {
  const { buildings, apartments, users } = await collections();
  const building = await buildings.findOne({ inviteCode: input.inviteCode.toUpperCase() });
  if (!building) return { ok: false, error: "badInviteCode" };
  const apartment = await apartments.findOne({ buildingId: building._id, number: input.apartmentNumber });
  if (!apartment) return { ok: false, error: "badApartment" };

  const user: UserDoc = {
    _id: randomUUID(), buildingId: building._id, apartmentId: apartment._id, apartmentNumber: apartment.number,
    name: input.name, email: input.email, role: "resident",
    identities: [{ provider: "credentials", providerId: input.email }],
    passwordHash: await hash(input.password, COST), pending: true, createdAt: new Date(),
  };
  try {
    await users.insertOne(user);
  } catch (error) {
    if (isDuplicateKey(error)) return { ok: false, error: "emailTaken" };
    throw error;
  }
  return { ok: true, user };
}
