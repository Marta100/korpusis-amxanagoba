"use client";
import { Building2, LayoutDashboard, Lightbulb, LogOut, Menu, ReceiptText, Wrench, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { setLocale, signOut } from "@/actions/auth";
import type { Role } from "@/lib/types";
import { useI18n, useSubmit } from "./providers";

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
    <span className="flex items-center gap-2.5 text-lg font-bold">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icon.svg" alt="" width={32} height={32} /> {t.brand}
    </span>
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
        className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-sm font-medium xl:min-h-10 ${active ? "bg-brand-50 text-brand-800" : "text-muted hover:bg-canvas hover:text-ink"}`}
      >
        <Icon size={18} aria-hidden /> {t.nav[key]}
      </Link>
    );
  });
  const account = (
    <div className="min-w-0 text-sm leading-tight">
      <p className="truncate font-semibold">{name}</p>
      <p className="mt-0.5 whitespace-nowrap text-xs text-muted">{t.roles[role]} · {t.common.apartment(apartmentNumber)}</p>
    </div>
  );
  const signOutButton = (
    <button type="button" onClick={() => logout()} disabled={pending} className="flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted hover:bg-canvas hover:text-ink">
      <LogOut size={16} aria-hidden /> {t.nav.logout}
    </button>
  );
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-surface" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
        <div className="container-page flex h-16 items-center gap-6">
          <Link href="/dashboard" className="rounded-lg"><Logo /></Link>
          <nav className="hidden gap-1 xl:flex">{links}</nav>
          <div className="ml-auto hidden items-center gap-4 xl:flex"><LocaleSwitch />{account}{signOutButton}</div>
          <button
            type="button" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}
            className="ml-auto flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold hover:bg-canvas xl:hidden"
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} {t.nav.menu}
          </button>
        </div>
        {open && (
          <div id="site-menu" className="border-t border-line xl:hidden">
            <div className="container-page grid gap-3 py-4">
              <nav className="grid gap-1">{links}</nav>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">{account}<LocaleSwitch />{signOutButton}</div>
            </div>
          </div>
        )}
      </header>
      <main tabIndex={-1} className="container-page flex-1 py-6 outline-none lg:py-8">{children}</main>
      <footer className="border-t border-line bg-surface">
        <p className="container-page py-5 text-xs text-muted"><span className="font-semibold text-ink">{building}</span>, {address}</p>
      </footer>
    </div>
  );
}
