/** Crowd client. Entirely optional: with no VITE_CROWD_URL, everything here is a no-op and the crowd UI hides. */
import { useEffect, useState } from 'react';
import { todayKey } from '../engine/daily';
import type { RoundRecord } from '../store/daily';
import type { Stats } from './crowdTypes';
import { load, save } from './storage';

const BASE = ((import.meta.env.VITE_CROWD_URL as string | undefined) ?? '').replace(/\/+$/, '');
export const crowdEnabled = BASE.length > 0;

function uuid(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
  }
}

/** Anonymous, random, per-browser. No accounts, no personal data. */
export function deviceId(): string {
  let id = load<string | null>('device', null);
  if (!id) {
    id = uuid();
    save('device', id);
  }
  return id;
}

const submissions = new Map<string, Promise<boolean>>();

async function post(path: string, body: unknown): Promise<Response | null> {
  try {
    return await fetch(`${BASE}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true });
  } catch {
    return null;
  }
}

export function submitAnswer(day: string, round: number, value: number): Promise<boolean> {
  if (!crowdEnabled || !Number.isFinite(value)) return Promise.resolve(false);
  const key = `${day}|${round}`;
  if (!submissions.has(key)) submissions.set(key, post('/answers', { day, round, deviceId: deviceId(), value }).then((r) => !!r?.ok));
  return submissions.get(key)!;
}

export async function fetchStats(day: string, round: number): Promise<Stats | null> {
  if (!crowdEnabled) return null;
  await submissions.get(`${day}|${round}`);
  try {
    const r = await fetch(`${BASE}/stats?day=${day}&round=${round}&deviceId=${deviceId()}`);
    return r.ok ? ((await r.json()) as Stats) : null;
  } catch {
    return null;
  }
}

/** Aggregate-only analytics: completions, shares, twins, practice sessions. Once per day per kind where it matters. */
export function trackEvent(name: 'daily_complete' | 'share' | 'twin' | 'practice_session', once = false) {
  if (!crowdEnabled) return;
  const day = todayKey();
  if (once) {
    const k = `evt:${name}:${day}`;
    if (load(k, false)) return;
    save(k, true);
  }
  void post('/events', { day, name });
}

export function useStats(day: string | null, round: number): Stats | null {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    if (!day || !crowdEnabled) return;
    let live = true;
    fetchStats(day, round).then((s) => live && setStats(s));
    return () => {
      live = false;
    };
  }, [day, round]);
  return stats;
}

export interface CrowdSummary {
  percentile: number | null;
  trapFellPct: number | null;
  trackShare(): void;
}

/** End-screen crowd data: submits the final edge once, then reads the percentile and the trap stat. */
export function useCrowd(dateKey: string | null, rounds: RoundRecord[]): CrowdSummary | null {
  const [summary, setSummary] = useState<{ percentile: number | null; trapFellPct: number | null } | null>(null);
  const edge = rounds.reduce((s, r) => s + r.points, 0);
  const ready = rounds.length >= 5;
  useEffect(() => {
    if (!dateKey || !crowdEnabled || !ready) return;
    let live = true;
    trackEvent('daily_complete', true);
    submitAnswer(dateKey, 5, edge).then(async () => {
      const [total, trap] = await Promise.all([fetchStats(dateKey, 5), fetchStats(dateKey, 4)]);
      if (live) setSummary({ percentile: total?.percentile ?? null, trapFellPct: trap?.fellPct ?? null });
    });
    return () => {
      live = false;
    };
  }, [dateKey, edge, ready]);
  if (!dateKey || !crowdEnabled) return null;
  return { percentile: summary?.percentile ?? null, trapFellPct: summary?.trapFellPct ?? null, trackShare: () => trackEvent('share') };
}
