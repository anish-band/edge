import type { Rng } from '../rng';
import type { JsonParams, Template } from '../types';

/**
 * Pick a parameter set whose difficulty is near the target.
 * Candidates are all enumerated; we take the closest few and pick one at random,
 * so the same target still yields variety.
 */
export function chooseByDifficulty<P>(
  rng: Rng,
  all: P[],
  difficulty: (p: P) => number,
  target: number,
  pool = 5,
): P {
  const scored = all.map((p) => ({ p, d: Math.abs(difficulty(p) - target) + rng() * 1e-6 }));
  scored.sort((a, b) => a.d - b.d);
  const top = scored.slice(0, Math.max(1, Math.min(pool, scored.length)));
  // Keep only those within 0.15 of the best match so targets are respected.
  const best = top[0].d;
  const near = top.filter((s) => s.d - best <= 0.15);
  return near[Math.floor(rng() * near.length)].p;
}

/** Inclusive integer range. */
export function range(lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let i = lo; i <= hi; i++) out.push(i);
  return out;
}

export function d01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

/** Identity helper that gives templates full type inference. */
export function defineTemplate<P extends JsonParams>(t: Template<P>): Template<P> {
  return t;
}

export function rollDie(rng: Rng, sides = 6): number {
  return 1 + Math.floor(rng() * sides);
}

export const SUITS = ['♠', '♥', '♦', '♣'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
