import type { ReactNode } from 'react';
/** Seven-segment readout, drawn in SVG so no font is needed. Unlit segments glow faintly. */
const SEGMENTS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abfgcd',
  '-': 'g',
  ' ': '',
};

const T = 1.7; // segment thickness

function h(x1: number, x2: number, y: number) {
  const t = T / 2;
  return `${x1},${y} ${x1 + t},${y - t} ${x2 - t},${y - t} ${x2},${y} ${x2 - t},${y + t} ${x1 + t},${y + t}`;
}
function v(x: number, y1: number, y2: number) {
  const t = T / 2;
  return `${x},${y1} ${x + t},${y1 + t} ${x + t},${y2 - t} ${x},${y2} ${x - t},${y2 - t} ${x - t},${y1 + t}`;
}

const GEOM: Record<string, string> = {
  a: h(2.6, 9.4, 1.5),
  b: v(10.2, 2.3, 9.7),
  c: v(10.2, 10.3, 17.7),
  d: h(2.6, 9.4, 18.5),
  e: v(1.8, 10.3, 17.7),
  f: v(1.8, 2.3, 9.7),
  g: h(2.6, 9.4, 10),
};

const CELL_W = 12;
const CELL_H = 20;

interface Props {
  value: string;
  /** Height in px. */
  size?: number;
  color?: string;
  className?: string;
  ghost?: boolean;
  label?: string;
}

export function SevenSeg({ value, size = 48, color = 'var(--you)', className = '', ghost = true, label }: Props) {
  // Tokenise: digits/space/minus are cells; '.' attaches to the previous cell; anything else is a text suffix glyph.
  const cells: { ch: string; dot: boolean }[] = [];
  const extras: { at: number; ch: string }[] = [];
  for (const ch of value) {
    if (ch === '.' || ch === ',') {
      if (cells.length === 0) cells.push({ ch: ' ', dot: true });
      else cells[cells.length - 1].dot = true;
    } else if (ch in SEGMENTS) cells.push({ ch, dot: false });
    else extras.push({ at: cells.length, ch });
  }
  const width = cells.length * CELL_W + extras.length * 9;
  let x = 0;
  const items: ReactNode[] = [];
  let ei = 0;
  cells.forEach((c, i) => {
    while (ei < extras.length && extras[ei].at === i) {
      items.push(
        <text key={`x${ei}`} x={x + 4.5} y={17} fontSize={11} textAnchor="middle" fill={color} fontFamily="var(--font-mono)" fontWeight={700}>
          {extras[ei].ch}
        </text>,
      );
      x += 9;
      ei++;
    }
    const lit = SEGMENTS[c.ch] ?? '';
    items.push(
      <g key={i} transform={`translate(${x} 0) skewX(-6) translate(1 0)`}>
        {Object.entries(GEOM).map(([s, pts]) =>
          lit.includes(s) ? (
            <polygon key={s} points={pts} fill={color} />
          ) : ghost ? (
            <polygon key={s} points={pts} fill={color} opacity={0.07} />
          ) : null,
        )}
        <circle cx={11.6} cy={18.4} r={1.05} fill={color} opacity={c.dot ? 1 : ghost ? 0.07 : 0} />
      </g>,
    );
    x += CELL_W;
  });
  while (ei < extras.length) {
    items.push(
      <text key={`x${ei}`} x={x + 4.5} y={17} fontSize={11} textAnchor="middle" fill={color} fontFamily="var(--font-mono)" fontWeight={700}>
        {extras[ei].ch}
      </text>,
    );
    x += 9;
    ei++;
  }
  return (
    <svg
      role="img"
      aria-label={label ?? value}
      className={className}
      viewBox={`-1 0 ${width + 2} ${CELL_H}`}
      height={size}
      width={(size * (width + 2)) / CELL_H}
      style={{ filter: `drop-shadow(0 0 ${Math.max(2, size / 14)}px color-mix(in oklab, ${color} 55%, transparent))`, overflow: 'visible' }}
    >
      {items}
    </svg>
  );
}
