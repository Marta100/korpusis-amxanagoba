"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "./providers";

const MAX_SIDE = 1400;

async function compress(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
  if (!blob) throw new Error("Could not compress the image");
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

/** A file field that shrinks the photo in the browser and submits the small version with the form. */
export function PhotoInput({ name, label, required }: { name: string; label: string; required?: boolean }) {
  const { t } = useI18n();
  const ref = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onChange() {
    const input = ref.current!;
    const file = input.files?.[0];
    if (!file) return setPreview(null);
    setFailed(false);
    input.setCustomValidity("…"); // blocks submitting until the small version is ready
    try {
      const small = await compress(file);
      const transfer = new DataTransfer();
      transfer.items.add(small);
      input.files = transfer.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      input.value = "";
      setPreview(null);
      setFailed(true);
    } finally {
      input.setCustomValidity("");
    }
  }

  function clear() {
    ref.current!.value = "";
    setPreview(null);
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">{label} {!required && <span className="font-normal text-muted">({t.common.optional})</span>}</span>
      {preview && (
        <div className="relative mb-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="" className="max-h-56 w-full rounded-lg bg-canvas object-contain" />
          <button type="button" onClick={clear} className="btn-secondary absolute right-2 top-2"><Trash2 size={16} aria-hidden />{t.common.removePhoto}</button>
        </div>
      )}
      <label className={`relative flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#9db3af] px-3 text-sm font-medium hover:bg-canvas has-focus-visible:outline-2 has-focus-visible:outline-brand-700 ${preview ? "hidden" : ""}`}>
        <ImagePlus size={18} aria-hidden /> {t.common.choosePhoto}
        <input ref={ref} type="file" name={name} required={required} accept="image/jpeg,image/png,image/webp" onChange={onChange} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <p className={`mt-1 text-xs ${failed ? "text-overdue" : "text-muted"}`}>{failed ? t.errors.imageType : t.common.photoHint}</p>
    </div>
  );
}
