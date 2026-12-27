import assert from "node:assert/strict";
import { test } from "node:test";
import { getBilling } from "../src/lib/billing";
import { firstBilledMonth, newApartments, newInviteCode } from "../src/lib/building";
import { serviceFee } from "../src/lib/service";

test("a new building's apartments fill every floor evenly", () => {
  assert.deepEqual(newApartments("b", 6, 3).map((a) => [a.number, a.floor]), [[1, 1], [2, 1], [3, 2], [4, 2], [5, 3], [6, 3]]);
  const uneven = newApartments("b", 25, 8);
  assert.equal(uneven[0].floor, 1);
  assert.equal(uneven.at(-1)!.floor, 8);
});

test("nobody is overdue on the day a building is registered", () => {
  for (const today of ["2026-12-15", "2026-12-16", "2026-12-31"]) {
    const rules = { billingStart: firstBilledMonth(today, 15), dueDay: 15, monthlyFee: 3000 };
    assert.equal(getBilling(rules, new Set(), today).debt, 0);
  }
  assert.equal(firstBilledMonth("2026-12-16", 15), "2027-01");
});

test("building codes are 8 easy-to-read characters", () => {
  assert.match(newInviteCode(), /^[2-9A-HJKMNP-Z]{8}$/);
});

test("a building of 100 apartments still pays the smaller service fee", () => {
  assert.deepEqual([1, 100, 101].map(serviceFee), [1000, 1000, 1500]);
});
