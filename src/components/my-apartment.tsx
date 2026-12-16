"use client";
import { Info } from "lucide-react";
import { useState } from "react";
import { payOnline } from "@/actions/finance";
import type { ApartmentView } from "@/lib/data";
import { formatDate, formatMoney, formatPeriod } from "@/lib/i18n";
import { Modal } from "./modal";
import { useI18n, useSubmit } from "./providers";
import { FormError, PaymentChip } from "./ui";

export function MyApartment({ apartment, fee, dueDay, canPay, showHistory }: {
  apartment: ApartmentView; fee: number; dueDay: number; canPay: boolean; showHistory?: boolean;
}) {
  const { t, toast } = useI18n();
  const [open, setOpen] = useState(false);
  const { submit, pending, error } = useSubmit(payOnline, () => { setOpen(false); toast(t.my.paid); });
  const { unpaid, payments } = apartment.details!;
  const due = unpaid.length * fee;
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t.my.title} <span className="font-medium text-muted">№{apartment.number}</span></h2>
        <PaymentChip status={apartment.status} t={t} />
      </div>
      {due > 0 ? (
        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs text-muted">{t.my.owed}</p>
            <p className="text-2xl font-bold">{formatMoney(due)}</p>
            <p className="mt-1 text-xs text-muted">{apartment.status === "pending" ? t.my.dueBy(dueDay) : unpaid.map((p) => formatPeriod(p, t)).join(", ")}</p>
          </div>
          {canPay && <button type="button" className="btn-primary" onClick={() => setOpen(true)}>{t.my.pay}</button>}
        </div>
      ) : <p className="mt-3 text-sm text-muted">{t.my.allPaid}</p>}

      {showHistory && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="mb-1 text-sm font-semibold">{t.my.history}</h3>
          {payments.length === 0 ? <p className="text-sm text-muted">{t.my.noHistory}</p> : (
            <ul className="divide-y divide-line text-sm">{payments.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2.5">
                <span>{formatPeriod(p.period, t)}<span className="block text-xs text-muted">{t.method[p.method]}, {formatDate(p.paidOn, t)}</span></span>
                <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
              </li>
            ))}</ul>
          )}
        </div>
      )}

      {open && (
        <Modal title={t.my.payTitle} onClose={() => setOpen(false)}>
          <p className="flex gap-2.5 rounded-lg bg-pending-bg p-3 text-sm text-pending"><Info size={18} className="mt-0.5 shrink-0" aria-hidden />{t.my.simulated}</p>
          <dl className="my-5 text-sm">
            {unpaid.map((p) => <div key={p} className="flex justify-between border-b border-line py-2.5"><dt>{formatPeriod(p, t)}</dt><dd className="tabular-nums">{formatMoney(fee)}</dd></div>)}
            <div className="flex justify-between py-3 text-base font-bold"><dt>{t.my.total}</dt><dd className="tabular-nums">{formatMoney(due)}</dd></div>
          </dl>
          <FormError message={error} />
          <button type="button" className="btn-primary mt-3 w-full" disabled={pending} onClick={() => submit()}>{pending ? t.common.saving : t.my.confirmPay(formatMoney(due))}</button>
        </Modal>
      )}
    </section>
  );
}
