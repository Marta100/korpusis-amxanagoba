import "server-only";
import { compare, hash } from "bcryptjs";
import { randomUUID } from "node:crypto";
import { firstBilledMonth, newApartments, newInviteCode } from "../../building";
import { today } from "../../dates";
import { collections, isDuplicateKey } from "../../db";
import type { BuildingDoc, UserDoc } from "../../types";
import { afterFailure, blockedReason, isLocked } from "../lockout";
import type { AuthProvider, AuthResult } from "./types";

const COST = 11;
export const hashPassword = (password: string) => hash(password, COST);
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
    const blocked = blockedReason(user);
    return blocked ? { ok: false, error: blocked } : { ok: true, user };
  },
};

/** How the new user will sign in: a password, or a Google account that Google has already verified. */
export type Login = { email: string; password: string } | { email: string; googleId: string };
type Account = { name: string; apartmentNumber: number } & Login;

/**
 * Creates a resident who waits for the chairperson's approval: anyone with the building code could otherwise
 * claim any apartment and see its owner's details. The role is never taken from input.
 */
export async function registerResident(input: Account & { inviteCode: string }): Promise<AuthResult> {
  const { buildings, apartments } = await collections();
  const building = await buildings.findOne({ inviteCode: input.inviteCode.toUpperCase() });
  if (!building) return { ok: false, error: "badInviteCode" };
  const apartment = await apartments.findOne({ buildingId: building._id, number: input.apartmentNumber });
  if (!apartment) return { ok: false, error: "badApartment" };

  return addUser(input, building._id, apartment._id, { role: "resident", pending: true });
}

/** Creates an empty building with its own code. Whoever registers it is its chairperson and sees no other building. */
export async function registerBuilding(
  input: Account & Omit<BuildingDoc, "_id" | "name" | "inviteCode" | "billingStart"> & { buildingName: string; apartmentCount: number; apartmentsPerFloor: number },
): Promise<AuthResult> {
  const { buildings, apartments, users } = await collections();
  if (input.apartmentCount > input.floors * input.apartmentsPerFloor) return { ok: false, error: "tooManyApartments" };
  if (input.apartmentNumber > input.apartmentCount) return { ok: false, error: "badApartment" };
  if (await users.findOne({ email: input.email })) return { ok: false, error: "emailTaken" };

  const { address, floors, monthlyFee, dueDay, openingBalance, bankAccount } = input;
  const _id = randomUUID();
  const units = newApartments(_id, input.apartmentCount, floors, input.apartmentsPerFloor);
  const own = units[input.apartmentNumber - 1];
  own.owner = input.name;
  // The account comes last: if a step fails, all that is left is a building nobody can open, and signing up again works.
  await buildings.insertOne({
    _id, name: input.buildingName, address, inviteCode: newInviteCode(), floors, monthlyFee, dueDay, openingBalance,
    billingStart: firstBilledMonth(today(), dueDay), ...(bankAccount ? { bankAccount } : {}),
  });
  await apartments.insertMany(units);
  return addUser(input, _id, own._id, { role: "chairperson" });
}

async function addUser(
  account: Account, buildingId: string, apartmentId: string, access: Pick<UserDoc, "role" | "pending">,
): Promise<AuthResult> {
  const { users } = await collections();
  const { name, email, apartmentNumber } = account;
  const user: UserDoc = {
    _id: randomUUID(), buildingId, apartmentId, apartmentNumber, name, email, ...access,
    ...("googleId" in account
      ? { identities: [{ provider: "google", providerId: account.googleId }] }
      : { identities: [{ provider: "credentials", providerId: email }], passwordHash: await hashPassword(account.password) }),
    createdAt: new Date(),
  };
  try {
    await users.insertOne(user);
  } catch (error) {
    if (isDuplicateKey(error)) return { ok: false, error: "emailTaken" };
    throw error;
  }
  return { ok: true, user };
}
