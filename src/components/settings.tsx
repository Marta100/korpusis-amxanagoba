"use client";
import Link from "next/link";
import { useState } from "react";
import { deactivateResident, reactivateResident } from "@/actions/auth";
import { saveBuilding } from "@/actions/building";
import type { ResidentAccount } from "@/lib/data";
import { formatMoney } from "@/lib/i18n";
import { serviceFee } from "@/lib/service";
import { moneyInput, numberInput } from "./auth-forms";
import { DeleteDialog } from "./modal";
import type { BankAccount } from "./my-apartment";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError } from "./ui";

export function BuildingForm({ name, address, monthlyFee, dueDay, openingBalance, bankAccount }: {
  name: string; address: string; monthlyFee: number; dueDay: number; openingBalance: number; bankAccount?: BankAccount;
}) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(saveBuilding, () => toast(t.settings.saved));
  const gel = (tetri: number) => (tetri / 100).toFixed(2);
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 font-bold">{t.settings.building}</h2>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid gap-4">
        <Field label={t.auth.buildingName}><input className="input" name="buildingName" defaultValue={name} required minLength={2} maxLength={80} /></Field>
        <Field label={t.auth.address}><input className="input" name="address" defaultValue={address} required minLength={2} maxLength={160} /></Field>
        <div className="grid grid-cols-2 items-end gap-3">
          <Field label={t.auth.monthlyFee}><input {...moneyInput} name="monthlyFee" defaultValue={gel(monthlyFee)} /></Field>
          <Field label={t.auth.dueDay}><input {...numberInput} name="dueDay" max={28} defaultValue={dueDay} /></Field>
        </div>
        <p className="-mt-2 text-xs text-muted">{t.settings.feeHint}</p>
        <Field label={t.settings.openingBalance} hint={t.settings.openingHint}><input {...moneyInput} name="openingBalance" defaultValue={gel(openingBalance)} /></Field>
        <Field label={`${t.auth.bankRecipient} (${t.common.optional})`}><input className="input" name="bankRecipient" defaultValue={bankAccount?.recipient} maxLength={120} /></Field>
        <Field label={`${t.auth.iban} (${t.common.optional})`} hint={t.auth.bankHint}><input className="input" name="iban" defaultValue={bankAccount?.iban} autoCapitalize="characters" autoComplete="off" maxLength={42} /></Field>
        <FormError message={error} />
        <button className="btn-primary justify-self-end" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
      </form>
    </section>
  );
}

/** Only a price list: the site does not take the payment. The admin records it in the admin panel. */
export function ServiceFee({ apartments }: { apartments: number }) {
  const { t } = useI18n();
  const fee = serviceFee(apartments);
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-bold">{t.service.title}</h2>
      <p className="mt-0.5 text-xs text-muted">{t.service.apartments(apartments)}</p>
      <dl className="mt-3 divide-y divide-line text-sm">{([[t.service.month, 1], [t.service.halfYear, 6], [t.service.year, 12]] as const).map(([label, months]) => (
        <div key={months} className="flex justify-between gap-3 py-2.5"><dt>{label}</dt><dd className="font-semibold tabular-nums">{formatMoney(fee * months)}</dd></div>
      ))}</dl>
      <p className="mt-2 text-xs text-muted">{t.service.record} <Link href="/expenses" className="font-semibold text-brand-700 underline underline-offset-4">{t.expenses.title}</Link></p>
    </section>
  );
}

export function Residents({ residents, inviteCode }: { residents: ResidentAccount[]; inviteCode: string }) {
  const { t, toast } = useI18n();
  const [leaving, setLeaving] = useState<ResidentAccount | null>(null);
  const back = useSubmit(reactivateResident, () => toast(t.settings.reactivated));
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-bold">{t.settings.residents}</h2>
      <p className="mt-0.5 text-xs text-muted">{t.settings.residentsHint} <span className="select-all font-mono font-semibold text-ink">{inviteCode}</span></p>
      {residents.length === 0 && <p className="py-6 text-center text-sm text-muted">{t.settings.noResidents}</p>}
      <ul className="mt-2 divide-y divide-line">{residents.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
          <span className="min-w-0">
            <span className="font-semibold">{r.name}</span>, {t.common.apartment(r.apartmentNumber)}
            <span className="block truncate text-xs text-muted">{r.email}</span>
            {!r.active && <span className="chip mt-1 bg-canvas text-muted">{t.settings.inactive}</span>}
          </span>
          {r.active
            ? <button type="button" className="btn-secondary" aria-label={`${t.settings.deactivate}: ${r.name}`} onClick={() => setLeaving(r)}>{t.settings.deactivate}</button>
            : <button type="button" className="btn-secondary" aria-label={`${t.settings.reactivate}: ${r.name}`} disabled={back.pending} onClick={() => back.submit(r.id)}>{t.settings.reactivate}</button>}
        </li>
      ))}</ul>
      <FormError message={back.error} />
      {leaving && (
        <DeleteDialog id={leaving.id} title={t.settings.deactivateTitle} confirm={t.settings.deactivate} done={t.settings.deactivated} action={deactivateResident} onClose={() => setLeaving(null)}
          text={t.settings.deactivateText(leaving.name, t.common.apartment(leaving.apartmentNumber))} />
      )}
    </section>
  );
}
