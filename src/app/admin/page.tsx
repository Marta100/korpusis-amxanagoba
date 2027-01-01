import { ArrowUpRight, Building2, CircleAlert, CircleCheck, HandCoins, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ADMIN_ICONS, Donut, Gauge, MonthBars } from "@/components/admin-charts";
import { CountUp } from "@/components/count-up";
import { FundChart } from "@/components/fund-chart";
import { PaymentChip } from "@/components/ui";
import { ADMIN_COLLECTIONS, type AdminCollection } from "@/lib/admin";
import { getOverview, getService, getStats } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth/session";
import { formatDate, formatMoney, formatPeriod } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.admin.title };
}

const kilobytes = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;
const signed = (tetri: number) => `${tetri > 0 ? "+" : ""}${formatMoney(tetri)}`;

export default async function AdminPage() {
  await requireAdmin();
  const { locale, t } = await getI18n();
  const [overview, service, list] = await Promise.all([
    getOverview(), getService(locale), Promise.all(ADMIN_COLLECTIONS.map(async (name) => [name, await getStats(name, t)] as const)),
  ]);
  const stats = Object.fromEntries(list) as Record<AdminCollection, (typeof list)[number][1]>;
  const { months, week, deadlines } = overview;
  const now = months[months.length - 1];
  const registered = stats.apartments.groups[0].options[0].count;
  const share = registered / Math.max(1, stats.apartments.count);
  const monthName = (month: string) => t.monthsShort[Number(month.slice(5)) - 1];
  const overdue = service.rows.filter((r) => r.status === "overdue").length;
  const waiting = stats.users.groups.find((g) => g.filter === "status")!.options.find((o) => o.value === "pending")!.count;
  const cards = [
    { label: t.admin.collections.buildings, value: stats.buildings.count, note: t.admin.collections.apartments, extra: stats.apartments.count, href: "/admin/buildings", Icon: Building2, tint: "bg-[#fdf0d3] text-pending" },
    { label: t.admin.collections.users, value: stats.users.count, note: t.admin.last30, extra: service.active, href: "/admin/users", Icon: Users, tint: "bg-[#e4eefb] text-[#1f5497]" },
    { label: t.admin.serviceIncome, value: <CountUp value={service.income} />, note: t.admin.thisMonth, extra: formatMoney(service.incomeByMonth.at(-1)!.value), href: "/admin/servicePayments", Icon: HandCoins, tint: "bg-paid-bg text-paid" },
    { label: t.admin.serviceDebt, value: <CountUp value={service.debt} />, note: t.admin.collections.buildings, extra: overdue, href: "#service", Icon: CircleAlert, tint: "bg-overdue-bg text-overdue" },
  ];
  const attention = [
    { count: overdue, text: t.admin.needFee, href: "#service" },
    { count: waiting, text: t.admin.needApproval, href: "/admin/users?status=pending" },
    { count: service.rows.filter((r) => !r.chair).length, text: t.admin.needChair, href: "#service" },
    { count: service.waitingIssues, text: t.admin.needIssues, href: `/admin/issues?status=new&to=${service.weekAgo}` },
  ].filter((a) => a.count);
  const funds = [
    [t.admin.allFunds, overview.balance, signed(now.income - now.expense)], [t.dashboard.collected, overview.collected, signed(now.income)], [t.dashboard.spent, overview.spent, formatMoney(now.expense)],
  ] as const;

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map(({ label, value, note, extra, href, Icon, tint }) => (
            <section key={label} className="card flex flex-col p-5">
              <h2 className="flex items-center gap-3 text-sm font-semibold"><span className={`grid size-9 shrink-0 place-items-center rounded-lg ${tint}`}><Icon size={18} aria-hidden /></span>{label}</h2>
              <p className="mb-3 mt-4 text-3xl font-bold tabular-nums">{value}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 text-xs text-muted">
                <span>{note}: <span className="font-semibold text-ink tabular-nums">{extra}</span></span>
                <Link href={href} aria-label={`${t.admin.details}: ${label}`} className="flex min-h-8 items-center gap-1 font-semibold text-brand-700 hover:underline">{t.admin.details}<ArrowUpRight size={14} aria-hidden /></Link>
              </div>
            </section>
          ))}
        </div>
        <section className="card p-5">
          <h2 className="font-bold">{t.admin.attention}</h2>
          {attention.length === 0 && <p className="mt-4 flex items-center gap-2 text-sm text-paid"><CircleCheck size={18} aria-hidden />{t.admin.allGood}</p>}
          <ul className="mt-3 divide-y divide-line">{attention.map((a) => (
            <li key={a.text}>
              <Link href={a.href} className="-mx-2 flex min-h-14 items-center gap-4 rounded-md px-2 text-sm hover:bg-canvas">
                <span className="grid h-8 min-w-8 place-items-center rounded-full bg-overdue-bg px-2 font-bold tabular-nums text-overdue">{a.count}</span>
                <span className="flex-1">{a.text}</span><ArrowUpRight size={16} className="shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}</ul>
        </section>
      </div>

      <section id="service" className="card scroll-mt-4 overflow-hidden">
        <div className="px-5 py-4"><h2 className="font-bold">{t.admin.serviceTitle}</h2><p className="mt-0.5 text-xs text-muted">{t.admin.serviceHint}</p></div>
        <div className="relative max-h-[32rem] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-y border-line bg-canvas text-xs text-muted">
              <tr>{[t.admin.fields.building, t.admin.fee, t.admin.fields.status, t.admin.paidUntil, t.admin.owed, t.admin.chair, t.admin.lastVisit].map((h) => <th key={h} scope="col" className="px-3 py-3 font-semibold first:pl-5">{h}</th>)}
                <th scope="col"><span className="sr-only">{t.admin.actions}</span></th></tr>
            </thead>
            <tbody className="divide-y divide-line">{service.rows.map((r) => (
              <tr key={r.id} className="hover:bg-canvas">
                <th scope="row" className="min-w-40 px-3 py-3 pl-5 font-semibold">{r.name}<span className="block text-xs font-normal text-muted">{r.address}</span></th>
                <td className="whitespace-nowrap px-3 py-3 tabular-nums">{formatMoney(r.fee)}<span className="block text-xs text-muted">{t.admin.collections.apartments}: {r.apartments}</span></td>
                <td className="px-3 py-3">{r.status === "paid" && !r.paidUntil ? <span className="whitespace-nowrap text-muted">{t.admin.notDue}</span> : <PaymentChip status={r.status} t={t} />}</td>
                <td className="whitespace-nowrap px-3 py-3">{r.paidUntil ? formatPeriod(r.paidUntil, t) : "—"}</td>
                <td className={`whitespace-nowrap px-3 py-3 tabular-nums ${r.debt ? "font-semibold text-overdue" : "text-muted"}`}>{formatMoney(r.debt)}</td>
                <td className="px-3 py-3">{r.chair ? <>{r.chair.name}<a href={`mailto:${r.chair.email}`} className="block text-xs text-brand-700 [overflow-wrap:anywhere] hover:underline">{r.chair.email}</a></> : <span className="text-muted">{t.admin.noChair}</span>}</td>
                <td className="whitespace-nowrap px-3 py-3 text-muted">{r.lastSeen ? formatDate(r.lastSeen, t) : t.admin.never}</td>
                <td className="px-3 py-2"><Link href={`/admin/servicePayments?building=${r.id}`} title={t.admin.record} aria-label={`${t.admin.record}: ${r.name}`} className="btn-secondary px-3"><Plus size={18} aria-hidden /></Link></td>
              </tr>
            ))}</tbody>
          </table>
          {service.rows.length === 0 && <p className="p-8 text-center text-sm text-muted">{t.admin.noBuildings}</p>}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card flex flex-col p-5">
          <h2 className="font-bold">{t.admin.serviceIncome}</h2><p className="text-xs text-muted">{t.admin.lastSixMonths}</p>
          <MonthBars color="var(--color-brand-500)" bars={service.incomeByMonth.map((m) => ({ label: monthName(m.month), value: m.value, text: formatMoney(m.value) }))} />
        </section>
        <section className="card flex flex-col p-5">
          <h2 className="font-bold">{t.admin.newUsers}</h2><p className="text-xs text-muted">{t.admin.lastSixMonths}</p>
          <MonthBars color="#2a78d6" bars={service.signUpsByMonth.map((m) => ({ label: monthName(m.month), value: m.value, text: String(m.value) }))} />
        </section>
        <section className="card p-5 md:max-xl:col-span-2">
          <h2 className="font-bold">{t.admin.visitors}</h2>
          <ul className="mt-2 divide-y divide-line text-sm">{service.visitors.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0"><span className="block truncate font-semibold">{v.name}</span><span className="block truncate text-xs text-muted">{[t.roles[v.role], v.building].filter(Boolean).join(", ")}</span></span>
              <span className="whitespace-nowrap text-xs text-muted">{formatDate(v.at, t)}</span>
            </li>
          ))}</ul>
        </section>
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

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-bold">{t.admin.funds}</h2><p className="text-xs text-muted">{t.admin.fundsHint}</p>
          <dl className="mt-3 divide-y divide-line">{funds.map(([label, value, month]) => (
            <div key={label} className="flex flex-wrap items-center justify-between gap-x-4 py-3.5">
              <dt className="text-sm">{label}<span className="block text-xs text-muted">{t.admin.thisMonth}: {month}</span></dt><dd className="text-2xl font-bold"><CountUp value={value} /></dd>
            </div>
          ))}</dl>
        </section>
        <FundChart months={months} />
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
