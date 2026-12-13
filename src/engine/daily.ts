/** Deterministic Daily puzzle: same five rounds for everyone, seeded from the UTC date. */
import { generateBets, type Bet } from './bets';
import { generateMarket, QUANTITIES, type MarketRound } from './market';
import { rngFrom, type Rng } from './rng';
import { GUT_POOL, TRAP_POOL } from './templates';
import type { JsonParams } from './types';

/** Puzzle #1. */
export const EPOCH = Date.UTC(2026, 11, 1);
const DAY_MS = 86_400_000;
export const REPEAT_WINDOW = 14;
export const DAILY_BETS = 8;

export type DailyRound =
  | { mode: 'gut'; slot: 'easy' | 'medium' | 'trap'; templateId: string; params: JsonParams }
  | { mode: 'bet'; slot: 'bet'; bets: Bet[] }
  | { mode: 'market'; slot: 'market'; market: MarketRound };

export interface DailyPuzzle {
  number: number;
  dateKey: string;
  rounds: DailyRound[];
}

export function dateKeyUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function dayIndex(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - EPOCH) / DAY_MS);
}

export function dateKeyFromIndex(i: number): string {
  return dateKeyUTC(new Date(EPOCH + i * DAY_MS));
}

export function todayKey(now = new Date()): string {
  return dateKeyUTC(now);
}

/**
 * The longest no-repeat window a pool can sustain while still leaving a few
 * choices each day (so the schedule doesn't harden into a fixed rotation).
 */
export function windowFor(poolSize: number, perDay: number): number {
  return Math.max(1, Math.min(REPEAT_WINDOW, Math.floor(poolSize / perDay) - 2));
}

interface Schedule {
  easy: string;
  medium: string;
  trap: string;
  market: string;
}

const scheduleCache: Schedule[] = [];
const lastUsed = new Map<string, number>();

function choose(rng: Rng, ns: string, ids: string[], day: number, window: number, exclude: Set<string>): string {
  const used = (id: string) => lastUsed.get(`${ns}:${id}`);
  const eligible = ids.filter((id) => !exclude.has(id) && (used(id) ?? -Infinity) < day - window);
  // Fall back to least-recently-used if the window can't be met (tiny pools).
  const pool =
    eligible.length > 0
      ? eligible
      : [...ids].filter((id) => !exclude.has(id)).sort((a, b) => (used(a) ?? -Infinity) - (used(b) ?? -Infinity)).slice(0, 1);
  // Weight by staleness so every template comes round at a similar rate.
  const weights = pool.map((id) => {
    const age = day - (used(id) ?? -2 * window - 2);
    return age * age;
  });
  let r = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r < 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/** Template schedule is computed forward from the epoch so the no-repeat rule is exact. */
export function scheduleFor(day: number): Schedule {
  if (day < 0) day = 0;
  const gutIds = GUT_POOL.map((t) => t.id);
  const trapIds = TRAP_POOL.map((t) => t.id);
  const marketIds = QUANTITIES.map((q) => q.id);
  const gw = windowFor(gutIds.length, 2);
  const tw = windowFor(trapIds.length, 1);
  const mw = windowFor(marketIds.length, 1);
  while (scheduleCache.length <= day) {
    const d = scheduleCache.length;
    const rng = rngFrom('edge-schedule', d);
    const easy = choose(rng, 'g', gutIds, d, gw, new Set());
    const medium = choose(rng, 'g', gutIds, d, gw, new Set([easy]));
    const trap = choose(rng, 't', trapIds, d, tw, new Set());
    const market = choose(rng, 'm', marketIds, d, mw, new Set());
    lastUsed.set(`g:${easy}`, d);
    lastUsed.set(`g:${medium}`, d);
    lastUsed.set(`t:${trap}`, d);
    lastUsed.set(`m:${market}`, d);
    scheduleCache.push({ easy, medium, trap, market });
  }
  return scheduleCache[day];
}

const GUT_BY_ID = new Map([...GUT_POOL, ...TRAP_POOL].map((t) => [t.id, t]));

export function dailyPuzzle(dateKey: string): DailyPuzzle {
  const day = Math.max(0, dayIndex(dateKey));
  const s = scheduleFor(day);
  const r = (slot: string) => rngFrom('edge-daily', dateKey, slot);
  const gut = (slot: 'easy' | 'medium' | 'trap', id: string, target: number): DailyRound => {
    const t = GUT_BY_ID.get(id)!;
    return { mode: 'gut', slot, templateId: id, params: t.generate(r(slot), target) };
  };
  return {
    number: day + 1,
    dateKey,
    rounds: [
      gut('easy', s.easy, 0.15),
      gut('medium', s.medium, 0.5),
      { mode: 'bet', slot: 'bet', bets: generateBets(r('bet'), DAILY_BETS, 0.5) },
      { mode: 'market', slot: 'market', market: generateMarket(r('market'), 0.5, s.market) },
      gut('trap', s.trap, 0.5),
    ],
  };
}

export function msUntilNextPuzzle(now = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}
