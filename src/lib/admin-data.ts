import "server-only";
import type { Filter } from "mongodb";
import { BREAKDOWN, FILTERS, optionLabel, toQuery, type AdminCollection } from "./admin";
import { blockedReason } from "./auth/lockout";
import type { MonthTotals } from "./data";
import { addMonths, monthRange, paymentDays, today, toTbilisiDate } from "./dates";
import { collections, getDb } from "./db";
import { formatDate, formatMoney, formatPeriod, pick, type Dict } from "./i18n";
import { serviceStatus } from "./service";
import type {
  ApartmentDoc, Author, BuildingDoc, ExpenseDoc, FileDoc, IssueDoc, Locale, LocalizedText, PaymentDoc, ServicePaymentDoc, SuggestionDoc, UserDoc,
} from "./types";

// Like lib/data.ts, this decides what reaches the browser. Password hashes and sign-in ids never do.

export const PAGE_SIZE = 25;

export interface AdminRow {
  id: string;
  /** Names the record in the delete question. */
  label: string;
  /** Everything the record holds, ready to read, in order. */
  text: Record<string, string>;
  /** Starting values for the edit form. */
  form: Record<string, string>;
  image?: string;
  /** Can only be viewed. */
  locked?: boolean;
}
export interface BuildingOption { id: string; label: string }

interface Docs {
  buildings: BuildingDoc; apartments: ApartmentDoc; users: UserDoc; servicePayments: ServicePaymentDoc; payments: PaymentDoc;
  expenses: ExpenseDoc; issues: IssueDoc; suggestions: SuggestionDoc; files: FileDoc;
}
interface Context {
  t: Dict; say: (text: LocalizedText | undefined) => string; by: (author: Author) => string;
  building: (id: string) => string; apartment: (id: string) => string; person: (id: string) => string;
}
type Shown = Omit<AdminRow, "id">;

const gel = (tetri: number) => (tetri / 100).toFixed(2);
const userStatus = (user: UserDoc) => {
  const reason = blockedReason(user);
  return reason === "pendingApproval" ? "pending" : (reason ?? "active");
};

