"use client";
import { ThumbsUp } from "lucide-react";
import { useRef } from "react";
import { addComment, setIssueStatus, setVote } from "@/actions/issues";
import { ISSUE_STATUSES, type IssueStatus } from "@/lib/types";
import { useI18n, useSubmit } from "./providers";
import { FormError } from "./ui";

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

export function StatusPicker({ id, status }: { id: string; status: IssueStatus }) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(setIssueStatus, () => toast(t.issues.statusSaved));
  return (
    <section className="card p-5">
      <h2 className="mb-3 font-bold">{t.issues.setStatus}</h2>
      <div role="group" aria-label={t.issues.setStatus} className="grid gap-2">
        {ISSUE_STATUSES.map((s) => (
          <button key={s} type="button" aria-pressed={s === status} disabled={pending || s === status} onClick={() => submit(id, s)}
            className={s === status ? "btn border border-brand-700 bg-brand-50 text-brand-800 disabled:opacity-100" : "btn-secondary"}>{t.issueStatus[s]}</button>
        ))}
      </div>
      <FormError message={error} />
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
