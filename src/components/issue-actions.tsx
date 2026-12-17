"use client";
import { ThumbsUp } from "lucide-react";
import { useRef, useState } from "react";
import { addComment, setIssueStatus, setVote, undoIssueStatus } from "@/actions/issues";
import { ISSUE_STATUSES, type IssueStatus } from "@/lib/types";
import { Modal } from "./modal";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError } from "./ui";

export function VoteButton({ id, votes, hasVoted, action = setVote, label }: {
  id: string; votes: number; hasVoted: boolean; action?: typeof setVote; label?: string;
}) {
  const { t } = useI18n();
  const { submit, pending, error } = useSubmit(action);
  return (
    <>
      <button type="button" aria-pressed={hasVoted} disabled={pending} onClick={() => submit(id, !hasVoted)} className={hasVoted ? "btn border border-brand-700 bg-brand-50 text-brand-800" : "btn-secondary"}>
        <ThumbsUp size={17} fill={hasVoted ? "currentColor" : "none"} aria-hidden />{label ?? t.issues.affects}<span className="tabular-nums">{votes}</span>
      </button>
      <FormError message={error} />
    </>
  );
}

/** For the board card and the issue page: resolving asks for an optional note, and every change can be undone. */
export function useIssueStatus(id: string, title: string) {
  const { t, toast } = useI18n();
  const [resolving, setResolving] = useState(false);
  const latest = useRef<IssueStatus>("new");
  const { submit, pending, error } = useSubmit(setIssueStatus, () => {
    const status = latest.current;
    setResolving(false);
    toast(t.issues.statusSaved, () => undoIssueStatus(id, status));
  });
  const save = (status: IssueStatus, note?: string) => {
    latest.current = status;
    submit(id, status, note);
  };
  return {
    pending, error: resolving ? null : error,
    change: (status: IssueStatus) => (status === "resolved" ? setResolving(true) : save(status)),
    dialog: resolving && <StatusNoteDialog title={t.issues.resolve} item={title} pending={pending} error={error} onSave={(note) => save("resolved", note)} onClose={() => setResolving(false)} />,
  };
}

export function StatusNoteDialog({ title, item, pending, error, onSave, onClose }: {
  title: string; item: string; pending: boolean; error: React.ReactNode; onSave: (note: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(String(new FormData(e.currentTarget).get("note"))); }} className="grid gap-4">
        <p className="break-words text-sm">{item}</p>
        <Field label={`${t.common.note} (${t.common.optional})`} hint={t.common.noteHint}><textarea className="input" name="note" rows={3} maxLength={500} /></Field>
        <FormError message={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
          <button className="btn-primary" disabled={pending}>{pending ? t.common.saving : title}</button>
        </div>
      </form>
    </Modal>
  );
}

export function StatusPicker({ id, title, status }: { id: string; title: string; status: IssueStatus }) {
  const { t } = useI18n();
  const { change, pending, error, dialog } = useIssueStatus(id, title);
  return (
    <section className="card p-5">
      <h2 className="mb-3 font-bold">{t.issues.setStatus}</h2>
      <div role="group" aria-label={t.issues.setStatus} className="grid gap-2">
        {ISSUE_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={s === status} disabled={pending || s === status} onClick={() => change(s)}
            className={s === status ? "btn border border-brand-700 bg-brand-50 text-brand-800 disabled:opacity-100" : "btn-secondary"}>{t.issueStatus[s]}</button>
        ))}
      </div>
      <FormError message={error} />
      {dialog}
    </section>
  );
}

export function CommentForm({ issueId }: { issueId: string }) {
  const { t } = useI18n();
  const ref = useRef<HTMLFormElement>(null);
  const { submit, pending, error } = useSubmit(addComment, () => ref.current?.reset());
  return (
    <form ref={ref} onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-4 grid gap-2">
      <input type="hidden" name="issueId" value={issueId} />
      <textarea className="input" name="text" rows={2} aria-label={t.issues.addComment} placeholder={t.issues.addComment} required maxLength={1000} />
      <FormError message={error} />
      <button className="btn-primary justify-self-end" disabled={pending}>{t.issues.send}</button>
    </form>
  );
}
