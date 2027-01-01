import assert from "node:assert/strict";
import { test } from "node:test";
import { serviceStatus } from "../src/lib/service";

const on = (today: string, payments: { period: string; months: number }[], apartments = 100) => serviceStatus("2026-10", apartments, payments, today);

test("the service fee is overdue only for months that have ended without a payment", () => {
  assert.deepEqual(on("2027-01-31", []), { fee: 1000, paidUntil: undefined, status: "overdue", unpaid: ["2026-10", "2026-11", "2026-12", "2027-01"], overdue: ["2026-10", "2026-11", "2026-12"], debt: 3000 });
  assert.equal(on("2026-10-31", []).status, "pending");
  assert.equal(on("2026-09-30", []).debt, 0);
  assert.equal(on("2027-01-05", [], 101).debt, 4500);
});

test("half-year and yearly payments cover every month they include, across the new year", () => {
  const half = [{ period: "2026-10", months: 6 }];
  assert.equal(on("2027-03-31", half).status, "paid");
  assert.equal(on("2027-03-31", half).paidUntil, "2027-03");
  assert.equal(on("2027-04-10", half).status, "pending");
  assert.equal(on("2027-05-01", half).debt, 1000);
  assert.deepEqual(on("2027-01-10", [{ period: "2026-12", months: 12 }]).overdue, ["2026-10", "2026-11"]); // a gap is still owed
});
