/// <reference lib="webworker" />
import { rngFrom } from '../engine/rng';
import { getTemplate } from '../engine/templates';
import type { JsonParams } from '../engine/types';

export interface SimRequest {
  id: number;
  templateId: string;
  params: JsonParams;
  trials: number;
  seed: string;
}

export interface SimResponse {
  id: number;
  /** Running mean at log-spaced checkpoints. */
  points: [number, number][];
}

/** Checkpoints at ~60 log-spaced trial counts. */
export function checkpoints(trials: number): number[] {
  const out = new Set<number>();
  for (let i = 0; i <= 60; i++) out.add(Math.max(1, Math.round(trials ** (i / 60))));
  return [...out].sort((a, b) => a - b);
}

self.onmessage = (e: MessageEvent<SimRequest>) => {
  const { id, templateId, params, trials, seed } = e.data;
  const t = getTemplate(templateId);
  const rng = rngFrom('sim', seed);
  const marks = checkpoints(trials);
  const points: [number, number][] = [];
  let sum = 0;
  let k = 0;
  for (let n = 1; n <= trials; n++) {
    sum += t.simulate(params, rng);
    if (n === marks[k]) {
      points.push([n, sum / n]);
      k++;
    }
  }
  (self as unknown as Worker).postMessage({ id, points } satisfies SimResponse);
};
