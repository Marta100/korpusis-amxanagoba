import type { Dict } from "./i18n";
import { SERVICE_MONTHS } from "./service";
import {
  EXPENSE_CATEGORIES, ISSUE_CATEGORIES, ISSUE_STATUSES, PAYMENT_METHODS, PRIORITIES, ROLES, SUGGESTION_CATEGORIES, SUGGESTION_STATUSES, USER_STATUSES,
} from "./types";

// What the admin panel shows for each collection. Adding a field here adds it to the form; saving it is in actions/admin.ts.

export const ADMIN_COLLECTIONS = ["buildings", "apartments", "users", "servicePayments", "payments", "expenses", "issues", "suggestions", "files"] as const;
export type AdminCollection = (typeof ADMIN_COLLECTIONS)[number];
export const isAdminCollection = (name: unknown): name is AdminCollection => ADMIN_COLLECTIONS.includes(name as AdminCollection);

type FieldName = keyof Dict["admin"]["fields"];
type Labels = "expenseCategory" | "issueCategory" | "suggestionCategory" | "issueStatus" | "suggestionStatus" | "priority" | "method" | "roles" | "adminOptions";
export const optionLabel = (t: Dict, labels: Labels, value: string) => (t[labels] as Record<string, string>)[value] ?? value;

export interface AdminField {
  name: FieldName;
  type: "text" | "long" | "email" | "password" | "number" | "money" | "date" | "month" | "building" | "select" | "image";
  optional?: boolean;
  /** Records never move between buildings, and some fields only make sense when a record is new. */
  createOnly?: boolean;
  min?: number;
  max?: number;
  options?: readonly string[];
  labels?: Labels;
}

const building: AdminField = { name: "building", type: "building", createOnly: true };
const apartmentNumber: AdminField = { name: "apartmentNumber", type: "number", max: 9999 };
const title: AdminField = { name: "title", type: "text", max: 120 };
const description: AdminField = { name: "description", type: "long", max: 2000 };
const amount: AdminField = { name: "amount", type: "money" };
const image: AdminField = { name: "image", type: "image", optional: true };
const select = (name: FieldName, options: readonly string[], labels: Labels, optional?: boolean): AdminField => ({ name, type: "select", options, labels, optional });

/** The admin panel cannot make anyone else an admin. */
export const ASSIGNABLE_ROLES = ["resident", "chairperson"] as const;

export const FIELDS: Record<AdminCollection, AdminField[]> = {
  buildings: [
    { name: "buildingName", type: "text", max: 80 }, { name: "address", type: "text", max: 160 },
    { name: "floors", type: "number", max: 60 },
    { name: "apartmentCount", type: "number", max: 500, createOnly: true }, { name: "apartmentsPerFloor", type: "number", max: 500, createOnly: true },
    { name: "monthlyFee", type: "money" }, { name: "dueDay", type: "number", max: 28 }, { name: "openingBalance", type: "money" },
    { name: "billingStart", type: "month", optional: true }, { name: "inviteCode", type: "text", max: 20, optional: true },
    { name: "bankRecipient", type: "text", max: 120, optional: true }, { name: "iban", type: "text", max: 42, optional: true },
  ],
  apartments: [building, { name: "number", type: "number", max: 9999 }, { name: "floor", type: "number", max: 60 }, { name: "owner", type: "text", max: 80, optional: true }],
  users: [
    building, apartmentNumber, { name: "name", type: "text", max: 80 }, { name: "email", type: "email", max: 200 },
    select("role", ASSIGNABLE_ROLES, "roles"), select("status", USER_STATUSES, "adminOptions"), { name: "password", type: "password", optional: true },
  ],
  servicePayments: [
    building, { name: "period", type: "month" }, select("months", SERVICE_MONTHS, "adminOptions"), { ...amount, optional: true },
    select("method", PAYMENT_METHODS, "method"), { name: "paidOn", type: "date" },
  ],
  payments: [building, apartmentNumber, { name: "period", type: "month" }, amount, select("method", PAYMENT_METHODS, "method"), { name: "paidOn", type: "date" }],
  expenses: [
    building, title, { ...description, max: 1000, optional: true }, select("category", EXPENSE_CATEGORIES, "expenseCategory"), amount, { name: "date", type: "date" }, image,
  ],
  issues: [
    building, title, description, { name: "location", type: "text", max: 120 }, { name: "floor", type: "number", min: 0, max: 60, optional: true },
    select("category", ISSUE_CATEGORIES, "issueCategory"), select("priority", PRIORITIES, "priority"), select("status", ISSUE_STATUSES, "issueStatus"), image,
  ],
  suggestions: [
    building, title, description, select("category", SUGGESTION_CATEGORIES, "suggestionCategory"), select("priority", PRIORITIES, "priority", true),
    select("status", SUGGESTION_STATUSES, "suggestionStatus"), { name: "statusNote", type: "long", max: 500, optional: true },
  ],
  files: [building, { ...image, optional: false }],
};

