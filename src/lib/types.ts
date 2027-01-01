export type Locale = "ka" | "en";
/** Text typed by users is a plain string; a record may also hold both languages. */
export type LocalizedText = string | { ka: string; en: string };

export const ROLES = ["resident", "chairperson", "admin"] as const;
export type Role = (typeof ROLES)[number];
export const isChairperson = (user: { role: Role }) => user.role === "chairperson";

/** The only account that can be the admin; the role alone is not enough. */
export const ADMIN_EMAIL = "gogidzenatia5@gmail.com";
export const isAdmin = (user: { role: Role; email: string }) => user.role === "admin" && user.email === ADMIN_EMAIL;

/** See blockedReason() in lib/auth/lockout.ts for how a status is stored. */
export const USER_STATUSES = ["active", "pending", "deactivated"] as const;

export const EXPENSE_CATEGORIES = ["elevator", "cleaning", "security", "lighting", "utilities", "repairs", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const ISSUE_CATEGORIES = ["elevator", "lighting", "plumbing", "cleaning", "security", "other"] as const;
export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const ISSUE_STATUSES = ["new", "in_progress", "resolved"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SUGGESTION_CATEGORIES = ["courtyard", "safety", "elevator", "lighting", "other"] as const;
export type SuggestionCategory = (typeof SUGGESTION_CATEGORIES)[number];

export const SUGGESTION_STATUSES = ["new", "planned", "done", "declined"] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

export const PAYMENT_METHODS = ["cash", "transfer"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentStatus = "paid" | "pending" | "overdue";

// ---- MongoDB documents. Money is always stored in tetri (1 GEL = 100 tetri). ----

export interface BuildingDoc {
  _id: string;
  name: LocalizedText;
  address: LocalizedText;
  inviteCode: string;
  floors: number;
  monthlyFee: number;
  dueDay: number;
  openingBalance: number;
  /** Shown to residents who owe money. */
  bankAccount?: { recipient: LocalizedText; iban: string };
  /** First billed month, "YYYY-MM". */
  billingStart: string;
}

export interface ApartmentDoc {
  _id: string;
  buildingId: string;
  number: number;
  floor: number;
  /** Name of the registered resident; empty until someone's account is approved. */
  owner: LocalizedText;
}

export interface UserDoc {
  _id: string;
  /** The admin belongs to no building: both ids are "" and the apartment number is 0. */
  buildingId: string;
  apartmentId: string;
  apartmentNumber: number;
  name: LocalizedText;
  email: string;
  role: Role;
  /** Sign-in methods linked to this user. Google users have { provider: "google", providerId: sub } and no password. */
  identities: { provider: string; providerId: string }[];
  passwordHash?: string;
  /** Set at sign-up; the account cannot sign in until the chairperson approves it. */
  pending?: boolean;
  /** Set when the resident moved out; the account is kept but cannot be used. */
  deactivatedAt?: Date;
  failedSignIns?: number;
  lockedUntil?: Date;
  /** Updated at most once an hour. */
  lastSeenAt?: Date;
  createdAt: Date;
}

export interface PaymentDoc {
  _id: string;
  buildingId: string;
  apartmentId: string;
  /** The month being paid for, "YYYY-MM". */
  period: string;
  amount: number;
  method: PaymentMethod;
  /** Calendar date of the payment, "YYYY-MM-DD". */
  paidOn: string;
  recordedBy: string;
}

/** What a building paid for using the site. Recorded by the admin. */
export interface ServicePaymentDoc {
  _id: string;
  buildingId: string;
  /** The first month paid for, "YYYY-MM". */
  period: string;
  months: number;
  amount: number;
  method: PaymentMethod;
  paidOn: string;
  recordedBy: string;
}

export interface ExpenseDoc {
  _id: string;
  buildingId: string;
  title: LocalizedText;
  description: LocalizedText;
  category: ExpenseCategory;
  amount: number;
  date: string;
  receiptUrl?: string;
  createdAt: Date;
}

export interface Author {
  userId: string;
  name: LocalizedText;
  role: Role;
  apartmentNumber: number;
}

export interface IssueDoc {
  _id: string;
  buildingId: string;
  title: LocalizedText;
  description: LocalizedText;
  location: LocalizedText;
  floor: number | null;
  category: IssueCategory;
  priority: Priority;
  status: IssueStatus;
  photoUrl?: string;
  reporter: Author;
  votes: string[];
  history: { status: IssueStatus; at: Date; by: Author; note?: LocalizedText }[];
  comments: { id: string; author: Author; text: LocalizedText; at: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SuggestionDoc {
  _id: string;
  buildingId: string;
  title: LocalizedText;
  description: LocalizedText;
  category: SuggestionCategory;
  /** Set by the chairperson; null until then. */
  priority: Priority | null;
  status: SuggestionStatus;
  /** The chairperson's reason for the current status. */
  statusNote?: LocalizedText;
  author: Author;
  votes: string[];
  createdAt: Date;
}

export interface FileDoc {
  _id: string;
  buildingId: string;
  contentType: string;
  data: import("mongodb").Binary;
  uploadedBy: string;
  createdAt: Date;
}

export type ActionResult = { ok: true; id?: string } | { ok: false; error: string };
