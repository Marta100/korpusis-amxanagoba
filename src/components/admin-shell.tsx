"use client";
import { ChartPie, Globe, LogOut, Menu, Search, X } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/actions/auth";
import type { AdminCollection } from "@/lib/admin";
import { ADMIN_ICONS } from "./admin-charts";
import { LocaleSwitch, Logo } from "./nav";
import { useI18n, useSubmit } from "./providers";

const MAIN: AdminCollection[] = ["buildings", "apartments", "users", "payments", "expenses"];
const GENERAL: AdminCollection[] = ["issues", "suggestions", "files"];
const item = "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium";

/** `waiting` marks the collections where something needs attention: sign-ups to approve and new issues. */
export function AdminShell({ name, email, waiting, children }: {
  name: string; email: string; waiting: Partial<Record<AdminCollection, number>>; children: React.ReactNode;
}) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { submit: logout, pending } = useSubmit(signOut, () => window.location.assign("/login"));
  const close = () => setOpen(false);
  const current = [...MAIN, ...GENERAL].find((c) => path === `/admin/${c}`);

  const link = (href: string, label: string, Icon: typeof Globe, count = 0) => {
    const active = path === href;
    return (
      <Link key={href} href={href} onClick={close} aria-current={active ? "page" : undefined}
        className={`${item} ${active ? "bg-dusk font-semibold text-night" : "text-muted hover:bg-canvas hover:text-ink"}`}>
        <Icon size={18} className="shrink-0" aria-hidden /><span className="min-w-0 flex-1">{label}</span>
        {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-overdue px-1.5 text-xs font-semibold text-white tabular-nums">{count}</span>}
      </Link>
    );
  };
  const collection = (c: AdminCollection) => link(`/admin/${c}`, t.admin.collections[c], ADMIN_ICONS[c], waiting[c]);
  const heading = "mb-1.5 mt-5 px-3 text-xs font-semibold text-ink";

  return (
    <div className="min-h-dvh overflow-x-clip bg-linear-to-b from-canvas to-[#fbecd6] p-3 sm:p-4 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:items-start lg:gap-4">
      <aside className="card mb-3 p-4 sm:mb-4 lg:sticky lg:top-4 lg:mb-0 lg:max-h-[calc(100dvh-2rem)] lg:min-h-[calc(100dvh-2rem)] lg:overflow-y-auto" onKeyDown={(e) => e.key === "Escape" && close()}>
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin" onClick={close} className="rounded-lg px-1"><Logo /></Link>
          <button type="button" aria-expanded={open} aria-controls="admin-menu" onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-canvas lg:hidden">
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} {t.nav.menu}
          </button>
        </div>
        <nav id="admin-menu" aria-label={t.admin.title} className={open ? "" : "hidden lg:block"}>
          <h2 className={heading}>{t.admin.mainMenu}</h2>
          {link("/admin", t.admin.overview, ChartPie)}
          {MAIN.map(collection)}
          <h2 className={heading}>{t.admin.general}</h2>
          {GENERAL.map(collection)}
          {link("/dashboard", t.admin.toSite, Globe)}
          <button type="button" onClick={() => logout()} disabled={pending} className={`${item} text-left text-overdue hover:bg-overdue-bg`}><LogOut size={18} aria-hidden />{t.nav.logout}</button>
        </nav>
      </aside>

      <div className="min-w-0">
        <header className="card mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-3.5">
          <div className="mr-auto min-w-0">
            <h1 className="text-xl font-bold">{path === "/admin" ? t.dashboard.hello(name.split(" ")[0]) : current ? t.admin.collections[current] : t.admin.title}</h1>
            <p className="text-xs text-muted md:max-xl:hidden">{t.admin.sub}</p>
          </div>
          <Form action="/admin/users" role="search" className="relative max-sm:order-last max-sm:w-full sm:w-64">
            <input name="search" type="search" aria-label={t.admin.searchUsers} placeholder={t.admin.searchUsers} maxLength={200} className="input pr-11" />
            <button aria-label={t.admin.search} className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-lg text-muted hover:text-ink"><Search size={17} aria-hidden /></button>
          </Form>
          <LocaleSwitch />
          <div className="relative flex min-w-0 items-center gap-2.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-night text-sm font-bold text-dusk" aria-hidden>{name.slice(0, 1)}</span>
            <div className="min-w-0 text-xs leading-snug max-xl:sr-only"><p className="truncate text-sm font-semibold">{name}</p><p className="truncate text-muted">{email}</p></div>
          </div>
        </header>
        <main tabIndex={-1} className="page outline-none">{children}</main>
      </div>
    </div>
  );
}
