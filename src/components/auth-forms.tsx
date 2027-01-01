"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { registerBuilding, signIn, signUp } from "@/actions/auth";
import { useI18n, useSubmit } from "./providers";
import { Field, FormError, ServicePrices } from "./ui";

export const numberInput = { className: "input", type: "number", inputMode: "numeric", min: 1, required: true } as const;
export const moneyInput = { className: "input", inputMode: "decimal", pattern: "\\d{1,7}([.,]\\d{1,2})?", required: true } as const;

// Full page load so no cached page from a previous user is reused.
const enter = () => window.location.assign("/dashboard");

/** Not a `Field`: inside its label, the button's name would be read as part of the input's name. */
function PasswordField({ hint, ...input }: { hint?: string } & React.ComponentProps<"input">) {
  const { t } = useI18n();
  const id = useId();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{t.auth.password}</label>
      <div className="relative">
        <input {...input} id={id} name="password" type={shown ? "text" : "password"} className="input pr-12" required
          autoCapitalize="none" spellCheck={false} aria-describedby={hint && `${id}-hint`} />
        <button type="button" aria-label={shown ? t.auth.hidePassword : t.auth.showPassword} onClick={() => setShown(!shown)}
          className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted hover:text-ink">
          <Icon size={18} aria-hidden />
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function SignInForm({ googleError, children }: { googleError?: string; children?: React.ReactNode }) {
  const { t } = useI18n();
  const { submit, pending, error } = useSubmit(signIn, enter);
  return (
    <>
      <h1 className="text-2xl font-bold">{t.auth.signInTitle}</h1>
      {/* "post" keeps the password out of the address if the form is sent before the page has finished loading. */}
      <form method="post" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-6 grid gap-4">
        <Field label={t.auth.email}><input className="input" type="email" name="email" autoComplete="email" required /></Field>
        <PasswordField autoComplete="current-password" />
        <FormError message={error ?? googleError} />
        <button className="btn-primary" disabled={pending}>{t.auth.signIn}</button>
      </form>
      {children}
      <p className="mt-6 text-sm text-muted">{t.auth.noAccount} <Link href="/signup" className="font-semibold text-brand-700 underline underline-offset-4">{t.auth.signUp}</Link></p>
    </>
  );
}

/** With `google`, the email is already proven, so the form asks only for the building and apartment. */
export function SignUpForm({ google, registerFirst = false, children }: { google?: { name: string; email: string }; registerFirst?: boolean; children?: React.ReactNode }) {
  const { t } = useI18n();
  const [registering, setRegistering] = useState(registerFirst);
  const [done, setDone] = useState(false);
  const join = useSubmit(signUp, () => setDone(true));
  const register = useSubmit(registerBuilding, enter);
  const { submit, pending, error } = registering ? register : join;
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
      {google && (
        <p className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
          {t.auth.googleAs} <strong className="break-all">{google.email}</strong>. {t.auth.googleNext} <a href="/signup" className="underline underline-offset-4">{t.auth.usePassword}</a>
        </p>
      )}
      <div role="group" aria-label={t.auth.signUpTitle} className="mt-6 grid grid-cols-2 gap-2">
        {[false, true].map((value) => (
          <button key={String(value)} type="button" aria-pressed={registering === value} onClick={() => setRegistering(value)}
            className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-medium ${registering === value ? "border-brand-700 bg-brand-50 text-brand-800" : "border-line bg-surface text-muted hover:text-ink"}`}>
            {value ? t.auth.registerBuilding : t.auth.joinBuilding}
          </button>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">{registering ? t.auth.registerHint : t.auth.joinHint}</p>
      {registering && (
        <div className="mt-4 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-800">
          <p className="mb-1 font-semibold">{t.service.title}</p>
          <ServicePrices t={t} />
          <p className="mt-2 text-xs">{t.service.how}</p>
        </div>
      )}
      <form method="post" onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-6 grid gap-4">
        {registering ? (
          <>
            <Field label={t.auth.buildingName}><input className="input" name="buildingName" required minLength={2} maxLength={80} /></Field>
            <Field label={t.auth.address}><input className="input" name="address" required minLength={2} maxLength={160} /></Field>
            <div className="grid grid-cols-2 items-end gap-3">
              <Field label={t.auth.floors}><input {...numberInput} name="floors" max={60} /></Field>
              <Field label={t.auth.apartmentsPerFloor}><input {...numberInput} name="apartmentsPerFloor" max={500} /></Field>
              <Field label={t.auth.apartmentCount}><input {...numberInput} name="apartmentCount" max={500} /></Field>
              <Field label={t.auth.myApartmentNumber}><input {...numberInput} name="apartmentNumber" /></Field>
              <Field label={t.auth.monthlyFee}><input {...moneyInput} name="monthlyFee" /></Field>
              <Field label={t.auth.dueDay}><input {...numberInput} name="dueDay" max={28} defaultValue={15} /></Field>
            </div>
            <Field label={t.auth.openingBalance}><input {...moneyInput} name="openingBalance" defaultValue="0" /></Field>
            <Field label={`${t.auth.bankRecipient} (${t.common.optional})`}><input className="input" name="bankRecipient" maxLength={120} /></Field>
            <Field label={`${t.auth.iban} (${t.common.optional})`} hint={t.auth.bankHint}><input className="input" name="iban" autoCapitalize="characters" autoComplete="off" maxLength={42} /></Field>
          </>
        ) : (
          <div className="grid grid-cols-[3fr_2fr] items-start gap-3">
            <Field label={t.auth.inviteCode} hint={t.auth.inviteHint}><input className="input" name="inviteCode" autoCapitalize="characters" autoComplete="off" required maxLength={40} /></Field>
            <Field label={t.auth.apartmentNumber}><input {...numberInput} name="apartmentNumber" /></Field>
          </div>
        )}
        <Field label={t.auth.name}><input className="input" name="name" autoComplete="name" defaultValue={google?.name} required minLength={2} maxLength={80} /></Field>
        {google ? <input type="hidden" name="google" value="1" /> : (
          <>
            <Field label={t.auth.email}><input className="input" type="email" name="email" autoComplete="email" required /></Field>
            <PasswordField autoComplete="new-password" minLength={8} hint={t.auth.passwordHint} />
          </>
        )}
        <FormError message={error} />
        <button className="btn-primary" disabled={pending}>{registering ? t.auth.registerBuilding : t.auth.signUp}</button>
      </form>
      {children}
      <p className="mt-6 text-sm text-muted">{t.auth.haveAccount} <Link href="/login" className="font-semibold text-brand-700 underline underline-offset-4">{t.auth.signIn}</Link></p>
    </>
  );
}
