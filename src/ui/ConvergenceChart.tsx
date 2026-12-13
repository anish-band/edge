import { useEffect, useRef } from 'react';

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#fff';
}

interface Props {
  points: [number, number][];
  /** 0..1: how much of the path to draw (animated by the parent). */
  progress: number;
  guess: number;
  truth: number;
  showTruth: boolean;
  isProb: boolean;
  height?: number;
}

/** Running Monte Carlo estimate (cyan) converging on the truth, against your guess (amber). Log-scale x. */
export function ConvergenceChart({ points, progress, guess, truth, showTruth, isProb, height = 170 }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth;
    const h = height;
    c.width = w * dpr;
    c.height = h * dpr;
    const g = c.getContext('2d');
    if (!g) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);

    const you = cssVar('--you');
    const tru = cssVar('--truth');
    const line = cssVar('--line');
    const dim = cssVar('--dim');

    const pad = { l: 38, r: 10, t: 12, b: 20 };
    const maxN = points.length ? points[points.length - 1][0] : 50_000;
    const settled = points.filter(([n]) => n >= 30).map(([, m]) => m);
    let lo: number;
    let hi: number;
    if (isProb) {
      const vals = [guess, truth, ...settled];
      lo = Math.max(0, Math.min(...vals) - 0.12);
      hi = Math.min(1, Math.max(...vals) + 0.12);
    } else {
      const vals = [guess, truth, ...settled];
      const a = Math.min(...vals);
      const b = Math.max(...vals);
      const span = Math.max(b - a, Math.abs(truth) * 0.2, 1e-6);
      lo = a - span * 0.25;
      hi = b + span * 0.25;
    }
    const X = (n: number) => pad.l + (Math.log(n) / Math.log(maxN)) * (w - pad.l - pad.r);
    const Y = (v: number) => pad.t + (1 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * (h - pad.t - pad.b);

    // Grid
    g.strokeStyle = line;
    g.lineWidth = 1;
    g.font = '10px "JetBrains Mono", monospace';
    g.fillStyle = dim;
    for (const n of [1, 10, 100, 1000, 10000]) {
      if (n > maxN) continue;
      const x = X(n);
      g.globalAlpha = 0.5;
      g.beginPath();
      g.moveTo(x, pad.t);
      g.lineTo(x, h - pad.b);
      g.stroke();
      g.globalAlpha = 1;
      g.fillText(n >= 1000 ? `${n / 1000}k` : String(n), x - 6, h - 5);
    }
    for (let i = 0; i <= 2; i++) {
      const v = lo + ((hi - lo) * i) / 2;
      const y = Y(v);
      g.fillText(isProb ? `${Math.round(v * 100)}%` : v.toFixed(Math.abs(hi - lo) < 3 ? 2 : 1), 2, y + 3);
    }

    // Your guess
    g.strokeStyle = you;
    g.lineWidth = 2;
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(pad.l, Y(guess));
    g.lineTo(w - pad.r, Y(guess));
    g.stroke();
    g.fillStyle = you;
    g.fillText('you', w - pad.r - 22, Y(guess) - 4);

    // Converging path
    const upto = Math.floor(points.length * Math.max(0, Math.min(1, progress)));
    if (upto > 1) {
      g.strokeStyle = tru;
      g.lineWidth = 2;
      g.shadowColor = tru;
      g.shadowBlur = 6;
      g.beginPath();
      points.slice(0, upto).forEach(([n, m], i) => (i ? g.lineTo(X(n), Y(m)) : g.moveTo(X(n), Y(m))));
      g.stroke();
      g.shadowBlur = 0;
      const [ln, lm] = points[upto - 1];
      g.fillStyle = tru;
      g.beginPath();
      g.arc(X(ln), Y(lm), 3.5, 0, Math.PI * 2);
      g.fill();
    }

    if (showTruth) {
      g.strokeStyle = tru;
      g.setLineDash([5, 4]);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(pad.l, Y(truth));
      g.lineTo(w - pad.r, Y(truth));
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = tru;
      g.fillText('truth', pad.l + 4, Y(truth) + (Y(truth) < Y(guess) ? -5 : 12));
    }
  }, [points, progress, guess, truth, showTruth, isProb, height]);

  return <canvas ref={ref} className="w-full" style={{ height }} aria-label="Simulation converging on the true value" role="img" />;
}
