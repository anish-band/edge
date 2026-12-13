import type { JsonParams } from '../engine/types';
import type { SimRequest, SimResponse } from '../worker/sim.worker';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (r: SimResponse) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../worker/sim.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<SimResponse>) => {
      pending.get(e.data.id)?.(e.data);
      pending.delete(e.data.id);
    };
  }
  return worker;
}

export const SIM_TRIALS = 50_000;

/** Run the Monte Carlo off the main thread; resolves with running-mean checkpoints. */
export function runSimulation(templateId: string, params: JsonParams, seed: string, trials = SIM_TRIALS): Promise<[number, number][]> {
  return new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, (r) => resolve(r.points));
    const req: SimRequest = { id, templateId, params, trials, seed };
    getWorker().postMessage(req);
  });
}