export const COLUMNS: Record<AdminCollection, FieldName[]> = {
  buildings: ["buildingName", "address", "inviteCode", "floors", "monthlyFee"],
  apartments: ["building", "number", "floor", "owner"],
  users: ["name", "email", "role", "status", "building", "apartmentNumber", "lastSeenAt"],
  servicePayments: ["building", "period", "months", "amount", "method", "paidOn"],
  payments: ["building", "apartmentNumber", "period", "amount", "method", "paidOn"],
  expenses: ["title", "category", "amount", "date", "building"],
  issues: ["title", "category", "priority", "status", "building", "createdAt"],
  suggestions: ["title", "category", "priority", "status", "building", "createdAt"],
  files: ["image", "building", "uploadedBy", "createdAt"],
};

/** A MongoDB query. */
type Where = Record<string, unknown>;
export interface AdminFilter {
  name: FieldName | "search" | "from" | "to";
  type: "search" | "building" | "select" | "number" | "month" | "date";
  options?: readonly string[];
  labels?: Labels;
  where: (value: string) => Where;
}

const byBuilding: AdminFilter = { name: "building", type: "building", where: (buildingId) => ({ buildingId }) };
/** Plain text, not a pattern: special characters are searched for as typed. */
const search = (...fields: string[]): AdminFilter => ({
  name: "search", type: "search",
  where: (text) => ({ $or: fields.map((f) => ({ [f]: { $regex: text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } })) }),
});
const choice = (name: FieldName, options: readonly string[], labels: Labels, where = (value: string): Where => ({ [name]: value })): AdminFilter =>
  ({ name, type: "select", options, labels, where });
const exact = (name: FieldName): AdminFilter => ({ name, type: "number", where: (value) => ({ [name]: Number(value) }) });
/** From and to, both included. Times are stored in UTC, so days are cut at Tbilisi midnight (UTC+4). */
const between = (field: string, stored: "day" | "time"): AdminFilter[] => {
  const start = (day: string, add = 0) => new Date(Date.parse(`${day}T00:00:00+04:00`) + add);
  return [
    { name: "from", type: "date", where: (day) => ({ [field]: { $gte: stored === "day" ? day : start(day) } }) },
    { name: "to", type: "date", where: (day) => ({ [field]: stored === "day" ? { $lte: day } : { $lt: start(day, 86_400_000) } }) },
  ];
};

const STATUS: Record<(typeof USER_STATUSES)[number], Where> = {
  active: { pending: { $ne: true }, deactivatedAt: { $exists: false } },
  pending: { pending: true, deactivatedAt: { $exists: false } },
  deactivated: { deactivatedAt: { $exists: true } },
};
const exists = (field: string) => (value: string): Where => ({ [field]: { $exists: value === "yes" } });
const YES_NO = ["yes", "no"];

