const UNDO_MS = 2 * 60_000;

/** History without its last entry, or null when that entry is not the user's own recent change. */
export function undoLastStatus<T extends { at: Date; by: { userId: string } }>(history: T[], userId: string, now: Date): T[] | null {
  const last = history.at(-1);
  if (!last || history.length < 2 || last.by.userId !== userId || now.getTime() - last.at.getTime() > UNDO_MS) return null;
  return history.slice(0, -1);
}
