import { ArrowLeft, MapPin } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CommentForm, StatusPicker, VoteButton } from "@/components/issue-actions";
import { IssueChip, PriorityLabel } from "@/components/ui";
import { requireUser } from "@/lib/auth/session";
import { getIssue, type AuthorView } from "@/lib/data";
import { formatDate, type Dict } from "@/lib/i18n";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).t.issues.title };
}

/** Residents see "Apartment 14"; the chairperson also sees the name (see lib/data.ts). */
function authorLabel(a: AuthorView, t: Dict) {
  if (a.isMe) return t.common.you;
  const base = a.role === "chairperson" ? t.roles.chairperson : t.common.apartment(a.apartmentNumber);
  return a.name ? `${a.name}, ${base}` : base;
}

export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { locale, t } = await getI18n();
  const issue = await getIssue(user, (await params).id, locale);
  if (!issue) notFound();
  const back = <Link href="/issues" className="mb-4 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={16} aria-hidden />{t.issues.back}</Link>;

  return (
    <>
      {back}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-5">
          <article className="card overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {issue.photoUrl && <img src={issue.photoUrl} alt={`${t.issues.photo}: ${issue.title}`} className="max-h-[26rem] w-full bg-canvas object-contain" />}
            <div className="p-5 sm:p-6">
              <div className="mb-3 flex flex-wrap items-center gap-3"><IssueChip status={issue.status} t={t} /><span className="text-xs text-muted">{t.issueCategory[issue.category]}</span><PriorityLabel priority={issue.priority} t={t} /></div>
              <h1 className="break-words text-xl font-bold text-balance">{issue.title}</h1>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-muted"><MapPin size={15} className="shrink-0" aria-hidden />{issue.floor !== null && `${t.common.floor(issue.floor)}, `}{issue.location}</p>
              <p className="my-5 max-w-prose whitespace-pre-wrap break-words text-sm leading-relaxed">{issue.description}</p>
              <p className="mb-5 text-xs text-muted">{t.issues.reportedBy}: {authorLabel(issue.reporter, t)}, {formatDate(issue.createdAt, t)}</p>
              <VoteButton id={issue.id} votes={issue.votes} hasVoted={issue.hasVoted} />
            </div>
          </article>
          <section className="card p-5 sm:p-6">
            <h2 className="mb-2 font-bold">{t.issues.comments} ({issue.comments.length})</h2>
            {issue.comments.length === 0 && <p className="text-sm text-muted">{t.issues.noComments}</p>}
            <ul className="divide-y divide-line">{issue.comments.map((c) => (
              <li key={c.id} className="py-3.5 text-sm">
                <p className="mb-1 flex flex-wrap items-baseline gap-x-2"><span className="font-semibold">{authorLabel(c.author, t)}</span><span className="text-xs text-muted">{formatDate(c.at, t)}</span></p>
                <p className="whitespace-pre-wrap break-words leading-relaxed">{c.text}</p>
              </li>
            ))}</ul>
            <CommentForm issueId={issue.id} />
          </section>
        </div>
        <div className="grid gap-5">
          {user.role === "chairperson" && <StatusPicker id={issue.id} status={issue.status} />}
          <section className="card p-5">
            <h2 className="mb-4 font-bold">{t.issues.history}</h2>
            <ol className="grid gap-4 border-l-2 border-line pl-4">{[...issue.history].reverse().map((h) => (
              <li key={h.at} className="relative before:absolute before:-left-[1.36rem] before:top-2 before:size-2.5 before:rounded-full before:bg-brand-500 before:ring-2 before:ring-surface">
                <IssueChip status={h.status} t={t} />
                <p className="mt-1 text-xs text-muted">{formatDate(h.at, t)}, {authorLabel(h.by, t)}</p>
              </li>
            ))}</ol>
          </section>
        </div>
      </div>
    </>
  );
}
