import type { Pmf } from '../engine/market';

/** True distribution histogram with your bid/ask band and the EV line. */
export function DistChart({ pmf, bid, ask, ev, value }: { pmf: Pmf; bid: number; ask: number; ev: number; value?: number }) {
  const W = 340;
  const H = 150;
  const pad = { l: 8, r: 8, t: 16, b: 20 };
  const lo = pmf[0][0] - 0.5;
  const hi = pmf[pmf.length - 1][0] + 0.5;
  const maxP = Math.max(...pmf.map(([, p]) => p));
  const X = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (W - pad.l - pad.r);
  const Y = (p: number) => H - pad.b - (p / maxP) * (H - pad.t - pad.b);
  // Gap-aware bar width: smallest spacing between support points.
  let step = 1;
  for (let i = 1; i < pmf.length; i++) step = Math.min(step, pmf[i][0] - pmf[i - 1][0]);
  const bw = Math.max(2, ((X(lo + step) - X(lo)) * 0.8));
  const labelEvery = Math.ceil(pmf.length / 12);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`True distribution. Mean ${ev.toFixed(2)}. Your quote ${bid} to ${ask}.`}>
      <rect x={X(bid)} y={pad.t - 6} width={Math.max(1.5, X(ask) - X(bid))} height={H - pad.b - pad.t + 6} fill="var(--you)" opacity={0.16} />
      <line x1={X(bid)} x2={X(bid)} y1={pad.t - 6} y2={H - pad.b} stroke="var(--you)" strokeWidth={1.5} />
      <line x1={X(ask)} x2={X(ask)} y1={pad.t - 6} y2={H - pad.b} stroke="var(--you)" strokeWidth={1.5} />
      {pmf.map(([v, p], i) => (
        <g key={v}>
          <rect
            x={X(v) - bw / 2}
            y={Y(p)}
            width={bw}
            height={H - pad.b - Y(p)}
            rx={1.5}
            fill={value === v ? 'var(--text)' : 'var(--truth)'}
            opacity={value === v ? 1 : 0.55}
            className="pop-in"
            style={{ animationDelay: `${i * 18}ms`, transformOrigin: 'bottom' }}
          />
          {i % labelEvery === 0 && (
            <text x={X(v)} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--dim)" fontFamily="var(--font-mono)">
              {v}
            </text>
          )}
        </g>
      ))}
      <line x1={X(ev)} x2={X(ev)} y1={pad.t - 10} y2={H - pad.b} stroke="var(--truth)" strokeWidth={2} strokeDasharray="4 3" />
      <text x={X(ev)} y={pad.t - 11} textAnchor="middle" fontSize={9} fill="var(--truth)" fontFamily="var(--font-mono)">
        EV {ev.toFixed(2)}
      </text>
    </svg>
  );
}
