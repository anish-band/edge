import type { BankrollPath } from '../engine/bets';

const STYLE: Record<string, { color: string; dash?: string; label: string }> = {
  you: { color: 'var(--you)', label: 'You' },
  kelly: { color: 'var(--truth)', label: 'Kelly' },
  half: { color: 'var(--truth)', dash: '4 3', label: '½ Kelly' },
  allin: { color: 'var(--miss)', label: 'All-in' },
};

/** Four bankroll lines on a log scale. Broke = bottom rail. */
export function BankrollChart({ paths, upto }: { paths: BankrollPath[]; upto?: number }) {
  const W = 340;
  const H = 180;
  const pad = { l: 40, r: 8, t: 10, b: 22 };
  const n = paths[0]?.values.length ?? 1;
  const all = paths.flatMap((p) => p.values).filter((v) => v > 0);
  const lo = Math.max(1, Math.min(...all, 1000) * 0.8);
  const hi = Math.max(...all, 1000) * 1.15;
  const X = (i: number) => pad.l + (i / Math.max(1, n - 1)) * (W - pad.l - pad.r);
  const Y = (v: number) => {
    if (v <= 0) return H - pad.b;
    const t = (Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
    return pad.t + (1 - t) * (H - pad.t - pad.b - 8);
  };
  const last = upto ?? n - 1;
  const ticks = [1000, hi].map((v) => Math.round(v));

  return (
    <figure className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bankroll over time for you and three bots">
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" strokeDasharray={v === 1000 ? '0' : '2 3'} />
            <text x={2} y={Y(v) + 3} fontSize={9} fill="var(--dim)" fontFamily="var(--font-mono)">
              ${v >= 10000 ? `${Math.round(v / 1000)}k` : v}
            </text>
          </g>
        ))}
        <text x={2} y={H - pad.b + 3} fontSize={9} fill="var(--miss)" fontFamily="var(--font-mono)">
          broke
        </text>
        {Array.from({ length: n }, (_, i) => (
          <text key={i} x={X(i)} y={H - 6} fontSize={9} textAnchor="middle" fill="var(--dim)" fontFamily="var(--font-mono)">
            {i}
          </text>
        ))}
        {[...paths].reverse().map((p) => {
          const s = STYLE[p.name];
          const d = p.values
            .slice(0, last + 1)
            .map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`)
            .join(' ');
          return (
            <path
              key={p.name}
              d={d}
              fill="none"
              stroke={s.color}
              strokeWidth={p.name === 'you' ? 2.6 : 1.6}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              opacity={p.name === 'you' ? 1 : 0.85}
              style={{ filter: p.name === 'you' ? 'drop-shadow(0 0 3px var(--you))' : undefined }}
            />
          );
        })}
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px]">
        {paths.map((p) => {
          const s = STYLE[p.name];
          const v = p.values[Math.min(last, p.values.length - 1)];
          return (
            <span key={p.name} className="flex items-center gap-1.5">
              <svg width={16} height={6} aria-hidden>
                <line x1={0} x2={16} y1={3} y2={3} stroke={s.color} strokeWidth={2.5} strokeDasharray={s.dash} />
              </svg>
              <span style={{ color: s.color }}>{s.label}</span>
              <span className="num text-dim">{v <= 0 ? 'broke' : `$${Math.round(v).toLocaleString()}`}</span>
            </span>
          );
        })}
      </figcaption>
    </figure>
  );
}
