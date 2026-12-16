import { Check } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Facade } from "@/components/facade";
import { LocaleSwitch, Logo } from "@/components/nav";
import { getCurrentUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { t } = await getI18n();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col p-5 sm:p-8">
        <div className="flex items-center justify-between"><Link href="/" className="rounded-lg"><Logo /></Link><LocaleSwitch /></div>
        <main className="mx-auto my-auto w-full max-w-sm py-10">{children}</main>
      </div>
      <aside className="hidden flex-col justify-end overflow-hidden bg-brand-950 p-12 text-white lg:flex">
        <Facade />
        <p className="mt-10 max-w-lg text-2xl font-semibold leading-snug text-balance">{t.tagline}</p>
        <ul className="mt-6 grid gap-2.5 text-sm text-brand-100">
          {[t.auth.point1, t.auth.point2, t.auth.point3].map((p) => (
            <li key={p} className="flex items-center gap-2.5"><Check size={16} aria-hidden />{p}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
