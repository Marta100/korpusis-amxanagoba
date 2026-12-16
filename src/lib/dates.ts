// Georgia is UTC+4 all year (no daylight saving), while Vercel servers run in UTC.
const TBILISI_OFFSET_MS = 4 * 60 * 60 * 1000;

/** Calendar date in Tbilisi, "YYYY-MM-DD". */
export function toTbilisiDate(at: Date): string {
  return new Date(at.getTime() + TBILISI_OFFSET_MS).toISOString().slice(0, 10);
}

export const today = () => toTbilisiDate(new Date());

export function addMonths(period: string, offset: number): string {
  const [y, m] = period.split("-").map(Number);
  const index = y * 12 + (m - 1) + offset;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** Inclusive list of months, oldest first. */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let p = from; p <= to; p = addMonths(p, 1)) out.push(p);
  return out;
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
