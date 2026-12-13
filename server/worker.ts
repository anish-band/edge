/** Cloudflare Worker entry: the shared handler on top of D1. */
import { handle, type Store } from './core';

interface D1Result<T> {
  results: T[];
}
interface D1Stmt {
  bind(...v: unknown[]): D1Stmt;
  run(): Promise<{ meta: { changes: number } }>;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<D1Result<T>>;
}
interface D1Database {
  prepare(sql: string): D1Stmt;
}
interface Env {
  DB: D1Database;
}

function d1Store(db: D1Database): Store {
  return {
    async insertAnswer(a) {
      const r = await db
        .prepare('INSERT OR IGNORE INTO answers (day, round, device, value, t) VALUES (?, ?, ?, ?, ?)')
        .bind(a.day, a.round, a.device, a.value, a.t)
        .run();
      return r.meta.changes > 0 ? 'ok' : 'duplicate';
    },
    async getAnswer(day, round, device) {
      const r = await db.prepare('SELECT value FROM answers WHERE day = ? AND round = ? AND device = ?').bind(day, round, device).first<{ value: number }>();
      return r ? r.value : null;
    },
    async values(day, round) {
      const r = await db.prepare('SELECT value FROM answers WHERE day = ? AND round = ? LIMIT 200000').bind(day, round).all<{ value: number }>();
      return r.results.map((x) => x.value);
    },
    async rateHit(key, window, limit) {
      const r = await db
        .prepare(
          `INSERT INTO rate (k, window, n) VALUES (?, ?, 1)
           ON CONFLICT(k) DO UPDATE SET n = CASE WHEN window = excluded.window THEN n + 1 ELSE 1 END, window = excluded.window
           RETURNING n`,
        )
        .bind(key, window)
        .first<{ n: number }>();
      return (r?.n ?? 1) <= limit;
    },
    async bumpEvent(day, name) {
      await db.prepare('INSERT INTO events (day, name, n) VALUES (?, ?, 1) ON CONFLICT(day, name) DO UPDATE SET n = n + 1').bind(day, name).run();
    },
  };
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const ip = req.headers.get('cf-connecting-ip') ?? '0.0.0.0';
    return handle(req, d1Store(env.DB), { ip, now: Date.now() });
  },
};
