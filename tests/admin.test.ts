import assert from "node:assert/strict";
import { test } from "node:test";
import { BREAKDOWN, COLUMNS, FIELDS, FILTERS, readFilters, toQuery } from "../src/lib/admin";
import { paymentDays } from "../src/lib/dates";
import { createLocalDb } from "../src/lib/local-db";
import { ADMIN_EMAIL, isAdmin, isChairperson } from "../src/lib/types";

test("unknown and malformed filters from the address are ignored", () => {
  assert.deepEqual(readFilters("users", { role: "owner", status: "active", apartmentNumber: "1e9", search: "  ", page: "2", passwordHash: "x" }), { status: "active" });
  assert.deepEqual(readFilters("payments", { from: "2026-13-01", period: "2026-07", method: ["cash", "transfer"] }), { period: "2026-07", method: "cash" });
});

test("filters find the right records", async () => {
  const users = createLocalDb().collection<{ _id: string } & Record<string, unknown>>("users");
  await users.insertMany([
    { _id: "1", name: "Ana (A)", email: "a@x.ge", role: "resident", createdAt: new Date("2026-07-01T19:59:00Z") },
    { _id: "2", name: "Beka", email: "b@x.ge", role: "resident", pending: true, createdAt: new Date("2026-07-01T20:01:00Z") },
    { _id: "3", name: "Gio", email: "g@x.ge", role: "chairperson", deactivatedAt: new Date(), createdAt: new Date("2026-07-03T00:00:00Z") },
  ]);
  const ids = async (collection: "users" | "issues", values: Record<string, string>) => (await users.find(toQuery(collection, values)).toArray()).map((u) => u._id);
  assert.deepEqual(await ids("users", {}), ["1", "2", "3"]);
  assert.deepEqual(await ids("users", { search: "ana (a" }), ["1"]); // special characters are plain text
  assert.deepEqual(await ids("users", { search: ".*" }), []);
  assert.deepEqual(await ids("users", { status: "active" }), ["1"]);
  assert.deepEqual(await ids("users", { status: "pending", role: "resident" }), ["2"]);
  assert.deepEqual(await ids("users", { status: "deactivated" }), ["3"]);
  // 20:00 UTC is midnight in Tbilisi.
  assert.deepEqual(await ids("issues", { from: "2026-07-02", to: "2026-07-02" }), ["2"]);
});

test("every dashboard group is a filter with options, and every table has filters and columns", () => {
  for (const [name, filters] of Object.entries(FILTERS)) {
    assert.ok(filters.length && COLUMNS[name as keyof typeof COLUMNS].length);
    for (const group of BREAKDOWN[name as keyof typeof BREAKDOWN]) assert.ok(filters.find((f) => f.name === group)?.options);
  }
});

test("payment days: this week from Monday, and each building's next due day", () => {
  const { week, deadlines } = paymentDays([15, 28, 15, 2], "2026-12-27"); // a Sunday
  assert.deepEqual([week[0].date, week[6].date, week[6].isToday], ["2026-12-21", "2026-12-27", true]);
  assert.deepEqual(deadlines, [{ date: "2026-12-28", buildings: 1 }, { date: "2027-01-02", buildings: 1 }, { date: "2027-01-15", buildings: 2 }]);
});

test("only the one email with the admin role is the admin, and the admin is not a chairperson", () => {
  assert.equal(isAdmin({ role: "admin", email: ADMIN_EMAIL }), true);
  assert.equal(isAdmin({ role: "admin", email: "other@example.com" }), false);
  assert.equal(isAdmin({ role: "chairperson", email: ADMIN_EMAIL }), false);
  assert.equal(isChairperson({ role: "admin" }), false);
  assert.ok(!FIELDS.users.find((f) => f.name === "role")?.options?.includes("admin"));
});
