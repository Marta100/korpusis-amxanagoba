import Link from "next/link";
import { LocaleSwitch, Logo } from "@/components/nav";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line bg-surface">
        <div className="container-page flex h-16 items-center justify-between"><Link href="/" className="rounded-lg"><Logo /></Link><LocaleSwitch /></div>
      </header>
      <main className="container-page grid flex-1 place-content-center justify-items-center gap-3 py-16 text-center">
        <h1 className="text-2xl font-bold">{t.notFound.title}</h1>
        <p className="text-muted">{t.notFound.text}</p>
        <Link href="/" className="btn-primary mt-3">{t.notFound.home}</Link>
      </main>
    </div>
  );
}
