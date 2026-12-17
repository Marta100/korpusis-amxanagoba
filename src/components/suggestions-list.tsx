"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import { createSuggestion, setSuggestionVote, updateSuggestion } from "@/actions/suggestions";
import type { SuggestionView } from "@/lib/data";
import { formatDate } from "@/lib/i18n";
import { PRIORITIES, SUGGESTION_CATEGORIES, SUGGESTION_STATUSES, type Priority, type SuggestionStatus } from "@/lib/types";
import { VoteButton } from "./issue-actions";
import { Modal } from "./modal";
import { useI18n, useSubmit } from "./providers";
import { authorLabel, Field, FormError, PageHeader, PriorityLabel, SuggestionChip } from "./ui";

export function SuggestionsList({ suggestions, isChair }: { suggestions: SuggestionView[]; isChair: boolean }) {
  const { t } = useI18n();
  const [adding, setAdding] = useState(false);
  return (
    <>
      <PageHeader title={t.suggestions.title} sub={t.suggestions.sub}>
        <button type="button" className="btn-primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden />{t.suggestions.add}</button>
      </PageHeader>
      {suggestions.length === 0 && <p className="card p-10 text-center text-sm text-muted">{t.suggestions.empty}</p>}
      <ol className="grid gap-3">
        {suggestions.map((s) => <SuggestionCard key={s.id} suggestion={s} isChair={isChair} />)}
      </ol>
      {adding && <SuggestionForm onClose={() => setAdding(false)} />}
    </>
  );
}

function SuggestionCard({ suggestion: s, isChair }: { suggestion: SuggestionView; isChair: boolean }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(updateSuggestion, () => toast(t.suggestions.saved));
  return (
    <li className="card grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:gap-8">
      <div className="min-w-0">
        <div className="mb-2.5 flex flex-wrap items-center gap-3">
          <SuggestionChip status={s.status} t={t} />
          <span className="text-xs text-muted">{t.suggestionCategory[s.category]}</span>
          {s.priority && <PriorityLabel priority={s.priority} t={t} />}
        </div>
        <h2 className="break-words font-bold leading-snug">{s.title}</h2>
        <p className="mt-1.5 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed">{s.description}</p>
        <p className="mt-3 text-xs text-muted">{t.suggestions.by}: {authorLabel(s.author, t)}, {formatDate(s.createdAt, t)}</p>
      </div>
      <div className="grid content-start gap-3 md:w-72">
        <VoteButton id={s.id} votes={s.votes} hasVoted={s.hasVoted} action={setSuggestionVote} label={t.suggestions.support} />
        {isChair && (
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.issues.priority}>
              <select className="input" value={s.priority ?? ""} disabled={pending} onChange={(e) => submit(s.id, { priority: (e.target.value || null) as Priority | null })}>
                <option value="">{t.suggestions.noPriority}</option>
                {PRIORITIES.map((p) => <option key={p} value={p}>{t.priority[p]}</option>)}
              </select>
            </Field>
            <Field label={t.apartments.status}>
              <select className="input" value={s.status} disabled={pending} onChange={(e) => submit(s.id, { status: e.target.value as SuggestionStatus })}>
                {SUGGESTION_STATUSES.map((x) => <option key={x} value={x}>{t.suggestionStatus[x]}</option>)}
              </select>
            </Field>
          </div>
        )}
        <FormError message={error} />
      </div>
    </li>
  );
}

function SuggestionForm({ onClose }: { onClose: () => void }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(createSuggestion, () => { onClose(); toast(t.suggestions.created); });
  return (
    <Modal title={t.suggestions.add} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="grid gap-4">
        <Field label={t.issues.name}><input className="input" name="title" placeholder={t.suggestions.namePh} required minLength={3} maxLength={120} /></Field>
        <Field label={t.issues.description}><textarea className="input" name="description" rows={4} required minLength={3} maxLength={2000} /></Field>
        <Field label={t.common.category}><select className="input" name="category">{SUGGESTION_CATEGORIES.map((c) => <option key={c} value={c}>{t.suggestionCategory[c]}</option>)}</select></Field>
        <FormError message={error} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
          <button className="btn-primary" disabled={pending}>{pending ? t.common.saving : t.issues.submit}</button>
        </div>
      </form>
    </Modal>
  );
}
