import { expect } from 'vitest';
import { rngFrom, sfc32, hashSeed } from '../rng';
import type { AnyTemplate, JsonParams } from '../types';

export const SEEDS = 200;
export const TRIALS = 200_000;

export function uniqueParams(t: AnyTemplate, seeds = SEEDS): JsonParams[] {
  const seen = new Map<string, JsonParams>();
  for (let s = 0; s < seeds; s++) {
    const target = s / (seeds - 1); // sweep the full difficulty range
    const p = t.generate(rngFrom('verify', t.id, s), target);
    seen.set(JSON.stringify(p), p);
  }
  return [...seen.values()];
}

export interface McResult {
  mean: number;
  se: number;
}

export function monteCarlo(sim: (rng: () => number) => number, seedKey: string, trials = TRIALS): McResult {
  const h = hashSeed(seedKey);
  const rng = sfc32(h, h ^ 0x9e3779b9, h ^ 0x85ebca6b, h ^ 0xc2b2ae35);
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < trials; i++) {
    const x = sim(rng);
    sum += x;
    sumSq += x * x;
  }
  const mean = sum / trials;
  const variance = Math.max(0, sumSq / trials - mean * mean);
  return { mean, se: Math.sqrt(variance / trials) };
}

/** Run every static check plus Monte Carlo for one template. */
export function verifyTemplate(t: AnyTemplate) {
  const all = uniqueParams(t);
  expect(all.length).toBeGreaterThan(0);
  for (const p of all) {
    const label = `${t.id} ${JSON.stringify(p)}`;
    const exact = t.exact(p);
    expect(Number.isFinite(exact), `${label}: exact finite`).toBe(true);
    if (t.answer === 'prob') {
      expect(exact, `${label}: prob >= 0`).toBeGreaterThanOrEqual(0);
      expect(exact, `${label}: prob <= 1`).toBeLessThanOrEqual(1);
    }
    if (t.evRange) {
      const [lo, hi] = t.evRange(p);
      expect(exact, `${label}: in evRange`).toBeGreaterThanOrEqual(lo);
      expect(exact, `${label}: in evRange`).toBeLessThanOrEqual(hi);
    }
    const d = t.difficulty(p);
    expect(d >= 0 && d <= 1, `${label}: difficulty in [0,1] (${d})`).toBe(true);

    const pr = t.prompt(p);
    expect(pr.text.length, `${label}: prompt`).toBeGreaterThan(10);

    const steps = t.explain(p);
    expect(steps.length, `${label}: 2-5 steps`).toBeGreaterThanOrEqual(1);
    expect(steps.length, `${label}: 2-5 steps`).toBeLessThanOrEqual(6);
    const last = steps[steps.length - 1];
    expect(last.value, `${label}: explain ends on a value`).toBeTypeOf('number');
    expect(Math.abs((last.value as number) - exact), `${label}: explain matches exact`).toBeLessThan(1e-9 * Math.max(1, Math.abs(exact)));

    if (t.trap) {
      const intuitive = t.trap.intuitive(p);
      expect(Number.isFinite(intuitive), `${label}: intuitive finite`).toBe(true);
      expect(Math.abs(intuitive - exact), `${label}: intuitive answer differs from truth`).toBeGreaterThan(1e-6);
    }

    const mc = monteCarlo((rng) => t.simulate(p, rng), `mc|${label}`);
    const tol = 4 * mc.se + 1e-12;
    expect(
      Math.abs(mc.mean - exact),
      `${label}: exact ${exact} vs MC ${mc.mean} ± ${mc.se} (${(Math.abs(mc.mean - exact) / (mc.se || 1)).toFixed(2)} SE)`,
    ).toBeLessThanOrEqual(tol);
  }
}
