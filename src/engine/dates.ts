/** Date helpers for the Daily, kept dependency-free so the landing page stays light. */

/** Puzzle #1. */
export const EPOCH = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;

export function dateKeyUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function dayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS);
}

export function dateKeyFromIndex(i: number): string {
  return dateKeyUTC(new Date(EPOCH + i * DAY_MS));
}

export function todayKey(now = new Date()): string {
  return dateKeyUTC(now);
}

export function msUntilNextPuzzle(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}
