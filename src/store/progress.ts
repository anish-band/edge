import { create } from 'zustand';
import type { Concept } from '../engine/types';
import { load, save } from '../lib/storage';

export type Source = 'daily' | 'practice' | 'twin' | 'archive';

export interface Attempt {
  t: number;
  templateId: string;
  concepts: Concept[];
  /** Signed error in scoring space: + means you overestimated. */
  signedErr: number;
  /** Signed relative error for display ("you overestimate by 12%"). */
  relErr: number;
  points: number;
  source: Source;
  difficulty: number;
}

interface ProgressState {
  attempts: Attempt[];
  unlocked: Concept[];
  /** Concepts unlocked during this session, for the "new card" toast. */
  fresh: Concept[];
  record(a: Attempt): void;
  clearFresh(): void;
}

const MAX = 600;
const initial = load<{ attempts: Attempt[]; unlocked: Concept[] }>('progress', { attempts: [], unlocked: [] });

export const useProgress = create<ProgressState>((set, get) => ({
  attempts: initial.attempts,
  unlocked: initial.unlocked,
  fresh: [],
  record(a) {
    const attempts = [...get().attempts, a].slice(-MAX);
    const unlocked = [...get().unlocked];
    const fresh = [...get().fresh];
    for (const c of a.concepts) {
      if (!unlocked.includes(c)) {
        unlocked.push(c);
        fresh.push(c);
      }
    }
    set({ attempts, unlocked, fresh });
    save('progress', { attempts, unlocked });
  },
  clearFresh() {
    set({ fresh: [] });
  },
}));
