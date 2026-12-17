import type { Db } from "mongodb";
import seed from "../../data.json";
import { addMonths, toTbilisiDate } from "./dates";
import type {
  ApartmentDoc, BuildingDoc, ExpenseCategory, ExpenseDoc, IssueCategory, IssueDoc, IssueStatus, PaymentDoc,
  PaymentMethod, Priority, Role, SuggestionCategory, SuggestionDoc, SuggestionStatus, UserDoc,
} from "./types";

export const APP_COLLECTIONS = ["buildings", "apartments", "users", "payments", "expenses", "issues", "suggestions", "files", "meta"];

const DAY_MS = 86_400_000;
const tetri = (gel: number) => Math.round(gel * 100);

/** Turns data.json (relative dates, GEL) into database documents. */
export function buildSeed(now = new Date()) {
  const todayDate = toTbilisiDate(now);
  const currentMonth = todayDate.slice(0, 7);
  const buildingId = seed.building.id;
  const apartmentId = (n: number) => `${buildingId}-apt-${n}`;
  const dateOf = (monthOffset: number, day: number) => {
    const date = `${addMonths(currentMonth, monthOffset)}-${String(day).padStart(2, "0")}`;
    return date > todayDate ? todayDate : date; // never seed the future
  };
  const ago = (days: number, minutes = 0) => new Date(now.getTime() - days * DAY_MS + minutes * 60_000);

  const b = seed.building;
  const building: BuildingDoc = {
    _id: buildingId, name: b.name, address: b.address, inviteCode: b.inviteCode, floors: b.floors,
    monthlyFee: tetri(b.monthlyFee), dueDay: b.dueDay, openingBalance: tetri(b.openingBalance),
    billingStart: addMonths(currentMonth, b.billingStartOffset),
    ...("bankAccount" in b ? { bankAccount: b.bankAccount as BuildingDoc["bankAccount"] } : {}),
  };

  const apartments: ApartmentDoc[] = seed.apartments.map((a) => ({ _id: apartmentId(a.number), buildingId, ...a }));

  // Seeded users have no password: demo accounts open only through the demo buttons (see DEMO_MODE).
  const users: UserDoc[] = seed.users.map((u) => ({
    _id: u.id, buildingId, apartmentId: apartmentId(u.apartment), apartmentNumber: u.apartment, name: u.name,
    email: u.email, role: u.role as Role, identities: [], isDemo: "demo" in u && Boolean(u.demo), createdAt: now,
  }));
  const author = (id: string) => {
    const u = users.find((x) => x._id === id);
    if (!u) throw new Error(`data.json: unknown user "${id}"`);
    return { userId: u._id, name: u.name, role: u.role, apartmentNumber: u.apartmentNumber };
  };

  const payments: PaymentDoc[] = seed.payments.map((p) => {
    const period = addMonths(currentMonth, p.monthOffset);
    return {
      _id: `pay-${p.apartment}-${period}`, buildingId, apartmentId: apartmentId(p.apartment), period,
      amount: building.monthlyFee, method: p.method as PaymentMethod, paidOn: dateOf(p.monthOffset, p.day),
      recordedBy: p.method === "online" ? null : "user-chairperson",
    };
  });

  const expenses: ExpenseDoc[] = seed.expenses.map((e, i) => ({
    _id: `expense-${i + 1}`, buildingId, title: e.title, description: e.description,
    category: e.category as ExpenseCategory, amount: tetri(e.amount), date: dateOf(e.monthOffset, e.day),
    ...("receipt" in e && e.receipt ? { receiptUrl: e.receipt } : {}), createdAt: now,
  }));

  const issues: IssueDoc[] = seed.issues.map((i) => {
    const history = i.history.map((h, n) => ({
      status: h.status as IssueStatus, at: ago(h.daysAgo), by: author(n === 0 ? i.reporter : "user-chairperson"),
    }));
    const comments = i.comments.map((c, n) => ({
      id: `${i.id}-c${n + 1}`, author: author(c.user), text: c.text, at: ago(c.daysAgo, 20 + n),
    }));
    return {
      _id: i.id, buildingId, title: i.title, description: i.description, location: i.location, floor: i.floor,
      category: i.category as IssueCategory, priority: i.priority as Priority, status: history.at(-1)!.status,
      ...("photo" in i && i.photo ? { photoUrl: i.photo } : {}), reporter: author(i.reporter), votes: i.votes,
      history, comments, createdAt: history[0].at, updatedAt: history.at(-1)!.at,
    };
  });

  const suggestions: SuggestionDoc[] = seed.suggestions.map((s) => ({
    _id: s.id, buildingId, title: s.title, description: s.description, category: s.category as SuggestionCategory,
    priority: s.priority as Priority | null, status: s.status as SuggestionStatus, author: author(s.author),
    votes: s.votes, createdAt: ago(s.daysAgo),
  }));

  return { building, apartments, users, payments, expenses, issues, suggestions };
}

/**
 * Seeds once per database. IDs are fixed, so two serverless instances starting together
 * produce duplicate-key errors (ignored) rather than duplicate data.
 */
export async function seedIfEmpty(db: Db): Promise<boolean> {
  const meta = db.collection<{ _id: string; at: Date }>("meta");
  if (await meta.findOne({ _id: "seeded" })) return false;
  const data = buildSeed();
  const insert = async (name: string, docs: object[]) => {
    try {
      await db.collection(name).insertMany(docs, { ordered: false });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  };
  await insert("buildings", [data.building]);
  await insert("apartments", data.apartments);
  await insert("users", data.users);
  await insert("payments", data.payments);
  await insert("expenses", data.expenses);
  await insert("issues", data.issues);
  await insert("suggestions", data.suggestions);
  await meta.updateOne({ _id: "seeded" }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  return true;
}
