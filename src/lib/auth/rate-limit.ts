export const MAX_REQUESTS = 5;
const WINDOW_MS = 60_000;
const BLOCK_MS = 15 * 60_000;

interface Visitor { requests: number[]; blockedUntil: number }
export type Visitors = Map<string, Visitor>;

/** Counts one request. True means refuse it: the 6th request within a minute starts a 15-minute block. */
export function overLimit(visitors: Visitors, key: string, now: number): boolean {
  const visitor = visitors.get(key) ?? { requests: [], blockedUntil: 0 };
  if (visitor.blockedUntil > now) return true;
  const requests = visitor.requests.filter((time) => time > now - WINDOW_MS);
  const blocked = requests.length >= MAX_REQUESTS;
  visitors.set(key, blocked ? { requests: [], blockedUntil: now + BLOCK_MS } : { requests: [...requests, now], blockedUntil: 0 });
  if (visitors.size > 1000) {
    for (const [id, { requests: times, blockedUntil }] of visitors) {
      if (blockedUntil <= now && (times.at(-1) ?? 0) <= now - WINDOW_MS) visitors.delete(id);
    }
  }
  return blocked;
}

// shortcut: kept in this server's memory, so each Vercel instance counts alone and a restart clears it. Move it to MongoDB if the limit must be exact.
// On globalThis because Next.js can load this file separately for actions and for routes.
const store = globalThis as typeof globalThis & { korpusiVisitors?: Visitors };

/** Sign-in and sign-up share one limit per IP address. Vercel sets this header itself, so visitors cannot fake it there. */
export function isRateLimited(headers: Pick<Headers, "get">): boolean {
  const ip = headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  return overLimit((store.korpusiVisitors ??= new Map()), ip, Date.now());
}
