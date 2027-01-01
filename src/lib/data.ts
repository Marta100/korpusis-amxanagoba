import "server-only";
import { getBilling } from "./billing";
import { addMonths, monthRange, today } from "./dates";
import { collections } from "./db";
import { pick } from "./i18n";
import { compareSuggestions } from "./suggestions";
import { isChairperson } from "./types";
import type {
  Author, BuildingDoc, ExpenseCategory, IssueCategory, IssueDoc, IssueStatus, Locale, PaymentDoc, PaymentMethod,
  PaymentStatus, Priority, Role, SuggestionCategory, SuggestionStatus, UserDoc,
} from "./types";

// Views returned here are the only data that reaches the browser.
// Anything private to the chairperson must be left out HERE, not hidden in the UI.

export interface PaymentView { id: string; period: string; amount: number; method: PaymentMethod; paidOn: string }
export interface ApartmentPrivate {
  owner: string; debt: number; unpaid: string[]; overdue: string[]; payments: PaymentView[];
}
export interface ApartmentView {
  id: string; number: number; floor: number; status: PaymentStatus; isMine: boolean;
  /** Present only for the chairperson, or for the viewer's own apartment. */
  details?: ApartmentPrivate;
}
export interface MonthTotals { period: string; income: number; expense: number }
export interface ExpenseView {
  id: string; title: string; description: string; category: ExpenseCategory; amount: number; date: string; receiptUrl?: string;
}
export interface AuthorView { role: Role; apartmentNumber: number; name?: string; isMe: boolean }
export interface IssueView {
  id: string; title: string; description: string; location: string; floor: number | null; category: IssueCategory;
  priority: Priority; status: IssueStatus; photoUrl?: string; reporter: AuthorView; votes: number; hasVoted: boolean;
  commentCount: number; createdAt: string;
}
export interface IssueDetail extends IssueView {
  history: { status: IssueStatus; at: string; by: AuthorView; note?: string }[];
  comments: { id: string; text: string; at: string; author: AuthorView }[];
}
export interface PendingAccount { id: string; name: string; email: string; apartmentNumber: number }
export interface ResidentAccount extends PendingAccount { active: boolean }
export interface SuggestionView {
  id: string; title: string; description: string; category: SuggestionCategory; priority: Priority | null;
  status: SuggestionStatus; statusNote?: string; author: AuthorView; votes: number; hasVoted: boolean; createdAt: string;
}

export async function getBuilding(user: UserDoc): Promise<BuildingDoc> {
  const building = await (await collections()).buildings.findOne({ _id: user.buildingId });
  if (!building) throw new Error(`Building ${user.buildingId} not found`);
  return building;
}

/** The balance is always computed from the records, so it can never drift from what residents see listed. */
export async function getFinance(user: UserDoc) {
  const { payments, expenses } = await collections();
  const [building, paid, spent] = await Promise.all([
    getBuilding(user),
    payments.find({ buildingId: user.buildingId }, { projection: { amount: 1, paidOn: 1 } }).toArray(),
    expenses.find({ buildingId: user.buildingId }, { projection: { amount: 1, date: 1 } }).toArray(),
  ]);
  const currentMonth = today().slice(0, 7);
  const months = new Map<string, MonthTotals>(
    monthRange(addMonths(currentMonth, -5), currentMonth).map((period) => [period, { period, income: 0, expense: 0 }]),
  );
  let collected = 0;
  let totalSpent = 0;
  for (const p of paid) {
    collected += p.amount;
    const month = months.get(p.paidOn.slice(0, 7));
    if (month) month.income += p.amount;
  }
  for (const e of spent) {
    totalSpent += e.amount;
    const month = months.get(e.date.slice(0, 7));
    if (month) month.expense += e.amount;
  }
  return {
    openingBalance: building.openingBalance,
    collected,
    spent: totalSpent,
    balance: building.openingBalance + collected - totalSpent,
    months: [...months.values()],
    current: months.get(currentMonth)!,
  };
}

export async function getApartments(user: UserDoc, locale: Locale): Promise<ApartmentView[]> {
  const { apartments, payments } = await collections();
  const [building, docs, paid] = await Promise.all([
    getBuilding(user),
    apartments.find({ buildingId: user.buildingId }).sort({ number: 1 }).toArray(),
    payments.find({ buildingId: user.buildingId }).sort({ period: -1 }).toArray(),
  ]);
  const byApartment = new Map<string, PaymentDoc[]>();
  for (const p of paid) {
    const list = byApartment.get(p.apartmentId);
    if (list) list.push(p);
    else byApartment.set(p.apartmentId, [p]);
  }
  const date = today();
  return docs.map((a) => {
    const own = byApartment.get(a._id) ?? [];
    const billing = getBilling(building, new Set(own.map((p) => p.period)), date);
    const isMine = a._id === user.apartmentId;
    const view: ApartmentView = { id: a._id, number: a.number, floor: a.floor, status: billing.status, isMine };
    if (isChairperson(user) || isMine) {
      view.details = {
        owner: pick(a.owner, locale), debt: billing.debt,
        unpaid: billing.unpaid, overdue: billing.overdue,
        payments: own.map((p) => ({ id: p._id, period: p.period, amount: p.amount, method: p.method, paidOn: p.paidOn })),
      };
    }
    return view;
  });
}

