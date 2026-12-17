"use client";
import { MapPin, MessageSquare, Plus, ThumbsUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { createIssue } from "@/actions/issues";
import type { IssueView } from "@/lib/data";
import { formatDate } from "@/lib/i18n";
import { ISSUE_CATEGORIES, ISSUE_STATUSES, PRIORITIES, type IssueStatus } from "@/lib/types";
import { useIssueStatus } from "./issue-actions";
import { Modal } from "./modal";
import { PhotoInput } from "./photo-input";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError, IssueChip, PageHeader, PriorityLabel } from "./ui";

export function IssuesBoard({ issues, isChair, floors }: { issues: IssueView[]; isChair: boolean; floors: number }) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState("");
  const [tab, setTab] = useState<IssueStatus>("new");
  const shown = issues.filter((i) => !category || i.category === category);
  const count = (s: IssueStatus) => shown.filter((i) => i.status === s).length;
  return (
    <>
      <PageHeader title={t.issues.title} sub={t.issues.sub}>
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{t.issues.add}</button>
      </PageHeader>
      <select aria-label={t.common.category} value={category} onChange={(e) => setCategory(e.target.value)} className="input mb-5 w-auto">
        <option value="">{t.expenses.allCategories}</option>
        {ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{t.issueCategory[c]}</option>)}
      </select>

      {/* Phones show one column at a time. */}
      <div role="group" aria-label={t.apartments.status} className="mb-4 grid grid-cols-3 gap-1 rounded-lg border border-line bg-surface p-1 md:hidden">
        {ISSUE_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={tab === s} onClick={() => setTab(s)} className={`min-h-10 rounded-md px-1 text-xs font-semibold ${tab === s ? "bg-brand-50 text-brand-800" : "text-muted"}`}>{t.issueStatus[s]} {count(s)}</button>
        ))}
      </div>

      <div className="grid items-start gap-5 md:grid-cols-3">
        {ISSUE_STATUSES.map((status) => (
          <section key={status} className={tab === status ? "" : "hidden md:block"}>
            <h2 className="mb-3 hidden items-center gap-2 md:flex"><IssueChip status={status} t={t} /><span className="text-sm font-semibold tabular-nums text-muted">{count(status)}</span></h2>
            <ul className="grid gap-3">
              {count(status) === 0 && <li className="rounded-xl border border-dashed border-[#b9c8c5] p-8 text-center text-sm text-muted">{t.issues.emptyColumn}</li>}
              {shown.filter((i) => i.status === status).map((i) => <IssueCard key={i.id} issue={i} isChair={isChair} />)}
            </ul>
          </section>
        ))}
      </div>
      {adding && <IssueForm floors={floors} onClose={() => setAdding(false)} onCreated={() => { setCategory(""); setTab("new"); }} />}
    </>
  );
}

function IssueCard({ issue: i, isChair }: { issue: IssueView; isChair: boolean }) {
  const { t } = useI18n();
  const { change, pending, error, dialog } = useIssueStatus(i.id, i.title);
  return (
    <li className={`card overflow-hidden ${pending ? "opacity-60" : ""}`}>
      <Link href={`/issues/${i.id}`} className="group block -outline-offset-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {i.photoUrl && <img src={i.photoUrl} alt="" loading="lazy" className="h-36 w-full object-cover" />}
        <div className="p-4">
          <h3 className="break-words text-sm font-semibold leading-snug group-hover:text-brand-700">{i.title}</h3>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><MapPin size={13} className="shrink-0" aria-hidden /><span className="min-w-0 break-words">{i.floor !== null && `${t.common.floor(i.floor)}, `}{i.location}</span></p>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            <span>{t.issueCategory[i.category]}</span>
            <PriorityLabel priority={i.priority} t={t} />
            <span className="ml-auto flex items-center gap-1" aria-label={`${t.issues.affects}: ${i.votes}`}><ThumbsUp size={13} aria-hidden />{i.votes}</span>
            <span className="flex items-center gap-1" aria-label={`${t.issues.comments}: ${i.commentCount}`}><MessageSquare size={13} aria-hidden />{i.commentCount}</span>
          </div>
          <p className="mt-2 text-xs text-muted">{formatDate(i.createdAt, t)}</p>
        </div>
      </Link>
      {isChair && (
        <div className="border-t border-line p-2">
          <select aria-label={`${t.issues.setStatus}: ${i.title}`} value={i.status} disabled={pending} onChange={(e) => change(e.target.value as IssueStatus)} className="input border-transparent bg-canvas font-medium">
            {ISSUE_STATUSES.map((s) => <option key={s} value={s}>{t.issueStatus[s]}</option>)}
          </select>
          <FormError message={error} />
          {dialog}
        </div>
      )}
    </li>
  );
}

function IssueForm({ floors, onClose, onCreated }: { floors: number; onClose: () => void; onCreated: () => void }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(createIssue, () => { onClose(); onCreated(); toast(t.issues.created); });
  return (
    <Modal title={t.issues.add} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid gap-4">
        <Field label={t.issues.name}><input className="input" name="title" placeholder={t.issues.namePh} required minLength={3} maxLength={120} /></Field>
        <Field label={t.issues.description}><textarea className="input" name="description" rows={3} required minLength={3} maxLength={2000} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.issues.floor}>
            <select className="input" name="floor" defaultValue=""><option value="">{t.issues.noFloor}</option>{Array.from({ length: floors + 1 }, (_, f) => <option key={f} value={f}>{t.common.floor(f)}</option>)}</select>
          </Field>
          <Field label={t.issues.location}><input className="input" name="location" placeholder={t.issues.locationPh} required minLength={2} maxLength={120} /></Field>
          <Field label={t.common.category}><select className="input" name="category" defaultValue="lighting">{ISSUE_CATEGORIES.map((c) => <option key={c} value={c}>{t.issueCategory[c]}</option>)}</select></Field>
          <Field label={t.issues.priority}><select className="input" name="priority" defaultValue="medium">{PRIORITIES.map((p) => <option key={p} value={p}>{t.priority[p]}</option>)}</select></Field>
        </div>
        <PhotoInput name="photo" label={t.issues.photo} />
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
          <button className="btn-primary" disabled={pending}>{pending ? t.common.saving : t.issues.submit}</button>
        </div>
      </form>
    </Modal>
  );
}
