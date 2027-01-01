"use client";
import { Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { deleteRecord, saveRecord } from "@/actions/admin";
import { COLUMNS, FIELDS, optionLabel, type AdminCollection, type AdminField } from "@/lib/admin";
import type { AdminRow, BuildingOption } from "@/lib/admin-data";
import { moneyInput, numberInput } from "./auth-forms";
import { DeleteDialog, Modal } from "./modal";
import { PhotoInput } from "./photo-input";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError } from "./ui";

type Dialog = { kind: "form" | "view" | "delete"; row?: AdminRow } | null;

/** The filters, and the count with page links as children, are drawn by the server. */
export function AdminTable({ collection, rows, buildings, building, today, filters, children }: {
  filters: React.ReactNode; collection: AdminCollection; rows: AdminRow[]; buildings: BuildingOption[]; building?: string; today: string; children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const columns = COLUMNS[collection];
  const actions = [["view", t.admin.view, Eye], ["form", t.common.edit, Pencil], ["delete", t.common.delete, Trash2]] as const;
  const row = dialog?.row;
  return (
    <>
      {filters}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 text-sm text-muted">
          {children}
          <button type="button" className="btn-primary" onClick={() => setDialog({ kind: "form" })}><Plus size={18} aria-hidden />{t.admin.add}</button>
        </div>
        {rows.length === 0 ? <p className="p-10 text-center text-sm text-muted">{t.admin.empty}</p> : (
          // "relative" keeps the hidden heading inside this box; without it the page grows as wide as the table on phones.
          <div className="relative overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-canvas text-xs text-muted">
                <tr>{columns.map((c) => <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{t.admin.fields[c]}</th>)}<th scope="col" className="px-4 py-3"><span className="sr-only">{t.admin.actions}</span></th></tr>
              </thead>
              <tbody className="divide-y divide-line">{rows.map((r) => (
                <tr key={r.id} className="hover:bg-canvas">
                  {columns.map((c) => (
                    <td key={c} className="max-w-72 px-4 py-2">
                      {c === "image"
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={r.image} alt={r.label} loading="lazy" className="size-12 rounded-md object-cover" />
                        : <span className="line-clamp-2 break-words tabular-nums">{r.text[c] || "—"}</span>}
                    </td>
                  ))}
                  <td className="px-2 py-1"><div className="flex justify-end">{actions.filter(([kind]) => kind === "view" || !r.locked).map(([kind, label, Icon]) => (
                    <button key={kind} type="button" title={label} aria-label={`${label}: ${r.label}`} onClick={() => setDialog({ kind, row: r })}
                      className={`grid size-10 place-items-center rounded-md text-muted ${kind === "delete" ? "hover:bg-overdue-bg hover:text-overdue" : "hover:bg-brand-50 hover:text-brand-800"}`}><Icon size={17} aria-hidden /></button>
                  ))}</div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      {dialog?.kind === "form" && <RecordForm collection={collection} row={row} buildings={buildings} building={building} today={today} onClose={close} />}
      {dialog?.kind === "view" && row && (
        <Modal title={row.label} onClose={close} wide>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {row.image && <img src={row.image} alt={t.admin.fields.image} className="mb-5 max-h-80 w-full rounded-lg bg-canvas object-contain" />}
          <dl className="divide-y divide-line text-sm">{Object.entries(row.text).map(([name, value]) => (
            <div key={name} className="grid gap-1 py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
              <dt className="text-muted">{t.admin.fields[name as AdminField["name"]]}</dt>
              <dd className="whitespace-pre-wrap break-words font-medium">{value || t.admin.noValue}</dd>
            </div>
          ))}</dl>
        </Modal>
      )}
      {dialog?.kind === "delete" && row && (
        <DeleteDialog id={row.id} title={t.admin.deleteTitle} text={collection === "buildings" ? t.admin.deleteBuilding(row.label) : t.admin.deleteText(row.label)}
          done={t.admin.deleted} action={(id) => deleteRecord(collection, id)} onClose={close} />
      )}
    </>
  );
}

function RecordForm({ collection, row, buildings, building, today, onClose }: {
  collection: AdminCollection; row?: AdminRow; buildings: BuildingOption[]; building?: string; today: string; onClose: () => void;
}) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit((form: FormData) => saveRecord(collection, form), () => { onClose(); toast(t.admin.saved); });
  return (
    <Modal title={`${row ? t.common.edit : t.admin.add}: ${t.admin.collections[collection]}`} onClose={onClose} wide>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid items-start gap-4 sm:grid-cols-2">
        {row && <input type="hidden" name="id" value={row.id} />}
        {FIELDS[collection].filter((f) => !row || !f.createOnly).map((f) => {
          if (f.type === "image") {
            return (
              <div key={f.name} className="sm:col-span-2">
                <PhotoInput name={f.name} label={t.admin.fields[f.name]} required={!f.optional} />
                {f.optional && row?.image && <label className="mt-2 flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="removeImage" className="size-4 accent-brand-700" />{t.admin.removeImage}</label>}
              </div>
            );
          }
          const needed = f.type === "password" ? !row : !f.optional;
          const auto = (collection === "servicePayments" && f.name === "amount") || f.name === "inviteCode" || f.name === "billingStart";
          return (
            <div key={f.name} className={f.type === "long" ? "sm:col-span-2" : ""}>
              <Field label={needed ? t.admin.fields[f.name] : `${t.admin.fields[f.name]} (${t.common.optional})`} hint={f.type === "password" ? t.admin.passwordHint : auto && !row ? t.admin.autoHint : undefined}>
                <Input field={f} required={needed} value={row ? row.form[f.name] : f.type === "building" ? building : f.type === "date" ? today : undefined} buildings={buildings} today={today} />
              </Field>
            </div>
          );
        })}
        <div className="grid gap-3 sm:col-span-2">
          <FormError message={error} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
            <button className="btn-primary" disabled={pending}>{pending ? t.common.saving : t.common.save}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Input({ field: f, value, required, buildings, today }: { field: AdminField; value?: string; required: boolean; buildings: BuildingOption[]; today: string }) {
  const { t } = useI18n();
  const common = { name: f.name, defaultValue: value, required };
  if (f.type === "building" || f.type === "select") {
    const options = f.type === "building" ? buildings.map((b) => [b.id, b.label]) : f.options!.map((o) => [o, optionLabel(t, f.labels!, o)]);
    return (
      <select {...common} className="input">
        {(f.type === "building" || !required) && <option value="">{t.admin.noValue}</option>}
        {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
      </select>
    );
  }
  if (f.type === "long") return <textarea {...common} className="input" rows={3} maxLength={f.max} />;
  if (f.type === "money") return <input {...moneyInput} {...common} />;
  if (f.type === "number") return <input {...numberInput} {...common} min={f.min ?? 1} max={f.max} />;
  if (f.type === "password") return <input {...common} type="password" minLength={8} autoComplete="new-password" className="input" />;
  return <input {...common} type={f.type} maxLength={f.max} max={f.type === "date" ? today : undefined} autoComplete="off" className="input" />;
}
