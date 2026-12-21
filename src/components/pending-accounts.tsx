"use client";
import { useState } from "react";
import { approveResident, rejectResident } from "@/actions/auth";
import type { PendingAccount } from "@/lib/data";
import { DeleteDialog } from "./modal";
import { useI18n, useSubmit } from "./providers";
import { FormError } from "./ui";

/** New sign-ups cannot see anything until the chairperson confirms they live in that apartment. */
export function PendingAccounts({ accounts }: { accounts: PendingAccount[] }) {
  const { t, toast } = useI18n();
  const [rejecting, setRejecting] = useState<PendingAccount | null>(null);
  const approve = useSubmit(approveResident, () => toast(t.dashboard.approved));
  if (accounts.length === 0) return null;
  return (
    <section className="card p-5">
      <h2 className="font-bold">{t.dashboard.pendingTitle} ({accounts.length})</h2>
      <p className="mt-0.5 text-xs text-muted">{t.dashboard.pendingHint}</p>
      <ul className="mt-2 divide-y divide-line">{accounts.map((a) => (
        <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0">
            <span className="font-semibold">{a.name}</span>, {t.common.apartment(a.apartmentNumber)}
            <span className="block truncate text-xs text-muted">{a.email}</span>
          </span>
          <span className="flex gap-2">
            <button type="button" className="btn-secondary" aria-label={`${t.dashboard.reject}: ${a.name}`} onClick={() => setRejecting(a)}>{t.dashboard.reject}</button>
            <button type="button" className="btn-primary" aria-label={`${t.dashboard.approve}: ${a.name}`} disabled={approve.pending} onClick={() => approve.submit(a.id)}>{t.dashboard.approve}</button>
          </span>
        </li>
      ))}</ul>
      <FormError message={approve.error} />
      {rejecting && (
        <DeleteDialog id={rejecting.id} title={t.dashboard.rejectTitle} done={t.dashboard.rejected} action={rejectResident} onClose={() => setRejecting(null)}
          text={t.dashboard.rejectText(rejecting.name, t.common.apartment(rejecting.apartmentNumber))} />
      )}
    </section>
  );
}
