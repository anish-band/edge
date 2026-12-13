import { create } from 'zustand';
import { dayIndex } from '../engine/daily';
import { load, save } from '../lib/storage';

export const MAX_FREEZES = 2;
export const FREEZE_EVERY = 7;

export interface StreakData {
  current: number;
  best: number;
  lastDay: number | null;
  freezes: number;
}

export interface StreakUpdate {
  data: StreakData;
  freezesUsed: number;
  earnedFreeze: boolean;
  reset: boolean;
}

/** Pure streak transition: finishing the Daily on `day`. */
export function applyCompletion(s: StreakData, day: number): StreakUpdate {
  if (s.lastDay === day) return { data: s, freezesUsed: 0, earnedFreeze: false, reset: false };
  let current = s.current;
  let freezes = s.freezes;
  let freezesUsed = 0;
  let reset = false;
  if (s.lastDay === null || day < s.lastDay) current = 1;
  else {
    const missed = day - s.lastDay - 1;
    if (missed === 0) current += 1;
    else if (missed <= freezes) {
      freezes -= missed;
      freezesUsed = missed;
      current += 1;
    } else {
      current = 1;
      reset = s.current > 0;
    }
  }
  let earnedFreeze = false;
  if (current > 0 && current % FREEZE_EVERY === 0 && freezes < MAX_FREEZES) {
    freezes += 1;
    earnedFreeze = true;
  }
  return { data: { current, best: Math.max(s.best, current), lastDay: day, freezes }, freezesUsed, earnedFreeze, reset };
}

/** The streak as it stands today: still alive if missed days can be covered by freezes. */
export function liveStreak(s: StreakData, today: number): number {
  if (s.lastDay === null) return 0;
  const missed = today - s.lastDay - 1;
  if (missed <= 0) return s.current;
  return missed <= s.freezes ? s.current : 0;
}

interface StreakState extends StreakData {
  lastUpdate: StreakUpdate | null;
  complete(dateKey: string): StreakUpdate;
}

const initial = load<StreakData>('streak', { current: 0, best: 0, lastDay: null, freezes: 0 });

export const useStreak = create<StreakState>((set, get) => ({
  ...initial,
  lastUpdate: null,
  complete(dateKey) {
    const { current, best, lastDay, freezes } = get();
    const u = applyCompletion({ current, best, lastDay, freezes }, dayIndex(dateKey));
    set({ ...u.data, lastUpdate: u });
    save('streak', u.data);
    return u;
  },
}));
