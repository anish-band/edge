/** Spoiler-free share text and the 1200×630 result card, drawn on canvas in the EDGE style. */
import type { RoundRecord } from '../store/daily';
import { CELL_H, CELL_W, GEOM, SEGMENTS } from './segments';

const envUrl = import.meta.env.VITE_SITE_URL as string | undefined;
/** Share links point at wherever the game is actually being played; the env var is a fallback. */
export const SITE_URL = typeof location !== 'undefined' && location.origin.startsWith('http') ? location.origin : (envUrl ?? 'https://edge.example.com');

export function square(points: number, colorblind: boolean): string {
  if (points >= 60) return colorblind ? '🟦' : '🟩';
  if (points >= 35) return colorblind ? '⬜' : '🟨';
  return colorblind ? '🟧' : '🟥';
}

export interface ShareInput {
  number: number;
  edge: number;
  rounds: RoundRecord[];
  percentile: number | null;
  streak: number;
  colorblind: boolean;
  brag?: string;
}

export function shareText({ number, edge, rounds, percentile, streak, colorblind, brag }: ShareInput): string {
  const by = (slot: RoundRecord['slot']) => rounds.find((r) => r.slot === slot);
  const sq = (slot: RoundRecord['slot']) => {
    const r = by(slot);
    return r ? square(r.basePoints, colorblind) : '⬛';
  };
  const trap = by('trap');
  const trapMark = trap ? (trap.fell ? '❌' : '✅') : '⬛';
  const lines = [
    `EDGE #${number} · edge ${Math.round(edge)} bps`,
    `🎯${sq('easy')}${sq('medium')} 💰${sq('bet')} 📈${sq('market')} 🪤${trapMark}`,
    [percentile != null ? `beat ${Math.round(percentile)}%` : null, streak > 0 ? `🔥${streak}` : null].filter(Boolean).join(' · '),
    SITE_URL,
  ].filter(Boolean);
  if (brag) lines.unshift(brag);
  return lines.join('\n');
}

/* ---------------- Canvas card ---------------- */

function cssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

function drawSeg(g: CanvasRenderingContext2D, text: string, x: number, y: number, h: number, color: string) {
  const s = h / CELL_H;
  let cx = x;
  for (const ch of text) {
    if (ch === '.') continue;
    const lit = SEGMENTS[ch] ?? '';
    g.save();
    g.translate(cx, y);
    g.scale(s, s);
    g.transform(1, 0, -0.105, 1, 1, 0);
    for (const [name, pts] of Object.entries(GEOM)) {
      const p = pts.split(' ').map((q) => q.split(',').map(Number));
      g.beginPath();
      p.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py)));
      g.closePath();
      g.globalAlpha = lit.includes(name) ? 1 : 0.08;
      g.fillStyle = color;
      g.shadowColor = color;
      g.shadowBlur = lit.includes(name) ? 18 : 0;
      g.fill();
    }
    g.restore();
    cx += CELL_W * s;
  }
  g.globalAlpha = 1;
  g.shadowBlur = 0;
}

export interface CardInput {
  /** Generic site card for link previews (no personal result). */
  generic?: boolean;
  number: number;
  dateKey: string;
  edge: number;
  rounds: RoundRecord[];
  percentile: number | null;
  streak: number;
}

