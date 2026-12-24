"use client";
import type { ApartmentView } from "@/lib/data";
import { formatDate, formatMoney, formatPeriod } from "@/lib/i18n";
import { useI18n } from "./providers";
import { PaymentChip } from "./ui";

export interface BankAccount { recipient: string; iban: string }

export function MyApartment({ apartment, fee, dueDay, bankAccount, showHistory }: {
  apartment: ApartmentView; fee: number; dueDay: number; bankAccount?: BankAccount; showHistory?: boolean;
}) {
  const { t } = useI18n();
  const { unpaid, payments } = apartment.details!;
  const due = unpaid.length * fee;
  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t.my.title} <span className="font-medium text-muted">№{apartment.number}</span></h2>
        <PaymentChip status={apartment.status} t={t} />
      </div>
      {due > 0 ? (
        <div className="mt-4">
          <p className="text-xs text-muted">{t.my.owed}</p>
          <p className="text-2xl font-bold">{formatMoney(due)}</p>
          <p className="mt-1 text-xs text-muted">{apartment.status === "pending" ? t.my.dueBy(dueDay) : unpaid.map((p) => formatPeriod(p, t)).join(", ")}</p>
        </div>
      ) : <p className="mt-3 text-sm text-muted">{t.my.allPaid}</p>}
      {due > 0 && <HowToPay bankAccount={bankAccount} reference={`${t.common.apartment(apartment.number)}, ${unpaid.map((p) => formatPeriod(p, t)).join(", ")}`} />}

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
    </section>
  );
}

export function MonthPicker({ unpaid, fee, selected, onChange }: { unpaid: string[]; fee: number; selected: string[]; onChange: (periods: string[]) => void }) {
  const { t } = useI18n();
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium">{t.apartments.months}</legend>
      {unpaid.map((p) => (
        <label key={p} className="flex min-h-11 items-center gap-2.5 text-sm">
          <input type="checkbox" name="period" value={p} checked={selected.includes(p)} onChange={(e) => onChange(e.target.checked ? [...selected, p] : selected.filter((x) => x !== p))} className="size-5 accent-brand-700" />
          {formatPeriod(p, t)} <span className="ml-auto tabular-nums text-muted">{formatMoney(fee)}</span>
        </label>
      ))}
    </fieldset>
  );
}

function HowToPay({ bankAccount, reference }: { bankAccount?: BankAccount; reference: string }) {
  const { t, toast } = useI18n();
  return (
    <div className="mt-4 border-t border-line pt-4 text-sm">
      <h3 className="mb-2 font-semibold">{t.my.howToPay}</h3>
      {bankAccount ? (
        <dl className="grid gap-2.5">
          <div><dt className="text-xs text-muted">{t.my.recipient}</dt><dd className="break-words">{bankAccount.recipient}</dd></div>
          <div>
            <dt className="text-xs text-muted">{t.my.account}</dt>
            <dd className="flex flex-wrap items-center justify-between gap-2">
              <span className="select-all break-all font-semibold tabular-nums">{bankAccount.iban}</span>
              <button type="button" className="btn-secondary" onClick={() => navigator.clipboard.writeText(bankAccount.iban).then(() => toast(t.my.copied), () => {})}>{t.my.copy}</button>
            </dd>
          </div>
          <div><dt className="text-xs text-muted">{t.my.reference}</dt><dd>{reference}</dd></div>
        </dl>
      ) : <p className="text-muted">{t.my.noBank}</p>}
    </div>
  );
}
