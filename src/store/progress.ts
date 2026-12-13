import { create } from 'zustand';
import { BASE_RATING, update, type Rating } from '../engine/elo';
import type { Concept } from '../engine/types';
import { load, save } from '../lib/storage';

export type Source = 'daily' | 'practice' | 'twin' | 'archive';

export interface Attempt {
  t: number;
  templateId: string;
  concepts: Concept[];
  /** Signed error in scoring space: + means you overestimated. */
  signedErr: number;
  /** Signed relative error for display. */
  relErr: number;
  points: number;
  source: Source;
  difficulty: number;
}

type Ratings = Partial<Record<Concept, Rating>>;

interface ProgressState {
  attempts: Attempt[];
  unlocked: Concept[];
  ratings: Ratings;
  /** Concepts unlocked during this session, for the "new card" toast. */
  fresh: Concept[];
  record(a: Attempt): void;
  clearFresh(): void;
}

const MAX = 600;
const initial = load<{ attempts: Attempt[]; unlocked: Concept[]; ratings: Ratings }>('progress', { attempts: [], unlocked: [], ratings: {} });

export const useProgress = create<ProgressState>((set, get) => ({
  attempts: initial.attempts ?? [],
  unlocked: initial.unlocked ?? [],
  ratings: initial.ratings ?? {},
  fresh: [],
  record(a) {
    const attempts = [...get().attempts, a].slice(-MAX);
    const unlocked = [...get().unlocked];
    const fresh = [...get().fresh];
    const ratings = { ...get().ratings };
    for (const c of a.concepts) {
      if (!unlocked.includes(c)) {
        unlocked.push(c);
        fresh.push(c);
      }
      ratings[c] = update(ratings[c] ?? { r: BASE_RATING, n: 0 }, a.difficulty, a.points);
    }
    set({ attempts, unlocked, fresh, ratings });
    save('progress', { attempts, unlocked, ratings });
  },
  clearFresh() {
    set({ fresh: [] });
  },
}));

/** Average signed error on a concept, as a multiplicative bias: +0.12 = "overestimate by 12%". */
export function calibrationBias(attempts: Attempt[], concept: Concept): { bias: number; n: number } | null {
  const xs = attempts.filter((a) => a.concepts.includes(concept) && Number.isFinite(a.signedErr)).slice(-30);
  if (xs.length < 3) return null;
  const mean = xs.reduce((s, a) => s + Math.max(-3, Math.min(3, a.signedErr)), 0) / xs.length;
  return { bias: Math.exp(mean) - 1, n: xs.length };
}