const SHOW: { [K in AdminCollection]: (doc: Docs[K], c: Context) => Shown } = {
  buildings: (b, { t, say }) => {
    const form = {
      buildingName: say(b.name), address: say(b.address), floors: String(b.floors), monthlyFee: gel(b.monthlyFee), dueDay: String(b.dueDay),
      openingBalance: gel(b.openingBalance), billingStart: b.billingStart, inviteCode: b.inviteCode, bankRecipient: say(b.bankAccount?.recipient), iban: b.bankAccount?.iban ?? "",
    };
    return { label: form.buildingName, form, text: { ...form, monthlyFee: formatMoney(b.monthlyFee), openingBalance: formatMoney(b.openingBalance), billingStart: formatPeriod(b.billingStart, t) } };
  },
  apartments: (a, { t, say, building }) => {
    const form = { number: String(a.number), floor: String(a.floor), owner: say(a.owner) };
    return { label: `${t.common.apartment(a.number)}, ${building(a.buildingId)}`, form, text: { building: building(a.buildingId), ...form } };
  },
  users: (u, { t, say, building }) => {
    const form = { apartmentNumber: String(u.apartmentNumber), name: say(u.name), email: u.email, role: u.role, status: userStatus(u) };
    return {
      label: `${form.name}, ${u.email}`, form, locked: u.role === "admin",
      text: {
        name: form.name, email: u.email, role: t.roles[u.role], status: optionLabel(t, "adminOptions", form.status), building: building(u.buildingId), apartmentNumber: u.apartmentNumber ? form.apartmentNumber : "",
        signIn: u.identities.map((i) => optionLabel(t, "adminOptions", i.provider)).join(", "), createdAt: formatDate(u.createdAt.toISOString(), t),
        lastSeenAt: u.lastSeenAt ? formatDate(u.lastSeenAt.toISOString(), t) : "",
      },
    };
  },
  servicePayments: (p, { t, building, person }) => ({
    label: `${building(p.buildingId)}, ${formatPeriod(p.period, t)}, ${formatMoney(p.amount)}`,
    form: { period: p.period, months: String(p.months), amount: gel(p.amount), method: p.method, paidOn: p.paidOn },
    text: {
      building: building(p.buildingId), period: formatPeriod(p.period, t), months: optionLabel(t, "adminOptions", String(p.months)), amount: formatMoney(p.amount),
      method: t.method[p.method], paidOn: formatDate(p.paidOn, t), recordedBy: person(p.recordedBy),
    },
  }),
  payments: (p, { t, building, apartment, person }) => {
    const apartmentNumber = apartment(p.apartmentId);
    return {
      label: `${t.common.apartment(Number(apartmentNumber))}, ${formatPeriod(p.period, t)}, ${formatMoney(p.amount)}`,
      form: { apartmentNumber, period: p.period, amount: gel(p.amount), method: p.method, paidOn: p.paidOn },
      text: {
        building: building(p.buildingId), apartmentNumber, period: formatPeriod(p.period, t), amount: formatMoney(p.amount), method: t.method[p.method],
        paidOn: formatDate(p.paidOn, t), recordedBy: person(p.recordedBy),
      },
    };
  },
  expenses: (e, { t, say, building }) => {
    const title = say(e.title), description = say(e.description);
    return {
      label: `${title}, ${formatMoney(e.amount)}`, image: e.receiptUrl,
      form: { title, description, category: e.category, amount: gel(e.amount), date: e.date },
      text: {
        title, description, category: t.expenseCategory[e.category], amount: formatMoney(e.amount), date: formatDate(e.date, t), building: building(e.buildingId),
        createdAt: formatDate(e.createdAt.toISOString(), t),
      },
    };
  },
  issues: (i, { t, say, by, building }) => {
    const form = {
      title: say(i.title), description: say(i.description), location: say(i.location), floor: i.floor === null ? "" : String(i.floor),
      category: i.category, priority: i.priority, status: i.status,
    };
    return {
      label: form.title, form, image: i.photoUrl,
      text: {
        ...form, category: t.issueCategory[i.category], priority: t.priority[i.priority], status: t.issueStatus[i.status],
        building: building(i.buildingId), author: by(i.reporter), votes: String(i.votes.length),
        createdAt: formatDate(i.createdAt.toISOString(), t), updatedAt: formatDate(i.updatedAt.toISOString(), t),
        history: i.history.map((h) => `${formatDate(h.at.toISOString(), t)}: ${t.issueStatus[h.status]}, ${by(h.by)}${h.note ? ` (${say(h.note)})` : ""}`).join("\n"),
        comments: i.comments.map((c) => `${by(c.author)}: ${say(c.text)}`).join("\n"),
      },
    };
  },
  suggestions: (s, { t, say, by, building }) => {
    const form = { title: say(s.title), description: say(s.description), category: s.category, priority: s.priority ?? "", status: s.status, statusNote: say(s.statusNote) };
    return {
      label: form.title, form,
      text: {
        ...form, category: t.suggestionCategory[s.category], priority: s.priority ? t.priority[s.priority] : "", status: t.suggestionStatus[s.status],
        building: building(s.buildingId), author: by(s.author), votes: String(s.votes.length), createdAt: formatDate(s.createdAt.toISOString(), t),
      },
    };
  },
  files: (f, { t, building, person }) => ({
    label: `${t.admin.fields.image}, ${building(f.buildingId)}`, form: {}, image: `/api/files/${f._id}`,
    text: { image: f.contentType, building: building(f.buildingId), uploadedBy: person(f.uploadedBy), createdAt: formatDate(f.createdAt.toISOString(), t) },
  }),
};

// _id comes last so that equal values never swap between pages.
const SORT: Record<AdminCollection, Record<string, 1 | -1>> = {
  buildings: { name: 1, _id: 1 }, apartments: { buildingId: 1, number: 1 }, users: { createdAt: -1, _id: 1 }, payments: { paidOn: -1, _id: 1 }, servicePayments: { paidOn: -1, _id: 1 },
  expenses: { date: -1, _id: 1 }, issues: { createdAt: -1, _id: 1 }, suggestions: { createdAt: -1, _id: 1 }, files: { createdAt: -1, _id: 1 },
};

export async function getBuildingOptions(locale: Locale): Promise<BuildingOption[]> {
  const docs = await (await collections()).buildings.find({}).sort({ name: 1, _id: 1 }).toArray();
  return docs.map((b) => ({ id: b._id, label: `${pick(b.name, locale)}, ${pick(b.address, locale)}` }));
}

