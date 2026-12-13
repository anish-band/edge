import { useEffect, useState } from 'react';
import { rngFrom } from '../../engine/rng';
import { getTemplate } from '../../engine/templates';
import type { AnyTemplate, JsonParams, Recorder } from '../../engine/types';

export type Tok = { k: 'die'; face: number; sides: number } | { k: 'coin'; h: boolean } | { k: 'card'; c: number } | { k: 'tok'; label: string };

export interface Trial {
  tokens: Tok[];
  total: number;
  value: number;
}

export function recordTrials(t: AnyTemplate, params: JsonParams, seed: string, n = 20): Trial[] {
  const rng = rngFrom('trials', seed);
  const out: Trial[] = [];
  for (let i = 0; i < n; i++) {
    const tokens: Tok[] = [];
    let total = 0;
    const push = (tok: Tok) => {
      total++;
      tokens.push(tok);
      if (tokens.length > 4) tokens.shift(); // keep the most recent few
    };
    const rec: Recorder = {
      die: (face, sides) => push({ k: 'die', face, sides }),
      coin: (h) => push({ k: 'coin', h }),
      card: (c) => push({ k: 'card', c }),
      token: (label) => push({ k: 'tok', label }),
    };
    const value = t.simulate(params, rng, rec);
    out.push({ tokens, total, value });
  }
  return out;
}

export function makeTwin(templateId: string, params: JsonParams, seed: string): JsonParams {
  const t = getTemplate(templateId);
  const d = t.difficulty(params);
  const key = JSON.stringify(params);
  for (let i = 0; i < 20; i++) {
    const p = t.generate(rngFrom('twin', seed, i), d);
    if (JSON.stringify(p) !== key) return p;
  }
  // Pool is tiny at this difficulty: widen the search.
  for (let i = 0; i < 40; i++) {
    const p = t.generate(rngFrom('twin-wide', seed, i), i / 39);
    if (JSON.stringify(p) !== key) return p;
  }
  return params;
}

export function useCountUp(target: number, active: boolean, ms = 600): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active, ms]);
  return active ? v : 0;
}

