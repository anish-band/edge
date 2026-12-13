import { describe, expect, it } from 'vitest';
import {
  betEv,
  betKinds,
  botFractions,
  expectedLogGrowth,
  generateBets,
  kellyFraction,
  runPath,
  scoreBets,
} from '../bets';
import { botTrades, evaluateQuote, generateMarket, marketStats, QUANTITIES } from '../market';
import { rngFrom } from '../rng';
import { monteCarlo } from './verify-helpers';

describe('bet sizing', () => {
  it('every bet event probability matches Monte Carlo', () => {
    for (const k of betKinds()) {
      const mc = monteCarlo((rng) => (k.simulate(rng) ? 1 : 0), `bet|${k.id}`);
      expect(Math.abs(mc.mean - k.p), `${k.id}: ${k.p} vs ${mc.mean}`).toBeLessThanOrEqual(4 * mc.se + 1e-12);
    }
  });

  it('Kelly maximises expected log growth', () => {
    for (const [p, b] of [
      [0.6, 1],
      [0.3, 4],
      [0.55, 1.5],
    ]) {
      const f = kellyFraction(p, b);
      const g = expectedLogGrowth(f, p, b);
      for (const d of [-0.05, -0.01, 0.01, 0.05]) expect(expectedLogGrowth(f + d, p, b)).toBeLessThan(g);
    }
  });

  it('generates mixed bets with at least half +EV and one −EV', () => {
    for (let s = 0; s < 200; s++) {
      const bets = generateBets(rngFrom('bets', s), 8, s / 199);
      expect(bets).toHaveLength(8);
      const pos = bets.filter((b) => betEv(b.kind.p, b.b) > 0).length;
      expect(pos).toBeGreaterThanOrEqual(4);
      expect(8 - pos).toBeGreaterThanOrEqual(1);
    }
  });

  it('scores Kelly 100, half Kelly ~75, all-in 0, no bets 0', () => {
    const bets = generateBets(rngFrom('score'), 8, 0.5);
    const f = botFractions(bets);
    expect(scoreBets(bets, f.kelly)).toBe(100);
    const half = scoreBets(bets, f.half);
    expect(half).toBeGreaterThan(65);
    expect(half).toBeLessThan(85);
    expect(scoreBets(bets, f.allin)).toBe(0);
    expect(scoreBets(bets, bets.map(() => 0))).toBe(0);
  });

  it('bots face the same outcomes', () => {
    const bets = generateBets(rngFrom('paths'), 8, 0.5);
    const f = botFractions(bets);
    const k = runPath('kelly', bets, f.kelly);
    const a = runPath('allin', bets, f.allin);
    expect(k.values).toHaveLength(9);
    // If any +EV bet lost, all-in is broke from then on.
    const firstLoss = bets.findIndex((b, i) => f.allin[i] === 1 && b.u >= b.kind.p);
    if (firstLoss >= 0) expect(a.values[firstLoss + 1]).toBe(0);
  });
});

describe('make a market', () => {
  it('quantity distributions are normalised and match Monte Carlo means', () => {
    for (const q of QUANTITIES) {
      for (let s = 0; s < 20; s++) {
        const params = q.params(rngFrom('qp', q.id, s));
        const { pmf, ev } = marketStats(q, params);
        const total = pmf.reduce((a, [, p]) => a + p, 0);
        expect(Math.abs(total - 1), `${q.id} normalised`).toBeLessThan(1e-9);
        const steps = q.explain(params);
        expect(Math.abs((steps[steps.length - 1].value as number) - ev), `${q.id} explain`).toBeLessThan(1e-9);
        const mc = monteCarlo((rng) => q.sample(params, rng), `q|${q.id}|${JSON.stringify(params)}`, 100_000);
        expect(Math.abs(mc.mean - ev), `${q.id} ${JSON.stringify(params)}`).toBeLessThanOrEqual(4 * mc.se + 1e-12);
      }
    }
  });

  it('bot trades only when the quote excludes the EV', () => {
    const round = generateMarket(rngFrom('m'), 0.5, 'dice-sum');
    const { ev } = marketStats(QUANTITIES[0], round.params);
    expect(botTrades(round, ev - 0.5, ev + 0.5).filter((t) => t.who === 'bot')).toHaveLength(0);
    const lifted = botTrades(round, ev - 3, ev - 2).filter((t) => t.who === 'bot');
    expect(lifted).toHaveLength(1);
    expect(lifted[0].side).toBe('buy');
  });

  it('a centered quote scores 100; a mispriced one scores less', () => {
    for (let s = 0; s < 50; s++) {
      const round = generateMarket(rngFrom('ms', s), 0.5);
      const { ev, sd } = marketStats(
        QUANTITIES.find((q) => q.id === round.quantityId)!,
        round.params,
      );
      const w = round.maxWidth;
      expect(evaluateQuote(round, ev - w / 2, ev + w / 2).score).toBe(100);
      const off = evaluateQuote(round, ev + sd, ev + sd + w);
      expect(off.score).toBeLessThan(100);
      expect(off.adverselySelected).toBe(true);
    }
  });
});
