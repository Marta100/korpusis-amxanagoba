import { Building2, ReceiptText, Wrench } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButtons } from "@/components/auth-forms";
import { Facade } from "@/components/facade";
import { LocaleSwitch, Logo } from "@/components/nav";
import { getCurrentUser } from "@/lib/auth/session";
import { isDemoMode, isDemoOnly } from "@/lib/config";
import { getI18n } from "@/lib/i18n/server";

/** Public page: it must never show data from a real building. */
export default async function HomePage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const { t } = await getI18n();
  const features = [
    [ReceiptText, t.home.fundTitle, t.home.fund],
    [Building2, t.home.paymentsTitle, t.home.payments],
    [Wrench, t.home.issuesTitle, t.home.issues],
  ] as const;
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="container-page flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
          <Logo />
          <div className="flex items-center gap-2 sm:gap-3">
            <LocaleSwitch />
            <Link href="/login" className="btn-secondary">{t.auth.signIn}</Link>
            {!isDemoOnly() && <Link href="/signup" className="btn-primary hidden sm:inline-flex">{t.auth.signUp}</Link>}
          </div>
        </div>
      </header>
      <main className="flex-1">
        <section className="overflow-hidden bg-brand-950 text-white">
          <div className="container-page grid items-end gap-12 pt-14 lg:grid-cols-[3fr_2fr] lg:pt-20">
            <div className="pb-14 lg:self-center lg:pb-20">
              <h1 className="max-w-3xl text-3xl font-bold leading-tight text-balance sm:text-4xl xl:text-5xl xl:leading-tight">{t.home.title}</h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-brand-100 sm:text-lg">{t.home.lead}</p>
              <div className="mt-8 text-ink">
                {isDemoMode() ? (
                  <>
                    <DemoButtons className="flex flex-col sm:flex-row" />
                    <p className="mt-2 text-sm text-brand-100">{isDemoOnly() ? t.home.demoOnlyNote : t.home.demoNote}</p>
                  </>
                ) : <Link href="/signup" className="btn-primary">{t.auth.signUp}</Link>}
              </div>
            </div>
            <div className="hidden lg:block"><Facade /></div>
          </div>
        </section>
        <section className="container-page py-14 lg:py-20">
          <h2 className="text-2xl font-bold text-balance">{t.home.featuresTitle}</h2>
          <ul className="mt-8 grid gap-8 md:grid-cols-3 lg:gap-12">
            {features.map(([Icon, title, text]) => (
              <li key={title} className="border-t-2 border-brand-500 pt-5">
                <h3 className="flex items-center gap-2.5 font-bold"><Icon size={20} className="text-brand-700" aria-hidden />{title}</h3>
                <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </section>
        {!isDemoOnly() && <section className="border-t border-line bg-surface">
          <div className="container-page flex flex-wrap items-center justify-between gap-6 py-10">
            <div><h2 className="text-lg font-bold">{t.home.joinTitle}</h2><p className="mt-1 text-sm text-muted">{t.home.join}</p></div>
            <Link href="/signup" className="btn-primary">{t.auth.signUp}</Link>
          </div>
        </section>}
      </main>
    </div>
  );
}
