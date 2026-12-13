import { clamp, logit } from './math';
import type { AnyTemplate, JsonParams } from './types';

/**
 * Scoring constants, tuned by src/engine/__tests__/scoring.test.ts so that a
 * "sharp" simulated player averages ~70 and a random guesser ~20.
 */
export const PROB_K = 85; // points lost per unit of log-odds error
export const EV_K = 120; // points lost per unit of |ln(guess / truth)|
export const EV_SD_K = 60; // points lost per standard deviation of absolute error
export const PROB_CLAMP: [number, number] = [0.005, 0.995];
export const GUT_BONUS = 1.2;
export const GUT_BONUS_SECONDS = 20;

export function scoreProb(guess: number, truth: number): number {
  const g = clamp(guess, ...PROB_CLAMP);
  const t = clamp(truth, ...PROB_CLAMP);
  return Math.max(0, Math.round(100 - PROB_K * Math.abs(logit(g) - logit(t))));
}

export function scoreEvLog(guess: number, truth: number): number {
  if (!(guess > 0) || !(truth > 0)) return 0;
  return Math.max(0, Math.round(100 - EV_K * Math.abs(Math.log(guess / truth))));
}

export function scoreEvAbs(guess: number, truth: number, sd: number): number {
  return Math.max(0, Math.round(100 - (EV_SD_K * Math.abs(guess - truth)) / sd));
}

/** Distance used for "closer to the intuitive answer than the truth". Same space as scoring. */
export function answerDistance(t: AnyTemplate, params: JsonParams, a: number, b: number): number {
  if (t.answer === 'prob') {
    return Math.abs(logit(clamp(a, ...PROB_CLAMP)) - logit(clamp(b, ...PROB_CLAMP)));
  }
  if (t.evScale) return Math.abs(a - b) / t.evScale(params);
  if (!(a > 0) || !(b > 0)) return Infinity;
  return Math.abs(Math.log(a / b));
}

export function scoreGuess(t: AnyTemplate, params: JsonParams, guess: number, truth = t.exact(params)): number {
  if (t.answer === 'prob') return scoreProb(guess, truth);
  if (t.evScale) return scoreEvAbs(guess, truth, t.evScale(params));
  return scoreEvLog(guess, truth);
}

/** True if a guess on a trap landed near the intuitive wrong answer. */
export function fellForTrap(t: AnyTemplate, params: JsonParams, guess: number, truth = t.exact(params)): boolean {
  if (!t.trap) return false;
  const intuitive = t.trap.intuitive(params);
  const gap = answerDistance(t, params, intuitive, truth);
  const toIntuitive = answerDistance(t, params, guess, intuitive);
  const toTruth = answerDistance(t, params, guess, truth);
  return toIntuitive < toTruth && toIntuitive <= Math.max(0.5 * gap, 0.15);
}

export function withGutBonus(points: number, early: boolean): number {
  return early ? Math.round(points * GUT_BONUS) : points;
}

export type Band = 'great' | 'good' | 'meh' | 'miss';

export function band(points: number): Band {
  if (points >= 85) return 'great';
  if (points >= 60) return 'good';
  if (points >= 35) return 'meh';
  return 'miss';
}

/** Relative error used for "Your error: 18% → 4%" messages. */
export function relError(t: AnyTemplate, guess: number, truth: number): number {
  if (t.answer === 'prob') return Math.abs(guess - truth);
  return Math.abs(guess - truth) / Math.max(Math.abs(truth), 1e-9);
}
