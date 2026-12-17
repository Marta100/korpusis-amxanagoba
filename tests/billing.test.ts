import assert from "node:assert/strict";
import { test } from "node:test";
import { getBilling } from "../src/lib/billing";
import { addMonths, monthRange, toTbilisiDate } from "../src/lib/dates";
import { undoLastStatus } from "../src/lib/issue-status";
import { buildSeed } from "../src/lib/seed";
import { compareSuggestions } from "../src/lib/suggestions";

const rules = { billingStart: "2026-11", dueDay: 15, monthlyFee: 3000 };

test("an unpaid month is pending through the due day and overdue after it", () => {
  const paid = new Set(["2026-11"]);
  assert.equal(getBilling(rules, paid, "2026-12-15").status, "pending");
  assert.equal(getBilling(rules, paid, "2026-12-15").debt, 0);
  assert.deepEqual(getBilling(rules, paid, "2026-12-16"), {
    status: "overdue", unpaid: ["2026-12"], overdue: ["2026-12"], debt: 3000,
  });
});

test("an old unpaid month is overdue even when the current month is paid", () => {
  assert.equal(getBilling(rules, new Set(["2026-12"]), "2026-12-01").status, "overdue");
});

test("months cross the year boundary", () => {
  assert.equal(addMonths("2027-01", -1), "2026-12");
  assert.deepEqual(monthRange("2026-11", "2027-02"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
});

test("dates use Tbilisi time", () => {
  assert.equal(toTbilisiDate(new Date("2026-12-31T21:00:00Z")), "2027-01-01");
});

test("demo data seeded on the 1st of a month has no future or duplicate records", () => {
  const { payments, expenses } = buildSeed(new Date("2027-02-01T08:00:00Z"));
  assert.ok([...payments.map((p) => p.paidOn), ...expenses.map((e) => e.date)].every((d) => d <= "2027-02-01"));
  assert.equal(new Set(payments.map((p) => p.apartmentId + p.period)).size, payments.length);
});

test("suggestions rank open ideas first, then by support, then newest", () => {
  const s = (id: string, status: "new" | "planned" | "done" | "declined", votes: number, createdAt: string) => ({ id, status, votes, createdAt });
  const ranked = [
    s("done", "done", 9, "2026-12-01"), s("older", "new", 2, "2026-12-01"), s("newer", "new", 2, "2026-12-02"),
    s("declined", "declined", 1, "2026-12-03"), s("top", "planned", 5, "2026-11-01"),
  ].sort(compareSuggestions);
  assert.deepEqual(ranked.map((x) => x.id), ["top", "newer", "older", "done", "declined"]);
});

test("only the chairperson's own recent status change can be undone", () => {
  const now = new Date("2026-12-17T10:01:00Z");
  const entry = (status: string, at: string, userId: string) => ({ status, at: new Date(at), by: { userId } });
  const reported = entry("new", "2026-12-01T10:00:00Z", "resident");
  const recent = entry("resolved", "2026-12-17T10:00:00Z", "chair");
  assert.deepEqual(undoLastStatus([reported, recent], "chair", now), [reported]);
  assert.equal(undoLastStatus([reported, recent], "other", now), null);
  assert.equal(undoLastStatus([reported, entry("resolved", "2026-12-17T09:00:00Z", "chair")], "chair", now), null);
  assert.equal(undoLastStatus([recent], "chair", now), null);
});
