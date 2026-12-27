export const MAX_FAILURES = 10;
const LOCK_MS = 15 * 60_000;

export const isLocked = (user: { lockedUntil?: Date }, now: Date) => Boolean(user.lockedUntil && user.lockedUntil > now);

/** Why this account may not be used, or null. Every sign-in method and every request checks it. */
export const blockedReason = (user: { pending?: boolean; deactivatedAt?: Date }) =>
  user.deactivatedAt ? "deactivated" : user.pending ? "pendingApproval" : null;

/** The change to store after a wrong password: count it, and pause sign-in once the limit is reached. */
export function afterFailure(failures: number, now: Date) {
  return failures + 1 >= MAX_FAILURES
    ? { $set: { failedSignIns: 0, lockedUntil: new Date(now.getTime() + LOCK_MS) } }
    : { $inc: { failedSignIns: 1 } };
}
