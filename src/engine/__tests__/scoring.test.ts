import { describe, expect, it } from 'vitest';
import { logit, sigmoid } from '../math';
import { gaussian, rngFrom } from '../rng';
import { fellForTrap, scoreEvLog, scoreGuess, scoreProb } from '../scoring';
import { TEMPLATES } from '../templates';
import type { AnyTemplate, JsonParams } from '../types';

/**
 * Simulated players, used to calibrate the scoring constants.
 * - sharp: right idea, imperfect arithmetic. Probabilities: log-odds noise σ = 0.45 (≈ ±10 points near 50%).
 *   EVs: log noise σ = 0.3 (≈ ±30%).
 * - random: probability uniform on [0, 1]; EV log-uniform on [truth/8, 8·truth].
 */
function sharpGuess(t: AnyTemplate, truth: number, rng: () => number): number {
  if (t.answer === 'prob') {
    const c = Math.min(0.995, Math.max(0.005, truth));
    return sigmoid(logit(c) + 0.45 * gaussian(rng));
  }
  return truth * Math.exp(0.3 * gaussian(rng));
}

function randomGuess(t: AnyTemplate, truth: number, rng: () => number): number {
  if (t.answer === 'prob') return rng();
  return truth * Math.exp((rng() * 2 - 1) * Math.log(8));
}

function averages() {
  const rng = rngFrom('calibration');
  let sharp = 0;
  let random = 0;
  let n = 0;
  for (const t of TEMPLATES) {
    for (let s = 0; s < 40; s++) {
      const p: JsonParams = t.generate(rngFrom('cal', t.id, s), s / 39);
      const truth = t.exact(p);
      for (let k = 0; k < 25; k++) {
        sharp += scoreGuess(t, p, sharpGuess(t, truth, rng), truth);
        random += scoreGuess(t, p, randomGuess(t, truth, rng), truth);
        n++;
      }
    }
  }
  return { sharp: sharp / n, random: random / n };
}

describe('scoring', () => {
  it('perfect guesses score 100, absurd ones 0', () => {
    expect(scoreProb(0.3, 0.3)).toBe(100);
    expect(scoreProb(0.99, 0.01)).toBe(0);
    expect(scoreEvLog(10, 10)).toBe(100);
    expect(scoreEvLog(-1, 10)).toBe(0);
  });

  it('is symmetric in log-odds', () => {
    expect(scoreProb(0.2, 0.5)).toBe(scoreProb(0.8, 0.5));
  });

  it('calibration: sharp ≈ 70, random ≈ 20', () => {
    const { sharp, random } = averages();
    console.log(`calibration: sharp ${sharp.toFixed(1)}, random ${random.toFixed(1)}`);
    expect(sharp).toBeGreaterThan(64);
    expect(sharp).toBeLessThan(76);
    expect(random).toBeGreaterThan(14);
    expect(random).toBeLessThan(26);
  });

  it('traps: the intuitive answer counts as falling for it, the truth does not', () => {
    for (const t of TEMPLATES.filter((x) => x.isTrap)) {
      for (let s = 0; s < 20; s++) {
        const p = t.generate(rngFrom('trap', t.id, s), s / 19);
        const truth = t.exact(p);
        expect(fellForTrap(t, p, t.trap!.intuitive(p), truth), `${t.id} intuitive`).toBe(true);
        expect(fellForTrap(t, p, truth, truth), `${t.id} truth`).toBe(false);
      }
    }
  });
});