export function drawCard(canvas: HTMLCanvasElement, c: CardInput) {
  canvas.width = 1200;
  canvas.height = 630;
  const g = canvas.getContext('2d')!;
  const ink = cssVar('--ink', '#0d0b08');
  const panel = cssVar('--panel', '#17140f');
  const line = cssVar('--line', '#352f25');
  const text = cssVar('--text', '#ece4d0');
  const dim = cssVar('--dim', '#948a74');
  const you = cssVar('--you', '#ffb547');
  const colors: Record<string, string> = {
    great: cssVar('--great', '#8fdc7a'),
    good: cssVar('--good', '#e8d56b'),
    meh: cssVar('--meh', '#e39a58'),
    miss: cssVar('--miss', '#d2594f'),
  };
  const bandColor = (p: number) => (p >= 85 ? colors.great : p >= 60 ? colors.good : p >= 35 ? colors.meh : colors.miss);

  // Background + glow + grain
  g.fillStyle = ink;
  g.fillRect(0, 0, 1200, 630);
  const rg = g.createRadialGradient(600, 0, 50, 600, 0, 900);
  rg.addColorStop(0, 'rgba(255,181,71,0.10)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 1200, 630);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * 1200, Math.random() * 630, 1.5, 1.5);
  }
  g.strokeStyle = line;
  g.lineWidth = 2;
  g.strokeRect(24, 24, 1152, 582);

  // Title
  g.fillStyle = you;
  g.font = '700 64px "Chakra Petch", sans-serif';
  g.fillText('EDGE', 70, 120);
  g.fillStyle = dim;
  g.font = '28px "JetBrains Mono", monospace';
  if (c.generic) {
    g.fillText('one puzzle a day · 5 rounds', 72, 165);
    g.fillStyle = text;
    g.font = '700 46px "Chakra Petch", sans-serif';
    ['Commit a gut answer.', 'Watch reality play out.', 'Find your edge.'].forEach((l, i) => g.fillText(l, 72, 300 + i * 64));
  } else g.fillText(`#${c.number} · ${c.dateKey}`, 72, 165);

  // Meter
  const cx = 860;
  const cy = 330;
  const r = 210;
  g.fillStyle = panel;
  g.beginPath();
  g.arc(cx, cy, r + 30, Math.PI, 0);
  g.fill();
  const arc = (from: number, to: number, col: string) => {
    g.strokeStyle = col;
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, r + 12, Math.PI + from * Math.PI, Math.PI + to * Math.PI);
    g.stroke();
  };
  arc(0, 0.33, colors.miss);
  arc(0.33, 0.66, colors.good);
  arc(0.66, 1, colors.great);
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI + (i / 24) * Math.PI;
    const major = i % 4 === 0;
    g.strokeStyle = major ? text : dim;
    g.lineWidth = major ? 4 : 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - (major ? 30 : 15)), cy + Math.sin(a) * (r - (major ? 30 : 15)));
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.stroke();
  }
  const frac = Math.max(0, Math.min(1, c.edge / 600));
  const na = Math.PI + frac * Math.PI;
  g.strokeStyle = you;
  g.lineWidth = 6;
  g.shadowColor = you;
  g.shadowBlur = 16;
  g.beginPath();
  g.moveTo(cx, cy);
  g.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
  g.stroke();
  g.shadowBlur = 0;
  g.fillStyle = '#2b251c';
  g.beginPath();
  g.arc(cx, cy, 16, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = you;
  g.lineWidth = 3;
  g.stroke();
  const edgeStr = String(Math.round(c.edge)).padStart(3, ' ');
  drawSeg(g, edgeStr, cx - (edgeStr.length * CELL_W * 5.5) / 2, cy + 40, 110, you);
  g.fillStyle = dim;
  g.font = '22px "JetBrains Mono", monospace';
  g.textAlign = 'center';
  g.fillText('EDGE · BPS', cx, cy + 185);
  g.textAlign = 'left';

  if (c.generic) {
    g.fillStyle = dim;
    g.font = '22px "JetBrains Mono", monospace';
    g.fillText('a daily game for probability gut-feel', 72, 570);
    return;
  }
  // Round pips
  const labels = ['WARM-UP', 'MEDIUM', 'BETS', 'MARKET', 'TRAP'];
  labels.forEach((lab, i) => {
    const rr = c.rounds[i];
    const x = 72 + i * 100;
    g.fillStyle = rr ? bandColor(rr.basePoints) : line;
    g.beginPath();
    g.roundRect(x, 240, 80, 34, 6);
    g.fill();
    if (i === 4 && rr) {
      g.fillStyle = ink;
      g.font = '700 22px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.fillText(rr.fell ? '✗' : '✓', x + 40, 265);
      g.textAlign = 'left';
    }
    g.fillStyle = dim;
    g.font = '15px "JetBrains Mono", monospace';
    g.fillText(lab, x, 300);
  });

  g.fillStyle = text;
  g.font = '700 40px "Chakra Petch", sans-serif';
  if (c.percentile != null) g.fillText(`Beat ${Math.round(c.percentile)}% of players`, 72, 400);
  const trap = c.rounds[4];
  g.font = '30px "Chakra Petch", sans-serif';
  g.fillStyle = trap?.fell ? colors.miss : colors.great;
  if (trap) g.fillText(trap.fell ? 'Fell for the trap' : 'Dodged the trap', 72, c.percentile != null ? 450 : 400);
  if (c.streak > 0) {
    g.fillStyle = you;
    g.fillText(`🔥 ${c.streak}-day streak`, 72, c.percentile != null ? 500 : 450);
  }
  g.fillStyle = dim;
  g.font = '22px "JetBrains Mono", monospace';
  g.fillText('a daily game for probability gut-feel', 72, 570);
}

export async function cardBlob(c: CardInput): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  try {
    await document.fonts?.ready;
  } catch {
    // ignore
  }
  drawCard(canvas, c);
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export type ShareOutcome = 'shared' | 'copied' | 'downloaded' | 'failed';

export async function shareResult(text: string, card?: CardInput): Promise<ShareOutcome> {
  try {
    if (card && typeof navigator !== 'undefined' && 'canShare' in navigator) {
      const blob = await cardBlob(card);
      if (blob) {
        const file = new File([blob], `edge-${card.number}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ text, files: [file] });
          return 'shared';
        }
      }
    }
    if (typeof navigator !== 'undefined' && navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      await navigator.share({ text });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'failed';
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function downloadCard(card: CardInput): Promise<ShareOutcome> {
  const blob = await cardBlob(card);
  if (!blob) return 'failed';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `edge-${card.number}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return 'downloaded';
}
