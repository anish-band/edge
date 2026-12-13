import { create } from 'zustand';
import { load, save } from '../lib/storage';

export interface RoundRecord {
  slot: 'easy' | 'medium' | 'bet' | 'market' | 'trap';
  /** Points including any gut bonus. */
  points: number;
  basePoints: number;
  early?: boolean;
  fell?: boolean;
  /** The submitted value (guess, mid-quote, or mean stake) for crowd stats. */
  value?: number;
  within1?: boolean;
  beatKelly?: boolean;
  allInBrokeAt?: number | null;
}

export interface DailyRun {
  dateKey: string;
  rounds: RoundRecord[];
  /** Committed but not yet revealed (so a reload can't be used to peek and retry). */
  pending?: { index: number; record: RoundRecord; partial?: number[] };
  finished: boolean;
}

interface DailyState {
  runs: Record<string, DailyRun>;
  get(dateKey: string): DailyRun;
  commit(dateKey: string, index: number, record: RoundRecord, partial?: number[]): void;
  complete(dateKey: string, index: number, record: RoundRecord): void;
  finish(dateKey: string): void;
  reset(dateKey: string): void;
}

const KEEP = 60;
const initial = load<Record<string, DailyRun>>('daily', {});

function persist(runs: Record<string, DailyRun>) {
  const keys = Object.keys(runs).sort().slice(-KEEP);
  const trimmed: Record<string, DailyRun> = {};
  for (const k of keys) trimmed[k] = runs[k];
  save('daily', trimmed);
  return trimmed;
}

export const useDaily = create<DailyState>((set, get) => ({
  runs: initial,
  get(dateKey) {
    return get().runs[dateKey] ?? { dateKey, rounds: [], finished: false };
  },
  commit(dateKey, index, record, partial) {
    const run = get().get(dateKey);
    const runs = persist({ ...get().runs, [dateKey]: { ...run, pending: { index, record, partial } } });
    set({ runs });
  },
  complete(dateKey, index, record) {
    const run = get().get(dateKey);
    if (run.rounds.length > index) return; // already recorded
    const rounds = [...run.rounds, record];
    const runs = persist({ ...get().runs, [dateKey]: { ...run, rounds, pending: undefined } });
    set({ runs });
  },
  finish(dateKey) {
    const run = get().get(dateKey);
    const runs = persist({ ...get().runs, [dateKey]: { ...run, finished: true } });
    set({ runs });
  },
  reset(dateKey) {
    const runs = { ...get().runs };
    delete runs[dateKey];
    set({ runs: persist(runs) });
  },
}));

export function edgeOf(rounds: RoundRecord[]): number {
  return rounds.reduce((s, r) => s + r.points, 0);
}
