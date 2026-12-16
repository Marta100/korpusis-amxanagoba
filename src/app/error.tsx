"use client";
import { useI18n } from "@/components/providers";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <main className="grid min-h-[60vh] place-content-center gap-4 p-6 text-center">
      <h1 className="text-xl font-bold">{t.errors.pageTitle}</h1>
      <button className="btn-primary" onClick={reset}>{t.errors.retry}</button>
    </main>
  );
}
