/**
 * EDGE crowd backend: one handler shared by the Cloudflare Worker (D1) and the local mock (in-memory).
 * Truth, traps and scores come from the same engine as the client, so stats can't drift from the game.
 *
 * Endpoints
 *   POST /answers {day, round, deviceId, value}   round 0..4 = Daily rounds, 5 = final edge score
 *   GET  /stats?day=&round=&deviceId=             only after this device has answered that round
 *   POST /events {day, name}                      aggregated daily counters (no ids stored)
 *   GET  /health
 */
import { dailyPuzzle } from '../src/engine/daily';
import { fellForTrap, scoreGuess } from '../src/engine/scoring';
import { getTemplate } from '../src/engine/templates';
import type { Stats } from '../src/lib/crowdTypes';

export type { Stats };

export interface Store {
  insertAnswer(a: { day: string; round: number; device: string; value: number; t: number }): Promise<'ok' | 'duplicate'>;
  getAnswer(day: string, round: number, device: string): Promise<number | null>;
  values(day: string, round: number): Promise<number[]>;
  /** Returns true if the request is allowed. */
  rateHit(key: string, windowStart: number, limit: number): Promise<boolean>;
  bumpEvent(day: string, name: string): Promise<void>;
}

export const EVENTS = ['daily_complete', 'share', 'twin', 'practice_session'] as const;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATE = { device: 60, ip: 300, windowMs: 60_000 };

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...CORS } });
}

function dayOffset(day: string, now: number): number {
  const [y, m, d] = day.split('-').map(Number);
  const today = new Date(now);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())) / 86_400_000);
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function percentileOf(mine: number, all: number[]): number {
  const below = all.filter((x) => x < mine).length;
  const ties = all.filter((x) => x === mine).length - 1;
  return (100 * (below + Math.max(0, ties) / 2)) / Math.max(1, all.length - 1 || 1);
}

function histogram(values: number[], lo: number, hi: number, buckets = 20) {
  const counts = new Array(buckets).fill(0);
  const span = hi - lo || 1;
  for (const v of values) counts[Math.min(buckets - 1, Math.max(0, Math.floor(((v - lo) / span) * buckets)))]++;
  return { lo, hi, counts };
}

export function computeStats(day: string, round: number, values: number[], you: number): Stats {
  const base = { count: values.length, median: median(values), you };
  if (round === 5) {
    return { ...base, histogram: histogram(values, 0, 600, 30), truth: null, withinPct: null, fellPct: null, percentile: percentileOf(you, values) };
  }
  const r = dailyPuzzle(day).rounds[round];
  if (r.mode === 'gut') {
    const t = getTemplate(r.templateId);
    const truth = t.exact(r.params);
    const range = t.answer === 'prob' ? [0, 1] : (t.evRange?.(r.params) ?? [Math.min(...values, truth), Math.max(...values, truth)]);
    const close = (v: number) => (t.answer === 'prob' ? Math.abs(v - truth) <= 0.05 : Math.abs(v - truth) <= 0.05 * Math.abs(truth));
    const scores = values.map((v) => scoreGuess(t, r.params, v, truth));
    return {
      ...base,
      histogram: histogram(values, range[0], range[1]),
      truth,
      withinPct: (100 * values.filter(close).length) / values.length,
      fellPct: t.trap ? (100 * values.filter((v) => fellForTrap(t, r.params, v, truth)).length) / values.length : null,
      percentile: percentileOf(scoreGuess(t, r.params, you, truth), scores),
    };
  }
  // Bet (mean stake) or market (quote mid): spread only.
  const lo = r.mode === 'bet' ? 0 : Math.min(...values);
  const hi = r.mode === 'bet' ? 1 : Math.max(...values) + 1e-9;
  return { ...base, histogram: histogram(values, lo, hi), truth: null, withinPct: null, fellPct: null, percentile: null };
}

