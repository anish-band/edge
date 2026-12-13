import { describe, expect, it } from 'vitest';
import { applyCompletion, liveStreak, type StreakData } from './streak';

const fresh: StreakData = { current: 0, best: 0, lastDay: null, freezes: 0 };

function playDays(days: number[], start = fresh) {
  let s = start;
  const updates = [];
  for (const d of days) {
    const u = applyCompletion(s, d);
    updates.push(u);
    s = u.data;
  }
  return { s, updates };
}

describe('streaks', () => {
  it('extends on consecutive days and is idempotent within a day', () => {
    const { s } = playDays([10, 11, 11, 12]);
    expect(s.current).toBe(3);
  });

  it('earns one freeze per 7-day streak, max 2', () => {
    const { s } = playDays(Array.from({ length: 28 }, (_, i) => i));
    expect(s.current).toBe(28);
    expect(s.freezes).toBe(2);
  });

  it('spends freezes to cover missed days', () => {
    const { s: week } = playDays(Array.from({ length: 7 }, (_, i) => i));
    expect(week.freezes).toBe(1);
    const u = applyCompletion(week, 8); // missed day 7
    expect(u.freezesUsed).toBe(1);
    expect(u.data.current).toBe(8);
    expect(u.data.freezes).toBe(0);
  });

  it('resets when the gap is larger than the stored freezes', () => {
    const { s } = playDays([1, 2, 3]);
    const u = applyCompletion(s, 6);
    expect(u.reset).toBe(true);
    expect(u.data.current).toBe(1);
    expect(u.data.best).toBe(3);
  });

  it('shows a live streak only if missed days are coverable', () => {
    const s: StreakData = { current: 5, best: 5, lastDay: 10, freezes: 1 };
    expect(liveStreak(s, 11)).toBe(5);
    expect(liveStreak(s, 12)).toBe(5);
    expect(liveStreak(s, 13)).toBe(0);
  });
});
