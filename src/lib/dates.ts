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

/** This week from Monday, and the next payment day of each building, soonest first. Due days are 1 to 28, so every month has them. */
export function paymentDays(dueDays: number[], today: string) {
  const monday = new Date(`${today}T00:00:00Z`);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(monday.getTime() + i * 86_400_000).toISOString().slice(0, 10);
    return { date, isToday: date === today, due: dueDays.includes(Number(date.slice(8))) };
  });
  const counts = new Map<string, number>();
  for (const day of dueDays) {
    const date = `${addMonths(today.slice(0, 7), day < Number(today.slice(8)) ? 1 : 0)}-${String(day).padStart(2, "0")}`;
    counts.set(date, (counts.get(date) ?? 0) + 1);
  }
  return { week, deadlines: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([date, buildings]) => ({ date, buildings })) };
}

export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
