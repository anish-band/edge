import { useEffect, useState } from 'react';
import { SevenSeg } from './SevenSeg';

/** Analog edge meter: the needle swings into place with a little overshoot. */
export function Meter({ value, max = 600, label = 'edge · bps', size = 300 }: { value: number; max?: number; label?: string; size?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(value));
    return () => cancelAnimationFrame(id);
  }, [value]);

  const angle = -90 + (Math.max(0, Math.min(max, shown)) / max) * 180;
  const cx = 150;
  const cy = 150;
  const r = 120;
  const ticks = [];
  for (let v = 0; v <= max; v += max / 24) {
    const a = ((-90 + (v / max) * 180) * Math.PI) / 180;
    const major = Math.round(v) % (max / 6) === 0;
    const r1 = r - (major ? 16 : 8);
    ticks.push(
      <line
        key={v}
        x1={cx + r1 * Math.sin(a)}
        y1={cy - r1 * Math.cos(a)}
        x2={cx + r * Math.sin(a)}
        y2={cy - r * Math.cos(a)}
        stroke={major ? 'var(--text)' : 'var(--dim)'}
        strokeWidth={major ? 2.2 : 1}
        opacity={major ? 0.9 : 0.6}
      />,
    );
    if (major) {
      ticks.push(
        <text
          key={`l${v}`}
          x={cx + (r - 30) * Math.sin(a)}
          y={cy - (r - 30) * Math.cos(a) + 4}
          textAnchor="middle"
          fontSize={11}
          fill="var(--dim)"
          fontFamily="var(--font-mono)"
        >
          {Math.round(v)}
        </text>,
      );
    }
  }
  // Coloured arc: dim at low edge, amber high.
  const arc = (from: number, to: number, color: string) => {
    const a0 = ((-90 + (from / max) * 180) * Math.PI) / 180;
    const a1 = ((-90 + (to / max) * 180) * Math.PI) / 180;
    const rr = r + 6;
    return (
      <path
        d={`M ${cx + rr * Math.sin(a0)} ${cy - rr * Math.cos(a0)} A ${rr} ${rr} 0 0 1 ${cx + rr * Math.sin(a1)} ${cy - rr * Math.cos(a1)}`}
        stroke={color}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
      />
    );
  };

  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      <svg viewBox="0 0 300 175" width={size} height={(size * 175) / 300} role="img" aria-label={`Edge meter: ${Math.round(value)} basis points`}>
        <defs>
          <radialGradient id="meter-face" cx="50%" cy="100%" r="90%">
            <stop offset="0%" stopColor="#2a2318" />
            <stop offset="100%" stopColor="#120f0b" />
          </radialGradient>
        </defs>
        <path d={`M 10 160 A 140 140 0 0 1 290 160 L 290 168 L 10 168 Z`} fill="url(#meter-face)" stroke="var(--line)" />
        {arc(0, max * 0.33, 'var(--miss)')}
        {arc(max * 0.33, max * 0.66, 'var(--good)')}
        {arc(max * 0.66, max, 'var(--great)')}
        {ticks}
        <g
          style={{
            transform: `rotate(${angle}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transition: 'transform 1400ms cubic-bezier(0.25, 1.6, 0.45, 1)',
          }}
        >
          <line x1={cx} y1={cy + 10} x2={cx} y2={cy - r + 4} stroke="var(--you)" strokeWidth={3} strokeLinecap="round" style={{ filter: 'drop-shadow(0 0 4px var(--you))' }} />
        </g>
        <circle cx={cx} cy={cy} r={9} fill="#2b251c" stroke="var(--you)" strokeWidth={2} />
      </svg>
      <div className="-mt-1 flex flex-col items-center">
        <SevenSeg value={String(Math.round(value)).padStart(3, ' ')} size={44} />
        <span className="mt-1 text-[10px] uppercase tracking-[0.25em] text-dim">{label}</span>
      </div>
    </div>
  );
}