async function sha(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function handle(req: Request, store: Store, ctx: { ip: string; now: number }): Promise<Response> {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (url.pathname === '/health') return json({ ok: true });

  // Rate limit by (salted, hashed) IP; IPs are never stored in the clear.
  const window = Math.floor(ctx.now / RATE.windowMs);
  const ipKey = `ip:${await sha(`${ctx.ip}|${window}`)}`;
  if (!(await store.rateHit(ipKey, window, RATE.ip))) return json({ error: 'rate limited' }, 429);

  try {
    if (url.pathname === '/answers' && req.method === 'POST') {
      const body = (await req.json()) as { day?: string; round?: number; deviceId?: string; value?: number };
      const { day, round, deviceId, value } = body;
      if (!day || !DAY_RE.test(day) || !Number.isInteger(round) || round! < 0 || round! > 5 || !deviceId || !UUID_RE.test(deviceId) || typeof value !== 'number' || !Number.isFinite(value))
        return json({ error: 'bad request' }, 400);
      const off = dayOffset(day, ctx.now);
      if (off > 0 || off < -1) return json({ error: 'only today (or yesterday, for late finishers) accepts answers' }, 400);
      if (!(await store.rateHit(`dev:${deviceId}`, window, RATE.device))) return json({ error: 'rate limited' }, 429);
      if (round! < 5) {
        const r = dailyPuzzle(day).rounds[round!];
        if (r.mode === 'gut' && getTemplate(r.templateId).answer === 'prob' && (value < 0 || value > 1)) return json({ error: 'bad value' }, 400);
      } else if (value < 0 || value > 1000) return json({ error: 'bad value' }, 400);
      const res = await store.insertAnswer({ day, round: round!, device: deviceId.toLowerCase(), value, t: ctx.now });
      return json({ ok: true, duplicate: res === 'duplicate' });
    }

    if (url.pathname === '/stats' && req.method === 'GET') {
      const day = url.searchParams.get('day') ?? '';
      const round = Number(url.searchParams.get('round'));
      const deviceId = (url.searchParams.get('deviceId') ?? '').toLowerCase();
      if (!DAY_RE.test(day) || !Number.isInteger(round) || round < 0 || round > 5 || !UUID_RE.test(deviceId)) return json({ error: 'bad request' }, 400);
      if (!(await store.rateHit(`dev:${deviceId}`, window, RATE.device))) return json({ error: 'rate limited' }, 429);
      const mine = await store.getAnswer(day, round, deviceId);
      if (mine === null) return json({ error: 'answer first' }, 403); // no spoilers
      const values = await store.values(day, round);
      return json(computeStats(day, round, values, mine));
    }

    if (url.pathname === '/events' && req.method === 'POST') {
      const { day, name } = (await req.json()) as { day?: string; name?: string };
      if (!day || !DAY_RE.test(day) || !EVENTS.includes(name as (typeof EVENTS)[number])) return json({ error: 'bad request' }, 400);
      await store.bumpEvent(day, name!);
      return json({ ok: true });
    }
  } catch {
    return json({ error: 'bad request' }, 400);
  }
  return json({ error: 'not found' }, 404);
}

/** In-memory store for the mock server and tests. */
export class MemoryStore implements Store {
  answers = new Map<string, number>();
  rate = new Map<string, { w: number; n: number }>();
  events = new Map<string, number>();
  async insertAnswer(a: { day: string; round: number; device: string; value: number; t: number }) {
    const k = `${a.day}|${a.round}|${a.device}`;
    if (this.answers.has(k)) return 'duplicate' as const;
    this.answers.set(k, a.value);
    return 'ok' as const;
  }
  async getAnswer(day: string, round: number, device: string) {
    return this.answers.get(`${day}|${round}|${device}`) ?? null;
  }
  async values(day: string, round: number) {
    const prefix = `${day}|${round}|`;
    return [...this.answers.entries()].filter(([k]) => k.startsWith(prefix)).map(([, v]) => v);
  }
  async rateHit(key: string, w: number, limit: number) {
    const cur = this.rate.get(key);
    const n = cur && cur.w === w ? cur.n + 1 : 1;
    this.rate.set(key, { w, n });
    return n <= limit;
  }
  async bumpEvent(day: string, name: string) {
    const k = `${day}|${name}`;
    this.events.set(k, (this.events.get(k) ?? 0) + 1);
  }
}
