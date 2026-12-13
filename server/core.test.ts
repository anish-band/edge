import { describe, expect, it } from 'vitest';
import { dailyPuzzle } from '../src/engine/daily';
import { getTemplate } from '../src/engine/templates';
import { handle, MemoryStore } from './core';

const NOW = Date.UTC(2027, 0, 15, 12);
const DAY = '2027-01-15';
const dev = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;

function call(store: MemoryStore, method: string, path: string, body?: unknown, ip = '1.2.3.4') {
  return handle(new Request(`http://x${path}`, { method, body: body ? JSON.stringify(body) : undefined }), store, { ip, now: NOW });
}

describe('crowd backend', () => {
  it('accepts one answer per device per round per day', async () => {
    const s = new MemoryStore();
    expect(await (await call(s, 'POST', '/answers', { day: DAY, round: 0, deviceId: dev(1), value: 0.4 })).json()).toEqual({ ok: true, duplicate: false });
    expect(await (await call(s, 'POST', '/answers', { day: DAY, round: 0, deviceId: dev(1), value: 0.9 })).json()).toEqual({ ok: true, duplicate: true });
    expect(await s.values(DAY, 0)).toEqual([0.4]);
  });

  it('refuses stats until this device has answered (no spoilers)', async () => {
    const s = new MemoryStore();
    await call(s, 'POST', '/answers', { day: DAY, round: 0, deviceId: dev(1), value: 0.4 });
    expect((await call(s, 'GET', `/stats?day=${DAY}&round=0&deviceId=${dev(2)}`)).status).toBe(403);
    const ok = await call(s, 'GET', `/stats?day=${DAY}&round=0&deviceId=${dev(1)}`);
    expect(ok.status).toBe(200);
  });

  it('rejects bad input and future days', async () => {
    const s = new MemoryStore();
    expect((await call(s, 'POST', '/answers', { day: DAY, round: 9, deviceId: dev(1), value: 1 })).status).toBe(400);
    expect((await call(s, 'POST', '/answers', { day: DAY, round: 0, deviceId: 'nope', value: 1 })).status).toBe(400);
    expect((await call(s, 'POST', '/answers', { day: '2027-01-16', round: 0, deviceId: dev(1), value: 0.5 })).status).toBe(400);
  });

  it('computes histogram, truth, trap fall rate and percentile', async () => {
    const s = new MemoryStore();
    const trap = dailyPuzzle(DAY).rounds[4];
    if (trap.mode !== 'gut') throw new Error('round 5 must be a gut trap');
    const t = getTemplate(trap.templateId);
    const intuitive = t.trap!.intuitive(trap.params);
    const truth = t.exact(trap.params);
    for (let i = 0; i < 10; i++) await call(s, 'POST', '/answers', { day: DAY, round: 4, deviceId: dev(i), value: i < 7 ? intuitive : truth });
    const stats = await (await call(s, 'GET', `/stats?day=${DAY}&round=4&deviceId=${dev(9)}`)).json();
    expect(stats.count).toBe(10);
    expect(stats.fellPct).toBeCloseTo(70);
    expect(stats.truth).toBeCloseTo(truth);
    expect(stats.histogram.counts.reduce((a: number, b: number) => a + b, 0)).toBe(10);
    expect(stats.percentile).toBeGreaterThan(70); // a correct answer beats the 7 who fell for it
  });

  it('final-score percentile', async () => {
    const s = new MemoryStore();
    for (let i = 0; i < 5; i++) await call(s, 'POST', '/answers', { day: DAY, round: 5, deviceId: dev(i), value: i * 100 });
    const stats = await (await call(s, 'GET', `/stats?day=${DAY}&round=5&deviceId=${dev(4)}`)).json();
    expect(stats.percentile).toBe(100);
  });

  it('rate limits per device and per ip', async () => {
    const s = new MemoryStore();
    let last = 0;
    for (let i = 0; i < 70; i++) last = (await call(s, 'GET', `/stats?day=${DAY}&round=0&deviceId=${dev(1)}`, undefined, `9.9.9.${i}`)).status;
    expect(last).toBe(429);
    let ipLast = 0;
    for (let i = 0; i < 310; i++) ipLast = (await call(s, 'GET', '/health-check-not-found', undefined, '5.5.5.5')).status;
    expect(ipLast).toBe(429);
  });

  it('counts events in aggregate only', async () => {
    const s = new MemoryStore();
    expect((await call(s, 'POST', '/events', { day: DAY, name: 'share' })).status).toBe(200);
    expect((await call(s, 'POST', '/events', { day: DAY, name: 'email' })).status).toBe(400);
    expect(s.events.get(`${DAY}|share`)).toBe(1);
  });
});
