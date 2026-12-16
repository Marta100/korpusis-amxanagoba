"use client";
import { Pencil, Plus, ReceiptText, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteExpense, saveExpense } from "@/actions/finance";
import type { ExpenseView } from "@/lib/data";
import { formatDate, formatMoney, formatPeriod } from "@/lib/i18n";
import { EXPENSE_CATEGORIES } from "@/lib/types";
import { Modal } from "./modal";
import { PhotoInput } from "./photo-input";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError, PageHeader } from "./ui";

type Dialog = { kind: "form" | "delete" | "receipt"; expense?: ExpenseView } | null;

export function ExpensesView({ expenses, canEdit, today }: { expenses: ExpenseView[]; canEdit: boolean; today: string }) {
  const { t } = useI18n();
  const [selectedMonth, setMonth] = useState("");
  const [category, setCategory] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);

  const months = [...new Set(expenses.map((e) => e.date.slice(0, 7)))];
  // A month disappears from the list when its last expense is deleted or moved.
  const month = months.includes(selectedMonth) ? selectedMonth : "";
  const inMonth = expenses.filter((e) => !month || e.date.startsWith(month));
  const shown = inMonth.filter((e) => !category || e.category === category);
  const total = (list: ExpenseView[]) => list.reduce((sum, e) => sum + e.amount, 0);
  const breakdown = EXPENSE_CATEGORIES
    .map((c) => ({ category: c, amount: total(inMonth.filter((e) => e.category === c)) }))
    .filter((b) => b.amount > 0).sort((a, b) => b.amount - a.amount);

  return (
    <>
      <PageHeader title={t.expenses.title} sub={t.expenses.sub}>
        {canEdit && <button type="button" className="btn-primary" onClick={() => setDialog({ kind: "form" })}><Plus size={18} aria-hidden />{t.expenses.add}</button>}
      </PageHeader>

      <div className="mb-5 flex flex-wrap gap-3">
        <select aria-label={t.common.month} value={month} onChange={(e) => setMonth(e.target.value)} className="input w-auto">
          <option value="">{t.expenses.allMonths}</option>
          {months.map((m) => <option key={m} value={m}>{formatPeriod(m, t)}</option>)}
        </select>
        <select aria-label={t.common.category} value={category} onChange={(e) => setCategory(e.target.value)} className="input w-auto">
          <option value="">{t.expenses.allCategories}</option>
          {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t.expenseCategory[c]}</option>)}
        </select>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="card order-2 lg:order-1">
          <p className="flex justify-between border-b border-line px-5 py-3.5 text-sm"><span className="text-muted">{t.expenses.total}</span><span className="font-bold tabular-nums">{formatMoney(total(shown))}</span></p>
          {shown.length === 0 && <p className="p-10 text-center text-sm text-muted">{t.expenses.empty}</p>}
          <ul className="divide-y divide-line">{shown.map((e) => (
            <li key={e.id} className="px-5 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold">{e.title}</h2>
                  <p className="mt-0.5 text-xs text-muted">{t.expenseCategory[e.category]}, {formatDate(e.date, t)}</p>
                  {e.description && <p className="mt-2 max-w-prose break-words text-sm text-muted">{e.description}</p>}
                </div>
                <p className="shrink-0 font-bold tabular-nums">{formatMoney(e.amount)}</p>
              </div>
              {(e.receiptUrl || canEdit) && (
                <div className="-mx-2 mt-1 flex flex-wrap gap-1 text-xs font-semibold">
                  {e.receiptUrl && <button type="button" onClick={() => setDialog({ kind: "receipt", expense: e })} className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-brand-700 hover:bg-brand-50"><ReceiptText size={15} aria-hidden />{t.expenses.viewReceipt}</button>}
                  {canEdit && <>
                    <button type="button" aria-label={`${t.common.edit}: ${e.title}`} onClick={() => setDialog({ kind: "form", expense: e })} className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-muted hover:bg-canvas"><Pencil size={14} aria-hidden />{t.common.edit}</button>
                    <button type="button" aria-label={`${t.common.delete}: ${e.title}`} onClick={() => setDialog({ kind: "delete", expense: e })} className="flex min-h-9 items-center gap-1.5 rounded-md px-2 text-muted hover:bg-overdue-bg hover:text-overdue"><Trash2 size={14} aria-hidden />{t.common.delete}</button>
                  </>}
                </div>
              )}
            </li>
          ))}</ul>
        </section>

        {breakdown.length > 0 && (
          <section className="card order-1 p-5 lg:sticky lg:top-24 lg:order-2">
            <h2 className="mb-4 font-bold">{t.expenses.byCategory}</h2>
            <dl className="grid gap-3.5">{breakdown.map((b) => (
              <div key={b.category}>
                <div className="mb-1.5 flex justify-between gap-3 text-sm"><dt>{t.expenseCategory[b.category]}</dt><dd className="font-semibold tabular-nums">{formatMoney(b.amount)}</dd></div>
                <div className="h-2 rounded-r bg-brand-500" style={{ width: `${Math.max(1, (b.amount / breakdown[0].amount) * 100)}%` }} aria-hidden />
              </div>
            ))}</dl>
          </section>
        )}
      </div>

      {dialog?.kind === "form" && <ExpenseForm expense={dialog.expense} today={today} onClose={close} />}
      {dialog?.kind === "delete" && <DeleteDialog expense={dialog.expense!} onClose={close} />}
      {dialog?.kind === "receipt" && (
        <Modal title={dialog.expense!.title} onClose={close}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dialog.expense!.receiptUrl} alt={`${t.expenses.receipt}: ${dialog.expense!.title}`} className="mx-auto max-h-[70dvh] rounded-lg" />
        </Modal>
      )}
    </>
  );
}

