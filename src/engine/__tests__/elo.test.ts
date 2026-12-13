import { describe, expect, it } from 'vitest';
import { BASE_RATING, expected, problemRating, targetDifficulty, update } from '../elo';
import { rngFrom } from '../rng';

describe('elo', () => {
  it('target difficulty gives a ~60% expected success rate', () => {
    for (const r of [900, 1000, 1200]) {
      const d = targetDifficulty(r);
      if (d > 0 && d < 1) expect(expected(r, problemRating(d))).toBeCloseTo(0.6, 2);
    }
  });

  it('converges so a player wins ~60% when always served the target difficulty', () => {
    // Simulated player with true skill 1250: wins with Elo probability against the problem.
    const rng = rngFrom('elo');
    let rating = { r: BASE_RATING, n: 0 };
    let wins = 0;
    let total = 0;
    for (let i = 0; i < 3000; i++) {
      const d = targetDifficulty(rating.r);
      const win = rng() < expected(1250, problemRating(d));
      rating = update(rating, d, win ? 80 : 40);
      if (i > 500) {
        total++;
        if (win) wins++;
      }
    }
    expect(Math.abs(rating.r - 1250)).toBeLessThan(120);
    expect(wins / total).toBeGreaterThan(0.53);
    expect(wins / total).toBeLessThan(0.67);
  });
});
