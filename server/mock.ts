/** Local mock of the crowd backend: same handler, in-memory store. `npm run crowd:mock` (port 8787). */
import { createServer } from 'node:http';
import { dailyPuzzle, todayKey } from '../src/engine/daily';
import { logit, sigmoid } from '../src/engine/math';
import { gaussian, rngFrom } from '../src/engine/rng';
import { scoreGuess } from '../src/engine/scoring';
import { getTemplate } from '../src/engine/templates';
import { handle, MemoryStore } from './core';

const store = new MemoryStore();
const port = Number(process.env.PORT ?? 8787);

/**
 * SEED=1 fills today's puzzle with simulated players (local development only), so the
 * histograms have something to show. These are synthetic and never leave this process.
 */
if (process.env.SEED) {
  const day = todayKey();
  const puzzle = dailyPuzzle(day);
  const rng = rngFrom('mock-seed', day);
  for (let i = 0; i < 400; i++) {
    const device = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    let edge = 0;
    puzzle.rounds.forEach((r, k) => {
      let v = 0;
      if (r.mode === 'gut') {
        const t = getTemplate(r.templateId);
        const truth = t.exact(r.params);
        const lean = t.trap && rng() < 0.6 ? t.trap.intuitive(r.params) : truth;
        v = t.answer === 'prob' ? sigmoid(logit(Math.min(0.99, Math.max(0.01, lean))) + 0.6 * gaussian(rng)) : lean * Math.exp(0.35 * gaussian(rng));
        edge += scoreGuess(t, r.params, v, truth);
      } else {
        v = r.mode === 'bet' ? rng() * 0.4 : rng() * 10 + 5;
        edge += 30 + rng() * 60;
      }
      void store.insertAnswer({ day, round: k, device, value: v, t: Date.now() });
    });
    void store.insertAnswer({ day, round: 5, device, value: Math.round(edge), t: Date.now() });
  }
  console.log(`seeded 400 simulated players for ${day}`);
}

createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(`http://localhost:${port}${req.url}`, {
    method: req.method,
    headers: req.headers as Record<string, string>,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : body,
  });
  const response = await handle(request, store, { ip: req.socket.remoteAddress ?? '127.0.0.1', now: Date.now() });
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(Buffer.from(await response.arrayBuffer()));
}).listen(port, () => console.log(`EDGE crowd mock on http://localhost:${port}`));