export async function getAdminPage(name: AdminCollection, filters: Record<string, string>, requestedPage: number, buildings: BuildingOption[], locale: Locale, t: Dict) {
  const { apartments, users } = await collections();
  const collection = (await getDb()).collection<Docs[AdminCollection]>(name);
  let query = toQuery(name, filters);
  if (name === "payments" && filters.apartmentNumber) {
    const { apartmentNumber, ...rest } = filters;
    const matches = await apartments.find({ number: Number(apartmentNumber), ...(filters.building ? { buildingId: filters.building } : {}) }, { projection: { _id: 1 } }).toArray();
    query = { $and: [toQuery(name, rest), { apartmentId: { $in: matches.map((a) => a._id) } }] };
  }
  const where = query as Filter<Docs[AdminCollection]>;
  const total = await collection.countDocuments(where);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, requestedPage || 1));
  const docs = (await collection.find(where, { projection: { data: 0, passwordHash: 0 } })
    .sort(SORT[name]).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE).toArray()) as Docs[AdminCollection][];

  const ids = (key: string) => [...new Set(docs.map((d) => (d as unknown as Record<string, string>)[key]).filter(Boolean))];
  const [units, people] = await Promise.all([
    name === "payments" ? apartments.find({ _id: { $in: ids("apartmentId") } }).toArray() : [],
    name === "payments" || name === "servicePayments" || name === "files" ? users.find({ _id: { $in: [...ids("recordedBy"), ...ids("uploadedBy")] } }, { projection: { name: 1 } }).toArray() : [],
  ]);
  const buildingNames = new Map(buildings.map((b) => [b.id, b.label]));
  const numbers = new Map(units.map((a) => [a._id, String(a.number)]));
  const names = new Map(people.map((u) => [u._id, pick(u.name, locale)]));
  const say = (text: LocalizedText | undefined) => (text ? pick(text, locale) : "");
  const context: Context = {
    t, say, by: (a) => `${say(a.name)}, ${t.roles[a.role]}`,
    building: (id) => buildingNames.get(id) ?? "", apartment: (id) => numbers.get(id) ?? "", person: (id) => names.get(id) ?? "",
  };
  const show = SHOW[name] as (doc: Docs[AdminCollection], c: Context) => Shown;
  const rows: AdminRow[] = docs.map((d) => {
    const shown = show(d, context);
    return { ...shown, id: d._id, text: { ...shown.text, id: d._id } };
  });
  return { rows, total, page, pages };
}

/** The buildings' own money and payment days. */
export async function getOverview() {
  const { buildings, expenses, payments } = await collections();
  const date = today();
  const month = date.slice(0, 7);
  const monthly = (day: string) => [{ $group: { _id: { $substrCP: [`$${day}`, 0, 7] }, sum: { $sum: "$amount" } } }];
  const [all, paid, spent] = await Promise.all([
    buildings.find({}, { projection: { openingBalance: 1, dueDay: 1 } }).toArray(),
    payments.aggregate<{ _id: string; sum: number }>(monthly("paidOn")).toArray(),
    expenses.aggregate<{ _id: string; sum: number }>(monthly("date")).toArray(),
  ]);
  const sum = (rows: { sum: number }[]) => rows.reduce((total, r) => total + r.sum, 0);
  const of = (rows: { _id: string; sum: number }[], period: string) => rows.find((r) => r._id === period)?.sum ?? 0;
  const collected = sum(paid);
  const totalSpent = sum(spent);
  return {
    collected, spent: totalSpent,
    balance: all.reduce((total, b) => total + b.openingBalance, 0) + collected - totalSpent,
    months: monthRange(addMonths(month, -5), month).map((period): MonthTotals => ({ period, income: of(paid, period), expense: of(spent, period) })),
    ...paymentDays(all.map((b) => b.dueDay), date),
  };
}

