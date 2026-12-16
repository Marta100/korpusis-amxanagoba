"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useI18n } from "./providers";

/** Native dialog: focus trapping, Escape and background inertness come from the browser. */
export function Modal({ title, onClose, wide, children }: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-xl bg-surface p-0 text-ink ${wide ? "max-w-2xl" : "max-w-lg"}`}
    >
      <div className="p-5 sm:p-6">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t.common.close} className="-m-2 grid size-10 shrink-0 place-items-center rounded-lg hover:bg-canvas">
            <X size={20} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
