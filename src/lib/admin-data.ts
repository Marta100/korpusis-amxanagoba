import "server-only";
import type { Filter } from "mongodb";
import { BREAKDOWN, FILTERS, optionLabel, toQuery, type AdminCollection } from "./admin";
import { blockedReason } from "./auth/lockout";
import type { MonthTotals } from "./data";
import { addMonths, monthRange, paymentDays, today } from "./dates";
import { collections, getDb } from "./db";
import { formatDate, formatMoney, formatPeriod, pick, type Dict } from "./i18n";
import type {
  ApartmentDoc, Author, BuildingDoc, ExpenseDoc, FileDoc, IssueDoc, Locale, LocalizedText, PaymentDoc, SuggestionDoc, UserDoc,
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
  buildings: BuildingDoc; apartments: ApartmentDoc; users: UserDoc; payments: PaymentDoc;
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
      },
    };
  },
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
  buildings: { name: 1, _id: 1 }, apartments: { buildingId: 1, number: 1 }, users: { createdAt: -1, _id: 1 }, payments: { paidOn: -1, _id: 1 },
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
    name === "payments" || name === "files" ? users.find({ _id: { $in: [...ids("recordedBy"), ...ids("uploadedBy")] } }, { projection: { name: 1 } }).toArray() : [],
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

/** Money, sign-ups and payment days across all buildings. */
export async function getOverview() {
  const { buildings, expenses, payments, users } = await collections();
  const date = today();
  const month = date.slice(0, 7);
  const monthly = (day: string) => [{ $group: { _id: { $substrCP: [`$${day}`, 0, 7] }, sum: { $sum: "$amount" } } }];
  const [all, paid, spent, newUsers] = await Promise.all([
    buildings.find({}, { projection: { openingBalance: 1, dueDay: 1 } }).toArray(),
    payments.aggregate<{ _id: string; sum: number }>(monthly("paidOn")).toArray(),
    expenses.aggregate<{ _id: string; sum: number }>(monthly("date")).toArray(),
    users.countDocuments({ createdAt: { $gte: new Date(`${month}-01T00:00:00+04:00`) } }),
  ]);
  const sum = (rows: { sum: number }[]) => rows.reduce((total, r) => total + r.sum, 0);
  const of = (rows: { _id: string; sum: number }[], period: string) => rows.find((r) => r._id === period)?.sum ?? 0;
  const collected = sum(paid);
  const totalSpent = sum(spent);
  return {
    collected, spent: totalSpent, newUsers,
    balance: all.reduce((total, b) => total + b.openingBalance, 0) + collected - totalSpent,
    months: monthRange(addMonths(month, -5), month).map((period): MonthTotals => ({ period, income: of(paid, period), expense: of(spent, period) })),
    ...paymentDays(all.map((b) => b.dueDay), date),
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
