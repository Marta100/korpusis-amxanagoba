"use client";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ActionResult } from "@/lib/types";
import { useI18n, useSubmit } from "./providers";
import { FormError } from "./ui";

/** Native dialog: focus trapping, Escape and background inertness come from the browser. */
export function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement;
    const outer = opener?.closest("dialog");
    dialog?.showModal();
    return () => {
      dialog?.close();
      // Removing the dialog loses focus.
      (opener as HTMLElement | null)?.focus();
      // The page refresh after a save can remove the opener a moment later, for example a deleted row.
      setTimeout(() => {
        if (document.activeElement === document.body) (outer?.isConnected ? outer.querySelector("button") : document.querySelector("main"))?.focus();
      }, 300);
    };
  }, []);
  // React has already removed the dialog when it closes, so the same element goes back for a moment to fade out.
  useLayoutEffect(() => {
    const dialog = ref.current!;
    return () => {
      const { scrollTop } = dialog;
      queueMicrotask(() => {
        if (dialog.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        dialog.inert = true;
        dialog.dataset.closing = "";
        document.body.append(dialog);
        dialog.scrollTop = scrollTop;
        setTimeout(() => dialog.remove(), 150);
      });
    };
  }, []);

  /** Closing by Escape, the X or the background asks first when something was typed. */
  const requestClose = () => {
    if (!dirty.current) return onClose();
    if (!ref.current?.open) ref.current?.showModal();
    setAsking(true);
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onChange={(e) => { if (!["checkbox", "radio"].includes((e.target as unknown as HTMLInputElement).type)) dirty.current = true; }}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); requestClose(); } }}
      // Browsers may ignore preventDefault on a repeated Escape and close the dialog anyway.
      onClose={(e) => { if (e.target === e.currentTarget && !e.currentTarget.open) requestClose(); }}
      // preventDefault keeps the click from moving focus off the dialog or the opener.
      onMouseDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); requestClose(); } }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-surface p-0 text-ink ${wide ? "max-w-2xl" : "max-w-lg"}`}
    >
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={requestClose} aria-label={t.common.close} className="-m-2 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-canvas">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
      {asking && (
        <Modal title={t.common.discardTitle} onClose={() => setAsking(false)}>
          <p className="mb-5 text-sm">{t.common.discardText}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setAsking(false)}>{t.common.keepEditing}</button>
            <button type="button" className="btn-danger" onClick={onClose}>{t.common.discard}</button>
          </div>
        </Modal>
      )}
    </dialog>
  );
}

export function DeleteDialog({ id, title, text, confirm, done, action, onClose }: {
  id: string; title: string; text: string; confirm?: string; done: string; action: (id: string) => Promise<ActionResult>; onClose: () => void;
}) {
  const { t, toast } = useI18n();
  const { submit, pending, error } = useSubmit(action, () => { onClose(); toast(done); });
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-5 text-sm">{text}</p>
      <FormError message={error} />
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>{t.common.cancel}</button>
        <button type="button" className="btn-danger" disabled={pending} onClick={() => submit(id)}>{confirm ?? t.common.delete}</button>
      </div>
    </Modal>
  );
}
