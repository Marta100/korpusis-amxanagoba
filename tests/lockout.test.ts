import assert from "node:assert/strict";
import { test } from "node:test";
import { afterFailure, blockedReason, isLocked, MAX_FAILURES } from "../src/lib/auth/lockout";

test("sign-in pauses for 15 minutes after too many wrong passwords", () => {
  const now = new Date("2026-12-21T10:00:00Z");
  assert.deepEqual(afterFailure(0, now), { $inc: { failedSignIns: 1 } });
  const lock = afterFailure(MAX_FAILURES - 1, now);
  assert.ok(lock.$set);
  const { lockedUntil } = lock.$set;
  assert.equal(isLocked({ lockedUntil }, new Date("2026-12-21T10:14:59Z")), true);
  assert.equal(isLocked({ lockedUntil }, new Date("2026-12-21T10:15:01Z")), false);
  assert.equal(isLocked({}, now), false);
});

test("deactivated and unapproved accounts cannot be used", () => {
  assert.equal(blockedReason({}), null);
  assert.equal(blockedReason({ pending: true }), "pendingApproval");
  assert.equal(blockedReason({ deactivatedAt: new Date() }), "deactivated");
});
