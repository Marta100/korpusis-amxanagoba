"use client";
import { Building2, LayoutDashboard, Lightbulb, LogOut, Menu, ReceiptText, Settings, ShieldCheck, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { setLocale, signOut } from "@/actions/auth";
import { isChairperson, type Role } from "@/lib/types";
import { useI18n, useSubmit } from "./providers";
import { Contact } from "./ui";

const ITEMS = [
  ["dashboard", "/dashboard", LayoutDashboard],
  ["expenses", "/expenses", ReceiptText],
  ["apartments", "/apartments", Building2],
  ["issues", "/issues", Wrench],
  ["suggestions", "/suggestions", Lightbulb],
] as const;

export function Logo() {
  const { t } = useI18n();
  return (
    <span className="block max-w-48 text-sm font-bold leading-tight 2xl:text-base 2xl:leading-tight">{t.brand}</span>
  );
}

export function LocaleSwitch() {
  const { locale, t } = useI18n();
  const { submit, pending } = useSubmit(setLocale);
  return (
    <div role="group" aria-label={t.nav.language} className="inline-flex justify-self-start rounded-lg border border-line bg-surface p-0.5 text-xs font-semibold">
      {(["ka", "en"] as const).map((l) => (
        <button
          key={l} type="button" disabled={pending} aria-pressed={locale === l} onClick={() => submit(l)}
          lang={l} aria-label={l === "ka" ? "ქართული" : "English"}
          className={`min-h-8 min-w-10 rounded-md px-2 ${locale === l ? "bg-brand-50 text-brand-800" : "text-muted hover:text-ink"}`}
        >
          {l === "ka" ? "ქარ" : "EN"}
        </button>
      ))}
    </div>
  );
}

// A full page load (not client navigation) so nothing cached for this user survives the sign-out.
const leave = () => window.location.assign("/login");

export function AppShell({ name, role, apartmentNumber, building, address, children }: {
  name: string; role: Role; apartmentNumber: number; building: string; address: string; children: React.ReactNode;
}) {
  const { t } = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { submit: logout, pending } = useSubmit(signOut, leave);
  const links = ITEMS.map(([key, href, Icon]) => {
    const active = path.startsWith(href);
    return (
      <Link
        key={key} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}
        className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium xl:min-h-10 ${active ? "bg-white/10 text-dusk" : "text-white/80 hover:bg-white/10 hover:text-white"}`}
      >
        <Icon size={18} aria-hidden /> {t.nav[key]}
      </Link>
    );
  });
  const isChair = isChairperson({ role });
  const who = (
    <>
      <span className="flex items-center gap-1.5 font-semibold"><span className="truncate">{name}</span>{isChair && <Settings size={14} className="shrink-0" aria-hidden />}</span>
      <span className="mt-0.5 block whitespace-nowrap text-xs text-white/75">{t.roles[role]} · {t.common.apartment(apartmentNumber)}</span>
    </>
  );
  const account = isChair
    ? <Link href="/settings" title={t.settings.title} onClick={() => setOpen(false)} aria-current={path.startsWith("/settings") ? "page" : undefined}
        className="-mx-2 min-w-0 rounded-lg px-2 py-1.5 text-sm leading-tight hover:bg-white/10 aria-[current]:bg-white/10">{who}<span className="sr-only">, {t.settings.title}</span></Link>
    : <div className="min-w-0 text-sm leading-tight">{who}</div>;
  const adminLink = role === "admin" && (
    <Link href="/admin" title={t.admin.title} className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-dusk hover:bg-white/10">
      <ShieldCheck size={18} aria-hidden /><span className="xl:max-2xl:sr-only">{t.admin.title}</span>
    </Link>
  );
  const signOutButton = (
    <button type="button" onClick={() => logout()} disabled={pending} className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white">
      <LogOut size={16} aria-hidden /> {t.nav.logout}
    </button>
  );
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <header className="on-dark sticky top-0 z-40 bg-night text-white" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        <div className="container-page flex h-16 items-center gap-6">
          <Link href="/dashboard" className="rounded-lg"><Logo /></Link>
          <nav className="hidden gap-1 xl:flex">{links}</nav>
          <div className="ml-auto hidden items-center gap-4 xl:flex">{adminLink}<LocaleSwitch />{account}{signOutButton}</div>
          <button
            type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}
            className="ml-auto flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-white/10 xl:hidden"
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} {t.nav.menu}
          </button>
        </div>
        {open && (
          <div id="site-menu" className="rise border-t border-white/20 xl:hidden">
            <div className="container-page grid gap-3 py-4">
              <nav className="grid gap-1">{links}</nav>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4">{account}{adminLink}<LocaleSwitch />{signOutButton}</div>
            </div>
          </div>
        )}
      </header>
      <main tabIndex={-1} className="page container-page flex-1 pb-6 outline-none lg:pb-8">{children}</main>
      <footer className="border-t border-line bg-surface">
        <div className="container-page flex flex-wrap justify-between gap-x-8 gap-y-2 py-5 text-xs text-muted"><p><span className="font-semibold text-ink">{building}</span>, {address}</p><Contact t={t} /></div>
      </footer>
    </div>
  );
}
