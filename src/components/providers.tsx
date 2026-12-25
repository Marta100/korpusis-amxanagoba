"use client";
import { CircleAlert, CircleCheck } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { getDict, type Dict } from "@/lib/i18n";
import type { ActionResult, Locale } from "@/lib/types";

type Undo = () => Promise<ActionResult>;
type Toast = (message: string, undo?: Undo) => void;

const Context = createContext<{ locale: Locale; t: Dict; toast: Toast } | null>(null);

export function Providers({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const [message, setMessage] = useState<{ text: string; undo?: Undo; failed?: boolean } | null>(null);
  const toast = useCallback<Toast>((text, undo) => setMessage({ text, undo }), []);
  const [undoing, start] = useTransition();
  const t = getDict(locale);
  const toastRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = toastRef.current;
    if (!message || !element) return;
    // Popovers share the browser's top layer with modal dialogs; the one shown last is in front.
    element.showPopover();
    const timer = setTimeout(() => setMessage(null), message.undo ? 10_000 : 3500);
    return () => {
      clearTimeout(timer);
      element.hidePopover();
    };
  }, [message]);
  // Runs here because the changed card may already have moved to another column and unmounted.
  const runUndo = (undo: Undo) =>
    start(async () => {
      let error = "generic";
      try {
        const result = await undo();
        if (result.ok) return setMessage({ text: t.common.undone });
        error = result.error;
      } catch (e) {
        unstable_rethrow(e);
      }
      setMessage({ text: t.errors[error as keyof Dict["errors"]] ?? t.errors.generic, failed: true });
    });
  return (
    <Context value={{ locale, t, toast }}>
      {children}
      <div ref={toastRef} popover="manual" role="status" className="pointer-events-none fixed inset-x-0 bottom-6 top-auto m-0 flex w-full max-w-none justify-center border-0 bg-transparent px-4 py-0">
        {message && (
          <p className="rise flex items-center gap-2 rounded-lg bg-brand-950 px-4 py-3 text-sm font-medium text-white shadow-lg">
            {message.failed ? <CircleAlert size={18} className="shrink-0" aria-hidden /> : <CircleCheck size={18} className="shrink-0" aria-hidden />} {message.text}
            {message.undo && <button type="button" disabled={undoing} onClick={() => runUndo(message.undo!)} className="pointer-events-auto -my-2 -mr-2 min-h-11 rounded-md px-3 font-bold underline underline-offset-4 hover:bg-white/10 focus-visible:outline-white">{t.common.undo}</button>}
          </p>
        )}
      </div>
    </Context>
  );
}

export function useI18n() {
  const value = useContext(Context);
  if (!value) throw new Error("useI18n must be used inside <Providers>");
  return value;
}

/** Runs a server action with pending state, a translated error, and a success callback. */
export function useSubmit<Args extends unknown[]>(
  action: (...args: Args) => Promise<ActionResult>,
  onSuccess?: (result: { id?: string }) => void,
) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [error, setError] = useState<React.ReactNode>(null);
  const submit = (...args: Args) =>
    start(async () => {
      setError(null);
      try {
        const result = await action(...args);
        if (result.ok) onSuccess?.(result);
        else if (result.error === "unauthorized") {
          setError(<>{t.errors.unauthorized} <a href="/login" className="font-semibold underline underline-offset-4">{t.auth.signIn}</a></>);
        } else setError(t.errors[result.error as keyof Dict["errors"]] ?? t.errors.generic);
      } catch (e) {
        unstable_rethrow(e);
        setError(t.errors.generic);
      }
    });
  return { submit, pending, error };
}
