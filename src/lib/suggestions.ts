import type { SuggestionStatus } from "./types";

const isClosed = (status: SuggestionStatus) => status === "done" || status === "declined";

/** Open ideas first, then most supported, then newest. */
export function compareSuggestions(
  a: { status: SuggestionStatus; votes: number; createdAt: string },
  b: { status: SuggestionStatus; votes: number; createdAt: string },
): number {
  return Number(isClosed(a.status)) - Number(isClosed(b.status)) || b.votes - a.votes || b.createdAt.localeCompare(a.createdAt);
}