export async function getExpenses(user: UserDoc, locale: Locale, limit = 0): Promise<ExpenseView[]> {
  const docs = await (await collections()).expenses
    .find({ buildingId: user.buildingId }).sort({ date: -1, createdAt: -1, _id: 1 }).limit(limit).toArray();
  return docs.map((e) => ({
    id: e._id, title: pick(e.title, locale), description: pick(e.description, locale), category: e.category,
    amount: e.amount, date: e.date, receiptUrl: e.receiptUrl,
  }));
}

function toAuthorView(author: Author, viewer: UserDoc, locale: Locale): AuthorView {
  const isMe = author.userId === viewer._id;
  const showName = isChairperson(viewer) || isMe;
  return {
    role: author.role, apartmentNumber: author.apartmentNumber, isMe,
    ...(showName ? { name: pick(author.name, locale) } : {}),
  };
}

function toIssueView(i: IssueDoc, viewer: UserDoc, locale: Locale): IssueView {
  return {
    id: i._id, title: pick(i.title, locale), description: pick(i.description, locale), location: pick(i.location, locale),
    floor: i.floor, category: i.category, priority: i.priority, status: i.status, photoUrl: i.photoUrl,
    reporter: toAuthorView(i.reporter, viewer, locale), votes: i.votes.length, hasVoted: i.votes.includes(viewer._id),
    commentCount: i.comments.length, createdAt: i.createdAt.toISOString(),
  };
}

export async function getIssues(user: UserDoc, locale: Locale): Promise<IssueView[]> {
  const docs = await (await collections()).issues.find({ buildingId: user.buildingId }).sort({ createdAt: -1 }).toArray();
  return docs.map((i) => toIssueView(i, user, locale));
}

export async function getIssue(user: UserDoc, id: string, locale: Locale): Promise<IssueDetail | null> {
  const i = await (await collections()).issues.findOne({ _id: id, buildingId: user.buildingId });
  if (!i) return null;
  return {
    ...toIssueView(i, user, locale),
    history: i.history.map((h) => ({ status: h.status, at: h.at.toISOString(), by: toAuthorView(h.by, user, locale), note: h.note && pick(h.note, locale) })),
    comments: i.comments.map((c) => ({
      id: c.id, text: pick(c.text, locale), at: c.at.toISOString(), author: toAuthorView(c.author, user, locale),
    })),
  };
}

export async function getPendingAccounts(user: UserDoc, locale: Locale): Promise<PendingAccount[]> {
  if (!isChairperson(user)) return [];
  const docs = await (await collections()).users.find({ buildingId: user.buildingId, pending: true }).sort({ createdAt: 1 }).toArray();
  return docs.map((u) => ({ id: u._id, name: pick(u.name, locale), email: u.email, apartmentNumber: u.apartmentNumber }));
}

/** Approved residents for the chairperson: the ones living here first, then deactivated accounts. */
export async function getResidents(user: UserDoc, locale: Locale): Promise<ResidentAccount[]> {
  if (!isChairperson(user)) return [];
  const docs = await (await collections()).users
    .find({ buildingId: user.buildingId, role: "resident", pending: { $ne: true } }).sort({ apartmentNumber: 1, createdAt: 1 }).toArray();
  return docs.map((u) => ({ id: u._id, name: pick(u.name, locale), email: u.email, apartmentNumber: u.apartmentNumber, active: !u.deactivatedAt }))
    .sort((a, b) => Number(b.active) - Number(a.active));
}

export async function getSuggestions(user: UserDoc, locale: Locale): Promise<SuggestionView[]> {
  const docs = await (await collections()).suggestions.find({ buildingId: user.buildingId }).toArray();
  return docs.map((s) => ({
    id: s._id, title: pick(s.title, locale), description: pick(s.description, locale), category: s.category,
    priority: s.priority, status: s.status, statusNote: s.statusNote && pick(s.statusNote, locale), author: toAuthorView(s.author, user, locale),
    votes: s.votes.length, hasVoted: s.votes.includes(user._id), createdAt: s.createdAt.toISOString(),
  })).sort(compareSuggestions);
}
