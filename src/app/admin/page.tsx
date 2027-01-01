import { ArrowUpRight, Banknote, ReceiptText, Users, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ADMIN_ICONS, Donut, Gauge } from "@/components/admin-charts";
import { CountUp } from "@/components/count-up";
import { FundChart } from "@/components/fund-chart";
import { ADMIN_COLLECTIONS, type AdminCollection } from "@/lib/admin";
import { getOverview, getStats } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth/session";
import { formatMoney, formatPeriod } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.admin.title };
}

const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const signed = (tetri: number) => `${tetri > 0 ? "+" : ""}${formatMoney(tetri)}`;

export default async function AdminPage() {
  await requireAdmin();
  const { t } = await getI18n();
  const [overview, list] = await Promise.all([
    getOverview(), Promise.all(ADMIN_COLLECTIONS.map(async (name) => [name, await getStats(name, t)] as const)),
  ]);
  const stats = Object.fromEntries(list) as Record<AdminCollection, (typeof list)[number][1]>;
  const { months, week, deadlines } = overview;
  const now = months[months.length - 1];
  const registered = stats.apartments.groups[0].options[0].count;
  const share = registered / Math.max(1, stats.apartments.count);
  const cards = [
    { label: t.admin.allFunds, value: <CountUp value={overview.balance} />, month: signed(now.income - now.expense), href: "/admin/buildings", Icon: Wallet, tint: "bg-[#fdf0d3] text-pending" },
    { label: t.dashboard.collected, value: <CountUp value={overview.collected} />, month: signed(now.income), href: "/admin/payments", Icon: Banknote, tint: "bg-paid-bg text-paid" },
    { label: t.dashboard.spent, value: <CountUp value={overview.spent} />, month: formatMoney(now.expense), href: "/admin/expenses", Icon: ReceiptText, tint: "bg-overdue-bg text-overdue" },
    { label: t.admin.collections.users, value: stats.users.count, month: `+${overview.newUsers}`, href: "/admin/users", Icon: Users, tint: "bg-[#e4eefb] text-[#1f5497]" },
  ];

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map(({ label, value, month, href, Icon, tint }) => (
            <section key={href} className="card flex flex-col p-5">
              <h2 className="flex items-center gap-3 text-sm font-semibold"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tint}`}><Icon size={18} aria-hidden /></span>{label}</h2>
              <p className="mb-3 mt-4 text-3xl font-bold tabular-nums">{value}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted">
                <span>{t.admin.thisMonth}: <span className="font-semibold text-ink tabular-nums">{month}</span></span>
                <Link href={href} aria-label={`${t.admin.details}: ${label}`} className="flex min-h-8 items-center gap-1 font-semibold text-brand-700 hover:underline">{t.admin.details}<ArrowUpRight size={14} aria-hidden /></Link>
              </div>
            </section>
          ))}
        </div>
        <FundChart months={months} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-5">
          <h2 className="font-bold">{t.admin.registeredShare}</h2>
          <p className="mb-3 mt-2 text-3xl font-bold tabular-nums">{(share * 100).toFixed(share > 0 && share < 0.1 ? 1 : 0)}% <span className="text-sm font-medium text-muted">{t.dashboard.ofTotal(registered, stats.apartments.count)}</span></p>
          <Gauge share={share} label={`${t.admin.registeredShare}: ${t.dashboard.ofTotal(registered, stats.apartments.count)}`} />
        </section>
        <section className="card p-5">
          <h2 className="mb-5 font-bold">{t.admin.issuesByStatus}</h2>
          <Donut title={t.admin.issuesByStatus} caption={t.admin.total}
            slices={stats.issues.groups[0].options.map((o) => ({ label: o.label, count: o.count, href: `/admin/issues?status=${o.value}` }))} />
        </section>
        <section className="card p-5 md:max-xl:col-span-2">
          <h2 className="flex flex-wrap justify-between gap-2 font-bold">{t.admin.deadlines}<span className="text-sm font-medium text-muted">{formatPeriod(now.period, t)}</span></h2>
          <ol className="mt-4 grid grid-cols-7 text-center text-xs">{week.map((d, i) => (
            <li key={d.date} aria-current={d.isToday ? "date" : undefined}>
              <span className="text-muted">{t.weekdays[i]}</span>
              <span className={`mx-auto mt-1.5 grid size-9 place-items-center rounded-full text-sm font-semibold tabular-nums ${d.isToday ? "bg-dusk text-night" : ""}`}>{Number(d.date.slice(8))}</span>
              <span className={`mx-auto mt-1 block size-1.5 rounded-full ${d.due ? "bg-expense" : ""}`}>{d.due && <span className="sr-only">{t.admin.deadline}</span>}</span>
            </li>
          ))}</ol>
          <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
            {deadlines.length === 0 && <li className="py-6 text-center text-muted">{t.admin.empty}</li>}
            {deadlines.slice(0, 3).map((d) => (
              <li key={d.date}><Link href={`/admin/buildings?dueDay=${Number(d.date.slice(8))}`} className="-mx-2 flex min-h-11 items-center justify-between gap-3 rounded-md px-2 hover:bg-canvas">
                <span className="font-semibold">{Number(d.date.slice(8))} {t.months[Number(d.date.slice(5, 7)) - 1]}</span><span className="text-muted">{t.admin.buildingCount(d.buildings)}</span>
              </Link></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card overflow-hidden">
        <h2 className="px-5 py-4 font-bold">{t.admin.collectionsTitle}</h2>
        <div className="relative overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-line bg-canvas text-xs text-muted">
              <tr>{[t.admin.collection, t.admin.records, t.admin.breakdown, t.admin.size, t.admin.storage, t.admin.indexes].map((h) => <th key={h} scope="col" className="whitespace-nowrap px-5 py-3 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">{list.map(([name, s]) => {
              const Icon = ADMIN_ICONS[name];
              return (
                <tr key={name} className="hover:bg-canvas">
                  <th scope="row" className="whitespace-nowrap px-5 py-3"><Link href={`/admin/${name}`} className="inline-flex min-h-9 items-center gap-3 font-semibold underline-offset-4 hover:underline"><Icon size={18} className="text-brand-700" aria-hidden />{t.admin.collections[name]}</Link></th>
                  <td className="px-5 py-3 font-semibold tabular-nums">{s.count}</td>
                  <td className="min-w-96 px-5 py-2">{s.groups.map((g) => (
                    <ul key={g.filter} className="flex flex-wrap gap-x-1 text-xs text-muted">
                      <li className="py-1.5 pr-1 font-semibold">{t.admin.fields[g.filter as keyof typeof t.admin.fields]}:</li>
                      {g.options.map((o) => <li key={o.value}><Link href={`/admin/${name}?${g.filter}=${encodeURIComponent(o.value)}`} className="inline-block rounded-md px-1.5 py-1.5 hover:bg-brand-50 hover:text-brand-800">{o.label} <span className="font-semibold text-ink tabular-nums">{o.count}</span></Link></li>)}
                    </ul>
                  ))}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums">{s.storage ? kilobytes(s.storage.size) : "—"}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums">{s.storage ? kilobytes(s.storage.disk) : "—"}</td>
                  <td className="px-5 py-3 tabular-nums">{s.storage?.indexes ?? "—"}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
