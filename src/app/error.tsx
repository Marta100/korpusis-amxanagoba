"use client";
import { useI18n } from "@/components/providers";
import { Contact } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main className="page-band on-dark m-0 lg:mb-0 grid min-h-dvh place-content-center gap-4 px-6 text-center">
      <h1 className="text-xl font-bold">{t.errors.pageTitle}</h1>
      <button className="btn-primary" onClick={reset}>{t.errors.retry}</button>
      <p className="text-sm"><Contact t={t} /></p>
    </main>
  );
}