function ExpenseForm({ expense, today, onClose }: { expense?: ExpenseView; today: string; onClose: () => void }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(saveExpense, () => { onClose(); toast(t.expenses.saved); });
  return (
    <Modal title={expense ? t.expenses.editTitle : t.expenses.add} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid gap-4">
        {expense && <input type="hidden" name="id" value={expense.id} />}
        <Field label={t.expenses.name}><input className="input" name="title" defaultValue={expense?.title} required minLength={2} maxLength={120} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.expenses.amount}><input className="input" name="amount" inputMode="decimal" pattern="\d{1,7}([.,]\d{1,2})?" placeholder="0.00" defaultValue={expense ? (expense.amount / 100).toFixed(2) : undefined} required /></Field>
          <Field label={t.expenses.date}><input className="input" type="date" name="date" max={today} defaultValue={expense?.date ?? today} required /></Field>
        </div>
        <Field label={t.common.category}>
          <select className="input" name="category" defaultValue={expense?.category ?? "cleaning"}>{EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{t.expenseCategory[c]}</option>)}</select>
        </Field>
        <Field label={`${t.expenses.description} (${t.common.optional})`}><textarea className="input" name="description" rows={3} maxLength={1000} defaultValue={expense?.description} /></Field>
        <PhotoInput name="receipt" label={t.expenses.receipt} />
        {expense?.receiptUrl && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="removeReceipt" className="size-4 accent-brand-700" />{t.expenses.removeReceipt}</label>}
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
          <button className="btn-primary" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteDialog({ expense, onClose }: { expense: ExpenseView; onClose: () => void }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(deleteExpense, () => { onClose(); toast(t.expenses.deleted); });
  return (
    <Modal title={t.expenses.deleteTitle} onClose={onClose}>
      <p className="mb-5 text-sm">{t.expenses.deleteText(expense.title, formatMoney(expense.amount))}</p>
      <FormError message={error} />
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
        <button type="button" className="btn-danger" disabled={pending} onClick={() => submit(expense.id)}>{t.common.delete}</button>
      </div>
    </Modal>
  );
}