/** The service fee of each building, and who uses the site. */
export async function getService(locale: Locale) {
  const { apartments, buildings, issues, servicePayments, users } = await collections();
  const date = today();
  const months = monthRange(addMonths(date.slice(0, 7), -5), date.slice(0, 7));
  const weekAgo = toTbilisiDate(new Date(Date.now() - 7 * 86_400_000));
  // shortcut: reads every building, account and fee payment at once; group in the database when there are thousands.
  const [all, units, paid, people, active, waitingIssues] = await Promise.all([
    buildings.find({}, { projection: { name: 1, address: 1, billingStart: 1 } }).toArray(),
    apartments.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$buildingId", count: { $sum: 1 } } }]).toArray(),
    servicePayments.find({}).toArray(),
    users.find({}, { projection: { buildingId: 1, name: 1, email: 1, role: 1, pending: 1, deactivatedAt: 1, createdAt: 1, lastSeenAt: 1 } }).toArray(),
    users.countDocuments(toQuery("users", { recent: "yes" })),
    issues.countDocuments(toQuery("issues", { status: "new", to: weekAgo })),
  ]);
  const counts = new Map(units.map((u) => [u._id, u.count]));
  const names = new Map(all.map((b) => [b._id, pick(b.name, locale)]));
  const seen = (u: UserDoc) => u.lastSeenAt?.toISOString() ?? "";
  const latest = people.toSorted((a, b) => seen(b).localeCompare(seen(a)));
  const rank = { overdue: 0, pending: 1, paid: 2 };
  const rows = all.map((b) => {
    const count = counts.get(b._id) ?? 0;
    const chair = people.find((u) => u.buildingId === b._id && u.role === "chairperson" && !blockedReason(u));
    return {
      id: b._id, name: names.get(b._id)!, address: pick(b.address, locale), apartments: count,
      ...serviceStatus(b.billingStart, count, paid.filter((p) => p.buildingId === b._id), date),
      chair: chair && { name: pick(chair.name, locale), email: chair.email },
      lastSeen: seen(latest.find((u) => u.buildingId === b._id) ?? ({} as UserDoc)),
    };
  }).sort((a, b) => rank[a.status] - rank[b.status] || b.debt - a.debt || a.name.localeCompare(b.name));
  const perMonth = (of: (month: string) => number) => months.map((month) => ({ month, value: of(month) }));
  const sum = (list: { amount: number }[]) => list.reduce((total, p) => total + p.amount, 0);
  return {
    rows, active, waitingIssues, weekAgo,
    income: sum(paid), debt: rows.reduce((total, r) => total + r.debt, 0),
    incomeByMonth: perMonth((month) => sum(paid.filter((p) => p.paidOn.startsWith(month)))),
    signUpsByMonth: perMonth((month) => people.filter((u) => toTbilisiDate(u.createdAt).startsWith(month)).length),
    visitors: latest.filter((u) => u.lastSeenAt).slice(0, 5).map((u) => ({
      id: u._id, name: pick(u.name, locale), email: u.email, role: u.role, building: names.get(u.buildingId), at: seen(u),
    })),
  };
}

export interface CollectionStats {
  count: number;
  /** Total of payments or expenses, in tetri. */
  sum?: number;
  storage?: { size: number; disk: number; indexes: number };
  groups: { filter: string; options: { value: string; label: string; count: number }[] }[];
}

export async function getStats(name: AdminCollection, t: Dict): Promise<CollectionStats> {
  const collection = (await getDb()).collection(name);
  const [count, [sum], [stats], groups] = await Promise.all([
    collection.countDocuments({}),
    name === "payments" || name === "expenses" ? collection.aggregate([{ $group: { _id: null, sum: { $sum: "$amount" } } }]).toArray() : [],
    collection.aggregate([{ $collStats: { storageStats: {} } }]).toArray(),
    Promise.all(BREAKDOWN[name].map(async (filter) => {
      const { options = [], labels = "adminOptions" } = FILTERS[name].find((f) => f.name === filter)!;
      return {
        filter,
        options: await Promise.all(options.map(async (value) => ({
          value, label: optionLabel(t, labels, value), count: await collection.countDocuments(toQuery(name, { [filter]: value })),
        }))),
      };
    })),
  ]);
  const s = stats?.storageStats;
  return {
    count, groups,
    ...(name === "payments" || name === "expenses" ? { sum: sum?.sum ?? 0 } : {}),
    ...(s ? { storage: { size: s.size, disk: s.storageSize, indexes: s.nindexes } } : {}),
  };
}
