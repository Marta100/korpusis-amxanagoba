import assert from "node:assert/strict";
import { test } from "node:test";
import { getBilling } from "../src/lib/billing";
import { firstBilledMonth, newApartments, newInviteCode } from "../src/lib/building";
import { serviceFee } from "../src/lib/service";

test("apartments are placed by how many each floor has", () => {
  const floors = (count: number, total: number, perFloor: number) => newApartments("b", count, total, perFloor).map((a) => a.floor);
  assert.deepEqual(floors(6, 3, 2), [1, 1, 2, 2, 3, 3]);
  assert.deepEqual(floors(5, 3, 2), [1, 2, 2, 3, 3]); // a smaller first floor
  assert.deepEqual(floors(4, 3, 2), [2, 2, 3, 3]); // shops on the first floor
  const uneven = floors(88, 16, 6); // some floors have fewer, so they are spread out
  assert.equal(uneven[0], 1);
  assert.equal(uneven.at(-1), 16);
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
