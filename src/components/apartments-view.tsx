"use client";
import { CircleAlert, CircleCheck, Clock, House } from "lucide-react";
import { useState } from "react";
import { deletePayment, recordPayment } from "@/actions/finance";
import type { ApartmentView, PaymentView } from "@/lib/data";
import { formatDate, formatMoney, formatPeriod } from "@/lib/i18n";
import type { PaymentStatus } from "@/lib/types";
import { DeleteDialog, Modal } from "./modal";
import { MonthPicker, MyApartment, type BankAccount } from "./my-apartment";
import { useI18n, useSubmit } from "./providers";
import { FormError, PageHeader, PaymentChip } from "./ui";

const STATUSES: PaymentStatus[] = ["paid", "pending", "overdue"];
const WINDOW = {
  paid: ["border-[#a9d9be] bg-paid-bg text-paid", CircleCheck],
  pending: ["border-[#f0d48f] bg-pending-bg text-pending", Clock],
  overdue: ["border-[#f2b5b0] bg-overdue-bg text-overdue", CircleAlert],
} as const;

export function ApartmentsView({ apartments, isChair, fee, dueDay, inviteCode, bankAccount }: {
  apartments: ApartmentView[]; isChair: boolean; fee: number; dueDay: number; inviteCode?: string; bankAccount?: BankAccount;
}) {
  const { t } = useI18n();
  const [filter, setFilter] = useState<PaymentStatus | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = apartments.find((a) => a.id === selectedId);
  const mine = apartments.find((a) => a.isMine);
  const floors = [...new Set(apartments.map((a) => a.floor))].sort((a, b) => b - a);
  // One row per floor where there is room: 3 to 6 apartments wide.
  const columns = Math.min(6, Math.max(3, ...floors.map((f) => apartments.filter((a) => a.floor === f).length)));
  const rows = apartments.filter((a) => !filter || a.status === filter);

  return (
    <>
      <PageHeader title={t.apartments.title} sub={t.apartments.sub(formatMoney(fee), dueDay)}>
        {inviteCode && <p className="text-xs text-white/85 sm:text-right">{t.apartments.invite}<span className="mt-0.5 block select-all font-mono text-base font-semibold text-white">{inviteCode}</span></p>}
      </PageHeader>

      <div role="group" aria-label={t.apartments.status} className="mb-5 flex flex-wrap gap-2">
        {[null, ...STATUSES].map((s) => (
          <button key={s ?? "all"} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)}
            className={`min-h-9 rounded-lg border px-3 text-sm font-medium ${filter === s ? "border-brand-700 bg-brand-50 text-brand-800" : "border-line bg-surface text-muted hover:text-ink"}`}>
            {s ? t.paymentStatus[s] : t.common.all} <span className="tabular-nums">{apartments.filter((a) => !s || a.status === s).length}</span>
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="card p-5">
          <h2 className="font-bold">{t.apartments.facade}</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted">{isChair ? t.apartments.facadeHint : t.apartments.privacy}</p>
          <div className="rounded-t-lg border-x-4 border-t-8 border-brand-950/80 bg-canvas p-3">
            {floors.map((floor) => (
              <div key={floor} className="flex items-center gap-2 py-1">
                <span className="w-5 shrink-0 text-center text-xs font-semibold tabular-nums text-muted" title={t.common.floor(floor)}>{floor}</span>
                <div className="grid flex-1 grid-cols-3 gap-2 sm:grid-cols-[repeat(var(--columns),minmax(0,1fr))]" style={{ "--columns": columns } as React.CSSProperties}>
                  {apartments.filter((a) => a.floor === floor).map((a) => {
                    const [style, Icon] = WINDOW[a.status];
                    const className = `tile flex min-h-11 items-center justify-between gap-1 rounded-md border px-2.5 text-sm font-bold tabular-nums ${style} ${a.isMine ? "ring-2 ring-brand-700 ring-offset-1" : ""} ${filter && a.status !== filter ? "opacity-25" : ""}`;
                    const label = `${t.common.apartment(a.number)}: ${t.paymentStatus[a.status]}${a.isMine ? ` (${t.my.title})` : ""}`;
                    const content = <><span className="flex items-center gap-1">{a.number}{a.isMine && <House size={13} aria-hidden />}</span><Icon size={16} aria-hidden /></>;
                    return isChair
                      ? <button key={a.id} type="button" aria-label={label} title={label} onClick={() => setSelectedId(a.id)} className={className}>{content}</button>
                      : <div key={a.id} role="img" aria-label={label} title={label} className={className}>{content}</div>;
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="h-2 rounded-b bg-brand-950/80" aria-hidden />
          <div className="mt-4 flex flex-wrap gap-2">{STATUSES.map((s) => <PaymentChip key={s} status={s} t={t} />)}</div>
        </section>

        {isChair ? (
          <section className="card overflow-hidden">
            {rows.length === 0 && <p className="p-10 text-center text-sm text-muted">{t.apartments.empty}</p>}
            <ul className="divide-y divide-line">{rows.map((a) => (
              <li key={a.id}>
                <button type="button" onClick={() => setSelectedId(a.id)} className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left text-sm -outline-offset-2 hover:bg-canvas">
                  <span className="min-w-0"><span className="font-semibold">{t.common.apartment(a.number)}</span><span className="block truncate text-xs text-muted">{a.details?.owner}</span></span>
                  <span className="flex shrink-0 flex-col items-end gap-1"><PaymentChip status={a.status} t={t} />{!!a.details?.debt && <span className="text-xs font-semibold tabular-nums">{formatMoney(a.details.debt)}</span>}</span>
                </button>
              </li>
            ))}</ul>
          </section>
        ) : mine && <MyApartment apartment={mine} fee={fee} dueDay={dueDay} bankAccount={bankAccount} showHistory />}
      </div>

      {selected?.details && <ApartmentDialog key={selected.id} apartment={selected} fee={fee} onClose={() => setSelectedId(null)} />}
    </>
  );
}

function ApartmentDialog({ apartment, fee, onClose }: { apartment: ApartmentView; fee: number; onClose: () => void }) {
  const { t } = useI18n();
  const d = apartment.details!;
  const [deleting, setDeleting] = useState<PaymentView | null>(null);
  return (
    <Modal title={`${t.common.apartment(apartment.number)}, ${t.common.floor(apartment.floor)}`} onClose={onClose}>
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <Item label={t.apartments.owner}>{d.owner || t.apartments.noOwner}</Item>
        <Item label={t.apartments.status}><PaymentChip status={apartment.status} t={t} /></Item>
        <Item label={t.apartments.debt}><span className="font-bold tabular-nums">{formatMoney(d.debt)}</span></Item>
      </dl>

      <section className="mt-5 border-t border-line pt-5">
        <h3 className="mb-3 font-semibold">{t.apartments.recordTitle}</h3>
        {d.unpaid.length === 0 ? <p className="text-sm text-muted">{t.apartments.nothingDue}</p> : <RecordForm key={d.unpaid.join()} apartmentId={apartment.id} unpaid={d.unpaid} fee={fee} />}
      </section>

      <section className="mt-5 border-t border-line pt-5">
        <h3 className="mb-1 font-semibold">{t.my.history}</h3>
        {d.payments.length === 0 && <p className="text-sm text-muted">{t.my.noHistory}</p>}
        <ul className="divide-y divide-line text-sm">{d.payments.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1">{formatPeriod(p.period, t)}<span className="block text-xs text-muted">{t.method[p.method]}, {formatDate(p.paidOn, t)}</span></span>
            <span className="font-semibold tabular-nums">{formatMoney(p.amount)}</span>
            <button type="button" aria-label={`${t.common.delete}: ${formatPeriod(p.period, t)}`} onClick={() => setDeleting(p)}
              className="min-h-11 rounded-md px-2 text-xs font-semibold text-muted hover:bg-overdue-bg hover:text-overdue">{t.common.delete}</button>
          </li>
        ))}</ul>
      </section>
      {deleting && (
        <DeleteDialog id={deleting.id} title={t.apartments.deleteTitle} done={t.apartments.undone} action={deletePayment} onClose={() => setDeleting(null)}
          text={t.apartments.deleteText(t.common.apartment(apartment.number), formatPeriod(deleting.period, t), formatMoney(deleting.amount))} />
      )}
    </Modal>
  );
}

function RecordForm({ apartmentId, unpaid, fee }: { apartmentId: string; unpaid: string[]; fee: number }) {
  const { t, toast } = useI18n();
  const [selected, setSelected] = useState(unpaid.slice(0, 1));
  const { submit, pending, error } = useSubmit(recordPayment, () => toast(t.apartments.recorded));
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid gap-4">
      <input type="hidden" name="apartmentId" value={apartmentId} />
      <MonthPicker unpaid={unpaid} fee={fee} selected={selected} onChange={setSelected} />
      <fieldset className="flex flex-wrap gap-x-5">
        <legend className="mb-1 text-sm font-medium">{t.apartments.method}</legend>
        {(["transfer", "cash"] as const).map((m) => <label key={m} className="flex min-h-10 items-center gap-2 text-sm"><input type="radio" name="method" value={m} defaultChecked={m === "transfer"} className="size-4 accent-brand-700" />{t.method[m]}</label>)}
      </fieldset>
      <FormError message={error} />
      <button className="btn-primary" disabled={pending || !selected.length}>{pending ? t.common.saving : t.apartments.record(formatMoney(selected.length * fee))}</button>
    </form>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="mb-1 text-xs text-muted">{label}</dt><dd className="font-medium">{children}</dd></div>;
}
