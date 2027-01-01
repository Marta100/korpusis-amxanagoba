import { CalendarCheck, CircleAlert, CircleCheck, CircleDot, CircleX, Clock, LoaderCircle } from "lucide-react";
import type { AuthorView } from "@/lib/data";
import { formatMoney, type Dict } from "@/lib/i18n";
import { CONTACT_EMAIL, serviceFee, SMALL_BUILDING } from "@/lib/service";
import { isChairperson, type IssueStatus, type PaymentStatus, type Priority, type SuggestionStatus } from "@/lib/types";

const PAYMENT = {
  paid: ["bg-paid-bg text-paid", CircleCheck],
  pending: ["bg-pending-bg text-pending", Clock],
  overdue: ["bg-overdue-bg text-overdue", CircleAlert],
} as const;

export function PaymentChip({ status, t }: { status: PaymentStatus; t: Dict }) {
  const [style, Icon] = PAYMENT[status];
  return <span className={`chip ${style}`}><Icon size={14} aria-hidden />{t.paymentStatus[status]}</span>;
}

const ISSUE = {
  new: ["bg-[#e4eefb] text-[#1f5497]", CircleDot],
  in_progress: ["bg-pending-bg text-pending", LoaderCircle],
  resolved: ["bg-paid-bg text-paid", CircleCheck],
} as const;

export function IssueChip({ status, t }: { status: IssueStatus; t: Dict }) {
  const [style, Icon] = ISSUE[status];
  return <span className={`chip ${style}`}><Icon key={status} size={14} aria-hidden />{t.issueStatus[status]}</span>;
}

const SUGGESTION = {
  new: ["bg-[#e4eefb] text-[#1f5497]", CircleDot],
  planned: ["bg-pending-bg text-pending", CalendarCheck],
  done: ["bg-paid-bg text-paid", CircleCheck],
  declined: ["bg-canvas text-muted", CircleX],
} as const;

export function SuggestionChip({ status, t }: { status: SuggestionStatus; t: Dict }) {
  const [style, Icon] = SUGGESTION[status];
  return <span className={`chip ${style}`}><Icon size={14} aria-hidden />{t.suggestionStatus[status]}</span>;
}

/** Residents see "Apartment 14"; the chairperson also sees the name (see lib/data.ts). */
export function authorLabel(a: AuthorView, t: Dict) {
  if (a.isMe) return t.common.you;
  const base = a.role === "resident" ? t.common.apartment(a.apartmentNumber) : t.roles[a.role];
  return a.name ? `${a.name}, ${base}` : base;
}

export function PriorityLabel({ priority, t }: { priority: Priority; t: Dict }) {
  const level = { low: 1, medium: 2, high: 3 }[priority];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((n) => (
          <span key={n} style={{ height: 3 + n * 3 }} className={`w-1 rounded-sm ${n <= level ? (level === 3 ? "bg-overdue" : "bg-muted") : "bg-line"}`} />
        ))}
      </span>
      {t.priority[priority]}
    </span>
  );
}

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <header className="page-band on-dark flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-balance lg:text-4xl">{title}</h1>
        {sub && <p className="mt-1.5 text-sm text-white/85 lg:text-base">{sub}</p>}
      </div>
      {children}
    </header>
  );
}

export function Contact({ t }: { t: Dict }) {
  return <span>{t.contact} <a href={`mailto:${CONTACT_EMAIL}`} className="inline-block font-semibold underline underline-offset-4">{CONTACT_EMAIL}</a></span>;
}

export function ServicePrices({ t }: { t: Dict }) {
  return (
    <ul className="grid gap-1">
      <li>{t.service.upTo(SMALL_BUILDING)}: <strong>{t.service.perMonth(formatMoney(serviceFee(SMALL_BUILDING)))}</strong></li>
      <li>{t.service.over(SMALL_BUILDING)}: <strong>{t.service.perMonth(formatMoney(serviceFee(SMALL_BUILDING + 1)))}</strong></li>
    </ul>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function FormError({ message }: { message: React.ReactNode }) {
  return message ? <p role="alert" className="rounded-lg bg-overdue-bg px-3 py-2 text-sm font-medium text-overdue">{message}</p> : null;
}