export const FILTERS: Record<AdminCollection, AdminFilter[]> = {
  buildings: [search("name", "address", "inviteCode"), exact("floors"), exact("dueDay"), choice("bankAccount", YES_NO, "adminOptions", exists("bankAccount"))],
  apartments: [
    search("owner"), byBuilding, exact("number"), exact("floor"),
    choice("registered", YES_NO, "adminOptions", (value) => ({ owner: value === "yes" ? { $ne: "" } : "" })),
  ],
  users: [
    search("name", "email"), byBuilding, exact("apartmentNumber"), choice("role", ROLES, "roles"),
    choice("status", USER_STATUSES, "adminOptions", (value) => STATUS[value as keyof typeof STATUS]),
    choice("signIn", ["credentials", "google"], "adminOptions", (value) => ({ "identities.provider": value })),
    choice("recent", YES_NO, "adminOptions", (value) => {
      const since = { $gte: new Date(Date.now() - 30 * 86_400_000) };
      return { lastSeenAt: value === "yes" ? since : { $not: since } };
    }),
  ],
  servicePayments: [
    byBuilding, choice("months", SERVICE_MONTHS, "adminOptions", (value) => ({ months: Number(value) })), choice("method", PAYMENT_METHODS, "method"), ...between("paidOn", "day"),
  ],
  // The apartment number is looked up first, see lib/admin-data.ts: payments store only the apartment's id.
  payments: [byBuilding, exact("apartmentNumber"), { name: "period", type: "month", where: (period) => ({ period }) }, choice("method", PAYMENT_METHODS, "method"), ...between("paidOn", "day")],
  expenses: [
    search("title", "description"), byBuilding, choice("category", EXPENSE_CATEGORIES, "expenseCategory"),
    choice("receipt", YES_NO, "adminOptions", exists("receiptUrl")), ...between("date", "day"),
  ],
  issues: [
    search("title", "description", "location"), byBuilding, choice("category", ISSUE_CATEGORIES, "issueCategory"), choice("priority", PRIORITIES, "priority"),
    choice("status", ISSUE_STATUSES, "issueStatus"), ...between("createdAt", "time"),
  ],
  suggestions: [
    search("title", "description"), byBuilding, choice("category", SUGGESTION_CATEGORIES, "suggestionCategory"), choice("priority", PRIORITIES, "priority"),
    choice("status", SUGGESTION_STATUSES, "suggestionStatus"), ...between("createdAt", "time"),
  ],
  files: [byBuilding, choice("contentType", ["image/jpeg", "image/png", "image/webp"], "adminOptions"), ...between("createdAt", "time")],
};

/** The filters whose options are counted on the admin dashboard. */
export const BREAKDOWN: Record<AdminCollection, FieldName[]> = {
  buildings: ["bankAccount"], apartments: ["registered"], users: ["role", "status"], servicePayments: ["months"], payments: ["method"],
  expenses: ["category"], issues: ["status"], suggestions: ["status"], files: ["contentType"],
};

const VALID: Record<AdminFilter["type"], RegExp> = {
  search: /./, building: /./, select: /./, number: /^\d{1,4}$/, month: /^\d{4}-(0[1-9]|1[0-2])$/, date: /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/,
};

/** The filter values from the address that make sense; anything else is ignored. */
export function readFilters(collection: AdminCollection, params: Record<string, string | string[] | undefined>): Record<string, string> {
  const values: Record<string, string> = {};
  for (const f of FILTERS[collection]) {
    const value = [params[f.name]].flat()[0]?.trim().slice(0, 200);
    if (value && VALID[f.type].test(value) && (!f.options || f.options.includes(value))) values[f.name] = value;
  }
  return values;
}

export const toQuery = (collection: AdminCollection, values: Record<string, string>): Where => {
  const parts = FILTERS[collection].filter((f) => values[f.name]).map((f) => f.where(values[f.name]));
  return parts.length ? { $and: parts } : {};
};
