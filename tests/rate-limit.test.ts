import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_REQUESTS, overLimit, type Visitors } from "../src/lib/auth/rate-limit";

const minute = 60_000;
const start = 1_000_000_000;

test("the 6th request in a minute blocks that visitor for 15 minutes", () => {
  const visitors: Visitors = new Map();
  for (let i = 0; i < MAX_REQUESTS; i++) assert.equal(overLimit(visitors, "a", start + i), false);
  const blockedAt = start + 50_000;
  assert.equal(overLimit(visitors, "a", blockedAt), true);
  assert.equal(overLimit(visitors, "b", blockedAt), false); // other visitors are not affected
  assert.equal(overLimit(visitors, "a", blockedAt + 15 * minute - 1), true); // trying again does not extend the block
  assert.equal(overLimit(visitors, "a", blockedAt + 15 * minute), false);
});

test("requests older than a minute no longer count, and old visitors are forgotten", () => {
  const visitors: Visitors = new Map();
  for (let i = 0; i < 20; i++) assert.equal(overLimit(visitors, "slow", start + i * 13_000), false);
  for (let i = 0; i < 1000; i++) overLimit(visitors, `v${i}`, start);
  overLimit(visitors, "late", start + 10 * minute);
  assert.equal(visitors.size, 1);
});
