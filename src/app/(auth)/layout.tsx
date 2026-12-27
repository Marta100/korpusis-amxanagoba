import { Check } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BuildingPhoto } from "@/components/building-photo";
import { LocaleSwitch, Logo } from "@/components/nav";
import { Contact } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth/session";
import { getI18n } from "@/lib/i18n/server";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  const { t } = await getI18n();
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col">
        {/* Phones get the photo behind this bar; wide screens get it beside the form. */}
        <div className="flex h-44 items-start justify-between bg-cover bg-[50%_32%] p-5 text-night max-lg:bg-[url(../assets/building.webp)] sm:h-56 sm:p-8 lg:h-auto"><Link href="/" className="rounded-lg"><Logo /></Link><LocaleSwitch /></div>
        <main className="mx-auto my-auto w-full max-w-sm px-5 py-10 sm:px-0">{children}</main>
        <footer className="px-5 pb-6 text-center text-xs text-muted sm:px-8"><Contact t={t} /></footer>
      </div>
      <aside className="hero on-dark top-0 hidden h-svh text-white lg:sticky lg:flex">
        <BuildingPhoto word={t.photoWord} />
        <div className="relative p-12">
          <p className="max-w-lg text-2xl font-bold leading-snug text-balance xl:text-3xl">{t.tagline}</p>
          <ul className="mt-6 grid gap-2.5 text-sm">
            {[t.auth.point1, t.auth.point2, t.auth.point3].map((p) => (
              <li key={p} className="flex items-center gap-2.5"><Check size={16} aria-hidden />{p}</li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
