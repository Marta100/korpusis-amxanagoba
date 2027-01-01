import { ChevronRight, ThumbsUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { FundChart } from "@/components/fund-chart";
import { MyApartment } from "@/components/my-apartment";
import { PendingAccounts } from "@/components/pending-accounts";
import { IssueChip, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getApartments, getBuilding, getExpenses, getFinance, getIssues, getPendingAccounts } from "@/lib/data";
import { formatDate, formatMoney, pick, type Dict } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";
import { isChairperson } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.dashboard.title };
}

export default async function DashboardPage() {
  const user = await requireUser();
  const { locale, t } = await getI18n();
  const [building, finance, apartments, expenses, issues, pendingAccounts] = await Promise.all([
    getBuilding(user), getFinance(user), getApartments(user, locale), getExpenses(user, locale, 5), getIssues(user, locale),
    getPendingAccounts(user, locale),
  ]);
  const mine = apartments.find((a) => a.isMine);
  const overdue = apartments.filter((a) => a.status === "overdue");
  const paid = apartments.filter((a) => a.status === "paid").length;
  const active = issues.filter((i) => i.status !== "resolved");
  const isChair = isChairperson(user);

  return (
    <>
      <PageHeader title={t.dashboard.hello(pick(user.name, locale).split(" ")[0])} sub={pick(building.name, locale)} />

      {/* On phones this comes first; on wide screens it sits beside the chart. */}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5 lg:col-start-2 lg:row-start-2">
          <PendingAccounts accounts={pendingAccounts} />
          {mine && !(isChair && mine.status === "paid") && (
            <MyApartment
              apartment={mine} fee={building.monthlyFee} dueDay={building.dueDay}
              bankAccount={building.bankAccount && { ...building.bankAccount, recipient: pick(building.bankAccount.recipient, locale) }}
            />
          )}
          {isChair && (
            <Panel title={`${t.dashboard.overdueList} (${overdue.length})`} href="/apartments" t={t}>
              {overdue.length === 0 ? <Empty text={t.dashboard.noOverdue} /> : overdue.slice(0, 5).map((a) => (
                <li key={a.id} className="row flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0"><span className="font-semibold">{t.common.apartment(a.number)}</span><span className="block truncate text-xs text-muted">{a.details?.owner}</span></span>
                  <span className="font-semibold tabular-nums text-overdue">{formatMoney(a.details?.debt ?? 0)}</span>
                </li>
              ))}
            </Panel>
          )}
        </div>

        <section className="card grid overflow-hidden lg:col-span-2 lg:row-start-1 lg:grid-cols-[1.15fr_2fr]">
          <div className="bg-night p-5 text-white sm:p-6">
            <h2 className="text-sm font-medium text-brand-100">{t.dashboard.balance}</h2>
            <p className="mt-2 text-4xl font-bold tracking-tight"><CountUp value={finance.balance} /></p>
            <dl className="mt-5 grid gap-1.5 text-sm text-brand-50">
              <Row label={t.dashboard.opening} value={formatMoney(finance.openingBalance)} />
              <Row label={t.dashboard.collected} value={<>+<CountUp value={finance.collected} /></>} />
              <Row label={t.dashboard.spent} value={<>−<CountUp value={finance.spent} /></>} />
            </dl>
          </div>
          <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <Stat label={t.dashboard.monthIncome} value={formatMoney(finance.current.income)} />
            <Stat label={t.dashboard.monthExpense} value={formatMoney(finance.current.expense)} />
            <Stat label={t.dashboard.paidApartments} value={t.dashboard.ofTotal(paid, apartments.length)}>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-brand-100" aria-hidden>
                <div className="grow-x h-full rounded-full bg-brand-500" style={{ width: `${(paid / Math.max(1, apartments.length)) * 100}%` }} />
              </div>
            </Stat>
          </div>
        </section>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2"><FundChart months={finance.months} /></div>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Panel title={t.dashboard.recentExpenses} href="/expenses" t={t}>
          {expenses.length === 0 ? <Empty text={t.dashboard.noExpenses} /> : expenses.map((e) => (
            <li key={e.id} className="row flex items-start justify-between gap-4 py-3 text-sm">
              <span className="min-w-0"><span className="font-medium">{e.title}</span><span className="mt-0.5 block text-xs text-muted">{t.expenseCategory[e.category]}, {formatDate(e.date, t)}</span></span>
              <span className="shrink-0 font-semibold tabular-nums">{formatMoney(e.amount)}</span>
            </li>
          ))}
        </Panel>
        <Panel title={`${t.dashboard.activeIssues} (${active.length})`} href="/issues" t={t}>
          {active.length === 0 ? <Empty text={t.dashboard.noIssues} /> : active.slice(0, 5).map((i) => (
            <li key={i.id}>
              <Link href={`/issues/${i.id}`} className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-3 text-sm hover:bg-canvas">
                <span className="min-w-0">
                  <span className="font-medium">{i.title}</span>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-muted">{formatDate(i.createdAt, t)}<span className="flex items-center gap-1" aria-label={`${t.issues.affects}: ${i.votes}`}><ThumbsUp size={12} aria-hidden />{i.votes}</span></span>
                </span>
                <IssueChip status={i.status} t={t} />
              </Link>
            </li>
          ))}
        </Panel>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex justify-between gap-3"><dt>{label}</dt><dd className="font-semibold tabular-nums">{value}</dd></div>;
}

function Stat({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return <div className="flex flex-col justify-center p-5"><h2 className="text-sm text-muted">{label}</h2><p className="mt-1.5 text-2xl font-bold">{value}</p>{children}</div>;
}

function Panel({ title, href, t, children }: { title: string; href: string; t: Dict; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="font-bold">{title}</h2>
        <Link href={href} aria-label={`${t.common.seeAll}: ${title}`} className="flex min-h-8 items-center whitespace-nowrap text-xs font-semibold text-brand-700 hover:underline">{t.common.seeAll}<ChevronRight size={14} aria-hidden /></Link>
      </div>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  );
}

const Empty = ({ text }: { text: string }) => <li className="py-6 text-center text-sm text-muted">{text}</li>;
