"use client";
import { ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { demoSignIn, signIn, signUp } from "@/actions/auth";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError } from "./ui";

// Full page load so no cached page from a previous user is reused.
const enter = () => window.location.assign("/dashboard");

export function DemoButtons({ className = "grid" }: { className?: string }) {
  const { t } = useI18n();
  const { submit, pending, error } = useSubmit(demoSignIn, enter);
  return (
    <>
      <div className={`gap-2 ${className}`}>
        <button type="button" disabled={pending} onClick={() => submit("resident")} className="btn-primary"><UserRound size={18} aria-hidden />{t.auth.demoResident}</button>
        <button type="button" disabled={pending} onClick={() => submit("chairperson")} className="btn-secondary"><ShieldCheck size={18} aria-hidden />{t.auth.demoChair}</button>
      </div>
      <div className="mt-2"><FormError message={error} /></div>
    </>
  );
}

export function SignInForm({ demo, demoOnly }: { demo: boolean; demoOnly: boolean }) {
  const { t } = useI18n();
  const { submit, pending, error } = useSubmit(signIn, enter);
  if (demoOnly) {
    return (
      <>
        <h1 className="mb-6 text-2xl font-bold">{t.auth.signInTitle}</h1>
        <DemoButtons />
        <p className="mt-2 text-sm text-muted">{t.home.demoOnlyNote}</p>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold">{t.auth.signInTitle}</h1>
      {demo && (
        <section className="mt-6">
          <h2 className="mb-2 text-sm font-medium text-muted">{t.auth.demoTitle}</h2>
          <DemoButtons />
          <p className="mt-6 flex items-center gap-3 text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">{t.auth.or}</p>
        </section>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-6 grid gap-4">
        <Field label={t.auth.email}><input className="input" type="email" name="email" autoComplete="email" required /></Field>
        <Field label={t.auth.password}><input className="input" type="password" name="password" autoComplete="current-password" required /></Field>
        <FormError message={error} />
        <button className={demo ? "btn-secondary" : "btn-primary"} disabled={pending}>{t.auth.signIn}</button>
      </form>
      <p className="mt-6 text-sm text-muted">{t.auth.noAccount} <Link href="/signup" className="font-semibold text-brand-700 underline underline-offset-4">{t.auth.signUp}</Link></p>
    </>
  );
}

export function SignUpForm({ demoCode }: { demoCode?: string }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  const { submit, pending, error } = useSubmit(signUp, () => setDone(true));
  if (done) {
    return (
      <>
        <h1 className="text-2xl font-bold">{t.auth.signUpTitle}</h1>
        <p role="status" className="mt-6 rounded-lg bg-paid-bg p-4 text-sm font-medium text-paid">{t.auth.signedUp}</p>
        <Link href="/login" className="btn-primary mt-6 w-full">{t.auth.signIn}</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold">{t.auth.signUpTitle}</h1>
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-6 grid gap-4">
        <div className="grid grid-cols-[3fr_2fr] items-start gap-3">
          <Field label={t.auth.inviteCode} hint={demoCode ? t.auth.demoCode(demoCode) : t.auth.inviteHint}><input className="input" name="inviteCode" autoCapitalize="characters" autoComplete="off" required maxLength={40} /></Field>
          <Field label={t.auth.apartmentNumber}><input className="input" type="number" inputMode="numeric" name="apartmentNumber" min={1} required /></Field>
        </div>
        <Field label={t.auth.name}><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={80} /></Field>
        <Field label={t.auth.email}><input className="input" type="email" name="email" autoComplete="email" required /></Field>
        <Field label={t.auth.password} hint={t.auth.passwordHint}><input className="input" type="password" name="password" autoComplete="new-password" required minLength={8} /></Field>
        <FormError message={error} />
        <button className="btn-primary" disabled={pending}>{t.auth.signUp}</button>
      </form>
      <p className="mt-6 text-sm text-muted">{t.auth.haveAccount} <Link href="/login" className="font-semibold text-brand-700 underline underline-offset-4">{t.auth.signIn}</Link></p>
    </>
  );
}
