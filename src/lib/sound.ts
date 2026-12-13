/** Optional sound (off by default): soft clicks, a rising tone during simulation, a chime on reveal. WebAudio, no assets. */
import { useSettings } from '../store/settings';

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (!useSettings.getState().sound) return null;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, start: number, dur: number, gain = 0.06, type: OscillatorType = 'sine', endFreq?: number) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.02);
}

export const sound = {
  click() {
    tone(1800, 0, 0.03, 0.03, 'square');
  },
  rise(ms: number) {
    tone(220, 0, ms / 1000, 0.025, 'triangle', 660);
  },
  /** End-of-Daily flourish: a short arpeggio that climbs higher for a bigger edge. */
  finale(edge: number) {
    const notes = edge >= 400 ? [523, 659, 784, 1047] : edge >= 250 ? [523, 659, 784] : [523, 659];
    notes.forEach((f, i) => tone(f, 0.35 + i * 0.11, 0.5, 0.04));
  },
  chime(points: number) {
    const base = points >= 85 ? 880 : points >= 60 ? 784 : points >= 35 ? 659 : 523;
    tone(base, 0, 0.5, 0.05);
    tone(base * 1.5, 0.08, 0.6, 0.035);
  },
};
