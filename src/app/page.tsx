import Link from "next/link";
import { redirect } from "next/navigation";
import { BuildingPhoto } from "@/components/building-photo";
import { LocaleSwitch, Logo } from "@/components/nav";
import { Contact, ServicePrices } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/session";
import { today } from "@/lib/dates";
import { formatDate } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

/** Public page: it must never show data from a real building. */
export default async function HomePage() {
  if (await getCurrentUser()) redirect("/dashboard");
  const { t } = await getI18n();
  const features = [[t.home.fundTitle, t.home.fund], [t.home.paymentsTitle, t.home.payments], [t.home.issuesTitle, t.home.issues]];
  // Must stay equal to the limits the sign-up form accepts (actions/auth.ts).
  const facts = [[t.auth.apartmentCount, t.home.upTo(500)], [t.auth.floors, t.home.upTo(60)], [t.nav.language, t.home.languages], [t.home.access, t.home.accessBy]];
  return (
    <>
      <header className="absolute inset-x-0 top-0 z-10">
        <div className="container-page flex min-h-16 items-center justify-between gap-4 py-3 text-night">
          <Logo />
          <div className="flex items-center gap-3">
            <LocaleSwitch />
            <Link href="/login" className="inline-flex min-h-10 items-center px-2 text-sm font-semibold underline-offset-4 hover:underline">{t.auth.signIn}</Link>
          </div>
        </div>
        <div className="container-page hidden justify-between text-xs font-medium text-night lg:flex">
          <span>{[t.nav.expenses, t.nav.apartments, t.nav.issues, t.nav.suggestions].join(" · ")}</span>
          <span>{formatDate(today(), t)}</span>
        </div>
      </header>
      <main>
        <section className="hero on-dark">
          <BuildingPhoto word={t.photoWord} />
          <div className="container-page relative flex flex-wrap items-end justify-between gap-x-12 gap-y-8 pb-8 lg:flex-nowrap text-white lg:pb-12">
            <div className="max-w-2xl xl:max-w-3xl">
              <h1 className="text-3xl font-bold leading-tight text-balance sm:text-4xl xl:text-5xl xl:leading-tight">{t.home.title}</h1>
              <p className="mt-4 max-w-xl leading-relaxed text-pretty sm:text-lg">{t.home.lead}</p>
              <Link href="/signup?building=1" className="btn-primary mt-6 min-h-12 px-6 text-base">{t.auth.registerBuilding}</Link>
            </div>
            <dl className="hidden w-80 shrink-0 rounded-xl border border-white/25 bg-night/55 px-5 py-2 text-sm backdrop-blur-md md:block">
              {facts.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-white/20 py-2.5 last:border-0"><dt>{label}</dt><dd className="text-right font-semibold">{value}</dd></div>
              ))}
            </dl>
          </div>
        </section>
        <section className="container-page py-16 lg:py-28">
          <h2 className="max-w-2xl text-2xl font-bold text-balance sm:text-3xl">{t.home.featuresTitle}</h2>
          <dl className="mt-10 border-t border-line">
            {features.map(([title, text]) => (
              <div key={title} className="grid gap-x-12 gap-y-2 border-b border-line py-7 md:grid-cols-2 lg:py-9">
                <dt className="text-xl font-bold lg:text-2xl">{title}</dt>
                <dd className="max-w-prose leading-relaxed text-muted text-pretty">{text}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="on-dark bg-night text-white">
          <div className="container-page grid gap-12 py-14 md:grid-cols-2 lg:py-20">
            <div>
              <h2 className="text-2xl font-bold text-balance">{t.home.joinTitle}</h2>
              <p className="mt-2 max-w-prose text-brand-100 text-pretty">{t.home.join}</p>
              <Link href="/signup" className="mt-4 inline-flex min-h-11 items-center font-semibold text-dusk underline underline-offset-4">{t.auth.joinBuilding}</Link>
            </div>
            <div>
              <h2 className="mb-2 text-2xl font-bold text-balance">{t.service.title}</h2>
              <ServicePrices t={t} />
              <p className="mt-3 max-w-prose text-sm text-brand-100 text-pretty">{t.service.how}</p>
            </div>
          </div>
          <footer className="container-page border-t border-white/20 py-5 text-sm text-brand-100"><Contact t={t} /></footer>
        </section>
      </main>
    </>
  );
}
