import { Banknote, Building2, DoorOpen, HandCoins, Images, Lightbulb, ReceiptText, Users, Wrench } from "lucide-react";
import Link from "next/link";

// Drawn on the server: no state and no chart library.

export const ADMIN_ICONS = {
  buildings: Building2, apartments: DoorOpen, users: Users, servicePayments: HandCoins, payments: Banknote, expenses: ReceiptText, issues: Wrench, suggestions: Lightbulb, files: Images,
};

const point = (share: number, radius: number) => [100 - radius * Math.cos(Math.PI * share), 100 - radius * Math.sin(Math.PI * share)].map((n) => n.toFixed(2));
const SEGMENTS = 20;

/** A half-circle meter; `share` is 0 to 1. */
export function Gauge({ share, label }: { share: number; label: string }) {
  const [x, y] = point(share, 52);
  // Any value above zero lights at least one segment.
  const lit = Math.ceil(share * SEGMENTS);
  return (
    <svg viewBox="0 0 200 118" role="img" aria-label={label} className="mx-auto w-full max-w-72">
      {Array.from({ length: SEGMENTS }, (_, i) => {
        const at = (i + 0.5) / SEGMENTS;
        const [x1, y1] = point(at, 66);
        const [x2, y2] = point(at, 90);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth="8.5" stroke={i < lit ? "#e8963a" : "#f3e6d3"} />;
      })}
      <line x1="100" y1="100" x2={x} y2={y} stroke="var(--color-night)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="100" cy="100" r="6" fill="var(--color-night)" />
      {[["0", 22], ["100", 178]].map(([text, at]) => <text key={text} x={at} y="116" textAnchor="middle" fontSize="10" fill="var(--color-muted)">{text}</text>)}
    </svg>
  );
}

// Checked for colour blindness; every slice is also named with its count next to the ring.
const SLICES = ["#2a78d6", "#e8963a", "#0f9a8d"];
const LENGTH = 2 * Math.PI * 40;

/** Up to three slices. */
export function Donut({ title, caption, slices }: { title: string; caption: string; slices: { label: string; count: number; href: string }[] }) {
  const total = slices.reduce((sum, s) => sum + s.count, 0);
  const shown = slices.filter((s) => s.count).length;
  let before = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${title}: ${slices.map((s) => `${s.label} ${s.count}`).join(", ")}`} className="w-40 shrink-0">
        <circle cx="50" cy="50" r="40" fill="none" stroke="var(--color-canvas)" strokeWidth="14" />
        {slices.map((s, i) => {
          const length = (s.count / Math.max(1, total)) * LENGTH;
          const start = before;
          before += length;
          const gap = shown > 1 ? 1.5 : 0;
          return s.count > 0 && (
            <circle key={s.label} cx="50" cy="50" r="40" fill="none" stroke={SLICES[i]} strokeWidth="14" transform="rotate(-90 50 50)"
              strokeDasharray={`${Math.max(0.5, length - gap)} ${LENGTH}`} strokeDashoffset={-start}><title>{`${s.label}: ${s.count}`}</title></circle>
          );
        })}
        <text x="50" y="52" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--color-ink)">{total}</text>
        <text x="50" y="63" textAnchor="middle" fontSize="7.5" fill="var(--color-muted)">{caption}</text>
      </svg>
      <ul className="min-w-40 flex-1 text-sm">{slices.map((s, i) => (
        <li key={s.label}>
          <Link href={s.href} className="flex min-h-9 items-center gap-2.5 rounded-md px-2 hover:bg-canvas">
            <i className="size-2.5 shrink-0 rounded-sm" style={{ background: SLICES[i] }} /><span className="flex-1">{s.label}</span><span className="font-semibold tabular-nums">{s.count}</span>
          </Link>
        </li>
      ))}</ul>
    </div>
  );
}

/** One bar for each month with its value written above, so it needs no axis or legend. */
export function MonthBars({ bars, color }: { bars: { label: string; value: number; text: string }[]; color: string }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  return (
    <ul className="mt-auto flex items-end gap-2 pt-6">{bars.map((b) => (
      <li key={b.label} className="flex min-w-0 flex-1 flex-col-reverse text-center text-xs">
        <span className="mt-2 border-t border-line pt-2 text-muted">{b.label}</span>
        <span className="grow-y mx-auto w-full max-w-9 rounded-t" style={{ height: (b.value / max) * 110, background: color, marginBottom: "-0.5rem" }} />
        <span className={`mb-1 whitespace-nowrap font-semibold tabular-nums ${b.value ? "" : "font-normal text-muted"}`}>{b.text}</span>
      </li>
    ))}</ul>
  );
}
