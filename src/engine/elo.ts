/** Per-concept Elo. A "good result" (score ≥ 70) counts as a win against the problem. */
import type { Concept } from './types';

export const BASE_RATING = 1000;
export const K = 32;
export const GOOD = 70;
/** Target share of good results. */
export const TARGET_RATE = 0.6;

export interface Rating {
  r: number;
  n: number;
}

export function problemRating(difficulty: number): number {
  return 800 + 800 * Math.max(0, Math.min(1, difficulty));
}

export function expected(player: number, problem: number): number {
  return 1 / (1 + 10 ** ((problem - player) / 400));
}

export function update(rating: Rating, difficulty: number, points: number): Rating {
  const s = points >= GOOD ? 1 : 0;
  // Larger K while the rating is still settling.
  const k = rating.n < 10 ? K * 1.5 : K;
  return { r: rating.r + k * (s - expected(rating.r, problemRating(difficulty))), n: rating.n + 1 };
}

/** Difficulty at which this player is expected to succeed TARGET_RATE of the time. */
export function targetDifficulty(player: number): number {
  const pr = player - 400 * Math.log10(TARGET_RATE / (1 - TARGET_RATE));
  return Math.max(0, Math.min(1, (pr - 800) / 800));
}

/** 0..1 mastery meter. */
export function mastery(r: Rating | undefined): number {
  if (!r) return 0;
  return Math.max(0, Math.min(1, (r.r - 800) / 1000));
}

export function weakest(ratings: Partial<Record<Concept, Rating>>, candidates: Concept[]): Concept {
  return [...candidates].sort((a, b) => (ratings[a]?.r ?? BASE_RATING) - (ratings[b]?.r ?? BASE_RATING))[0];
}
