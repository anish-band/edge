import { describe, expect, it } from 'vitest';
import { dailyPuzzle, dateKeyFromIndex, scheduleFor, windowFor } from '../daily';
import { QUANTITIES } from '../market';
import { GUT_POOL, TRAP_POOL } from '../templates';

describe('dailyPuzzle', () => {
  it('is deterministic', () => {
    const a = JSON.stringify(dailyPuzzle('2027-03-14'));
    const b = JSON.stringify(dailyPuzzle('2027-03-14'));
    expect(a).toBe(b);
    expect(JSON.stringify(dailyPuzzle('2027-03-15'))).not.toBe(a);
  });

  it('has the right shape: easy, medium, bet, market, trap', () => {
    for (let i = 0; i < 60; i++) {
      const p = dailyPuzzle(dateKeyFromIndex(i));
      expect(p.number).toBe(i + 1);
      expect(p.rounds.map((r) => r.slot)).toEqual(['easy', 'medium', 'bet', 'market', 'trap']);
      const trap = p.rounds[4];
      expect(trap.mode === 'gut' && TRAP_POOL.some((t) => t.id === trap.templateId)).toBe(true);
      for (const r of p.rounds.slice(0, 2)) expect(r.mode === 'gut' && GUT_POOL.some((t) => t.id === r.templateId)).toBe(true);
    }
  });

  it('respects the no-repeat window', () => {
    const gw = windowFor(GUT_POOL.length, 2);
    const tw = windowFor(TRAP_POOL.length, 1);
    const mw = windowFor(QUANTITIES.length, 1);
    const last = new Map<string, number>();
    for (let d = 0; d < 730; d++) {
      const s = scheduleFor(d);
      for (const [id, w] of [
        [`g:${s.easy}`, gw],
        [`g:${s.medium}`, gw],
        [`t:${s.trap}`, tw],
        [`m:${s.market}`, mw],
      ] as [string, number][]) {
        const prev = last.get(id);
        if (prev !== undefined) expect(d - prev, `${id} repeated after ${d - prev} days`).toBeGreaterThan(w);
        last.set(id, d);
      }
      expect(s.easy).not.toBe(s.medium);
    }
  });

  it('is well distributed over a year', () => {
    const counts = new Map<string, number>();
    for (let d = 0; d < 365; d++) {
      const s = scheduleFor(d);
      for (const id of [s.easy, s.medium, s.trap]) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const t of GUT_POOL) {
      const c = counts.get(t.id) ?? 0;
      const expected = (365 * 2) / GUT_POOL.length;
      expect(c, t.id).toBeGreaterThan(expected * 0.6);
      expect(c, t.id).toBeLessThan(expected * 1.4);
    }
    for (const t of TRAP_POOL) {
      const c = counts.get(t.id) ?? 0;
      const expected = 365 / TRAP_POOL.length;
      expect(c, t.id).toBeGreaterThan(expected * 0.6);
      expect(c, t.id).toBeLessThan(expected * 1.4);
    }
  });
});
