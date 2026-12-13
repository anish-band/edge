import type { Illustration } from '../../engine/types';

/* Flat vector dice, coins and cards. Clean shapes, lab palette. */

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.27, 0.27],
    [0.5, 0.5],
    [0.73, 0.73],
  ],
  4: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  5: [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ],
  6: [
    [0.27, 0.25],
    [0.73, 0.25],
    [0.27, 0.5],
    [0.73, 0.5],
    [0.27, 0.75],
    [0.73, 0.75],
  ],
};

export function Die({ face, sides = 6, size = 44, className = '', hot }: { face?: number; sides?: number; size?: number; className?: string; hot?: boolean }) {
  const stroke = hot ? 'var(--you)' : 'var(--line)';
  if (sides !== 6) {
    // Polyhedral die: a hexagon-ish badge with the number.
    return (
      <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label={face ? `d${sides} showing ${face}` : `${sides}-sided die`}>
        <polygon points="20,2 37,11 37,29 20,38 3,29 3,11" fill="#e9e1cc" stroke={stroke} strokeWidth={2} />
        <polygon points="20,8 31,26 9,26" fill="none" stroke="#bfb59c" strokeWidth={1} />
        <text x={20} y={24} textAnchor="middle" fontSize={face && face >= 10 ? 11 : 13} fontWeight={700} fontFamily="var(--font-mono)" fill="#1a150e">
          {face ?? `d${sides}`}
        </text>
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label={face ? `Die showing ${face}` : 'Die'}>
      <rect x={2} y={2} width={36} height={36} rx={8} fill="#ece4cf" stroke={stroke} strokeWidth={2} />
      <rect x={2} y={30} width={36} height={8} rx={6} fill="#d4cab0" opacity={0.6} />
      {face
        ? PIPS[face].map(([x, y], i) => <circle key={i} cx={2 + x * 36} cy={2 + y * 36} r={3.4} fill={face === 1 ? '#c8402e' : '#1a150e'} />)
        : <text x={20} y={26} textAnchor="middle" fontSize={16} fontWeight={700} fill="#9a917b" fontFamily="var(--font-mono)">?</text>}
    </svg>
  );
}

export function Coin({ heads, size = 36, className = '' }: { heads?: boolean; size?: number; className?: string }) {
  const unknown = heads === undefined;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} role="img" aria-label={unknown ? 'Coin' : heads ? 'Heads' : 'Tails'}>
      <circle cx={20} cy={20} r={18} fill={unknown ? '#5b513f' : heads ? '#e3b64e' : '#b9bcc2'} stroke="#1a150e" strokeWidth={2} />
      <circle cx={20} cy={20} r={13.5} fill="none" stroke="#00000033" strokeWidth={1.5} />
      <text x={20} y={26} textAnchor="middle" fontSize={16} fontWeight={700} fontFamily="var(--font-mono)" fill="#1a150e">
        {unknown ? '?' : heads ? 'H' : 'T'}
      </text>
    </svg>
  );
}

const SUIT = ['♠', '♥', '♦', '♣'];
const RANK = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function PlayingCard({ card, size = 44, className = '', hot }: { card?: number; size?: number; className?: string; hot?: boolean }) {
  const w = size * 0.72;
  if (card === undefined) {
    return (
      <svg width={w} height={size} viewBox="0 0 36 50" className={className} role="img" aria-label="Face-down card">
        <rect x={1} y={1} width={34} height={48} rx={4} fill="#3a2414" stroke="var(--line)" />
        <rect x={5} y={5} width={26} height={40} rx={2} fill="none" stroke="var(--you)" strokeOpacity={0.6} />
        <path d="M5 45 L31 5 M5 25 L18 5 M18 45 L31 25" stroke="var(--you)" strokeOpacity={0.25} />
      </svg>
    );
  }
  const suit = Math.floor(card / 13);
  const red = suit === 1 || suit === 2;
  return (
    <svg width={w} height={size} viewBox="0 0 36 50" className={className} role="img" aria-label={`${RANK[card % 13]}${SUIT[suit]}`}>
      <rect x={1} y={1} width={34} height={48} rx={4} fill="#f1eadb" stroke={hot ? 'var(--you)' : '#9b917a'} strokeWidth={hot ? 2 : 1} />
      <text x={5} y={14} fontSize={11} fontWeight={700} fontFamily="var(--font-mono)" fill={red ? '#c0392b' : '#1a150e'}>
        {RANK[card % 13]}
      </text>
      <text x={18} y={36} textAnchor="middle" fontSize={18} fill={red ? '#c0392b' : '#1a150e'}>
        {SUIT[suit]}
      </text>
    </svg>
  );
}

function Ball({ color }: { color: string }) {
  const fill = { red: '#d24b3e', blue: '#4b7bd2', gold: '#e3b64e', silver: '#b9bcc2' }[color] ?? color;
  return <span className="inline-block h-4 w-4 rounded-full border border-black/40" style={{ background: `radial-gradient(circle at 35% 30%, #fff8, ${fill} 55%)` }} />;
}

/** Static scene for a prompt. */
export function Scene({ ill }: { ill: Illustration }) {
  switch (ill.kind) {
    case 'dice':
      return (
        <div className="flex flex-wrap justify-center gap-2">
          {Array.from({ length: Math.min(ill.count, 6) }, (_, i) => (
            <Die key={i} sides={ill.sides ?? 6} face={ill.faces?.[i]} hot={ill.faces?.[i] !== undefined} />
          ))}
        </div>
      );
    case 'coins':
      return (
        <div className="flex flex-wrap justify-center gap-1.5">
          {Array.from({ length: Math.min(ill.count, 8) }, (_, i) => (
            <Coin key={i} heads={ill.pattern ? ill.pattern[i] === 'H' : undefined} />
          ))}
        </div>
      );
    case 'cards':
      return (
        <div className="flex justify-center -space-x-3">
          {Array.from({ length: Math.min(ill.count, 6) }, (_, i) => (
            <PlayingCard key={i} className="drop-shadow" card={i === 0 && ill.highlight === 'ace' ? 0 : i === 0 && ill.highlight === 'heart' ? 13 + 6 : undefined} />
          ))}
        </div>
      );
    case 'urn':
      return (
        <svg width={120} height={80} viewBox="0 0 120 80" role="img" aria-label="Bag of marbles">
          <path d="M20 20 Q10 75 60 76 Q110 75 100 20 Z" fill="#2a2319" stroke="var(--line)" strokeWidth={2} />
          <path d="M30 20 Q60 8 90 20" stroke="var(--dim)" strokeWidth={2} fill="none" />
          {ill.balls
            .flatMap((b) => Array(b.n).fill(b.color) as string[])
            .slice(0, 16)
            .map((c, i) => (
              <circle
                key={i}
                cx={32 + (i % 6) * 11 + (Math.floor(i / 6) % 2) * 5}
                cy={66 - Math.floor(i / 6) * 11}
                r={5}
                fill={{ red: '#d24b3e', blue: '#4b7bd2', gold: '#e3b64e', silver: '#b9bcc2' }[c]}
              />
            ))}
        </svg>
      );
    case 'doors':
      return (
        <div className="flex justify-center gap-1.5">
          {Array.from({ length: ill.n }, (_, i) => {
            const open = i > 0 && i <= ill.open;
            return (
              <svg key={i} width={26} height={40} viewBox="0 0 26 40" role="img" aria-label={open ? 'Open door, empty' : i === 0 ? 'Your door' : 'Closed door'}>
                <rect x={1} y={1} width={24} height={38} rx={2} fill={open ? '#0a0806' : '#4a3a26'} stroke={i === 0 ? 'var(--you)' : 'var(--line)'} strokeWidth={i === 0 ? 2 : 1} />
                {!open && <circle cx={19} cy={21} r={1.6} fill="var(--you)" />}
                {open && <text x={13} y={25} textAnchor="middle" fontSize={10} fill="var(--dim)">∅</text>}
              </svg>
            );
          })}
        </div>
      );
    case 'people':
      return (
        <div className="flex flex-wrap justify-center gap-1" aria-label={`${ill.n} ${ill.label ?? 'people'}`}>
          {Array.from({ length: Math.min(ill.n, 24) }, (_, i) => (
            <svg key={i} width={14} height={20} viewBox="0 0 14 20" aria-hidden>
              <circle cx={7} cy={5} r={4} fill="var(--dim)" />
              <path d="M1 19 Q1 10 7 10 Q13 10 13 19 Z" fill="var(--dim)" />
            </svg>
          ))}
          {ill.n > 24 && <span className="num self-end text-xs text-dim">+{ill.n - 24}</span>}
        </div>
      );
    case 'bus': {
      const total = ill.gaps.reduce((a, b) => a + b, 0);
      let x = 0;
      return (
        <svg width="100%" style={{ maxWidth: 260 }} viewBox="0 0 260 40" role="img" aria-label={`Bus gaps ${ill.gaps.join(', ')} minutes`}>
          <line x1={5} y1={24} x2={255} y2={24} stroke="var(--line)" strokeWidth={2} />
          {[...ill.gaps, ill.gaps[0]].map((g, i) => {
            const px = 5 + (x / (total + ill.gaps[0])) * 250;
            x += g;
            return (
              <g key={i}>
                <rect x={px - 7} y={14} width={14} height={10} rx={2} fill="var(--you)" />
                {i < ill.gaps.length && (
                  <text x={px + (g / (total + ill.gaps[0])) * 125} y={38} textAnchor="middle" fontSize={9} fill="var(--dim)" fontFamily="var(--font-mono)">
                    {g}m
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      );
    }
    case 'stick':
      return (
        <svg width="100%" style={{ maxWidth: 240 }} viewBox="0 0 240 30" role="img" aria-label="Stick">
          <rect x={10} y={11} width={220} height={8} rx={3} fill="#a07c4a" />
          {Array.from({ length: ill.marks ?? 0 }, (_, i) => {
            const m = ill.marks ?? 0;
            const x = 10 + (220 * (i + 1)) / (m + 1) + (((i * 37) % 11) - 5) * (m > 4 ? 0.6 : 2);
            return <line key={i} x1={x} y1={5} x2={x} y2={25} stroke="var(--you)" strokeDasharray="2 2" />;
          })}
        </svg>
      );
    case 'test':
      return (
        <div className="grid grid-cols-10 gap-0.5" aria-label={`About ${(ill.prevalence * 100).toFixed(1)}% prevalence`}>
          {Array.from({ length: 50 }, (_, i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full" style={{ background: i === 0 ? 'var(--you)' : 'var(--line)' }} />
          ))}
        </div>
      );
    case 'walk':
      return (
        <div className="flex gap-0.5" aria-label={`Track from 0 to ${ill.end}, starting at ${ill.start}`}>
          {Array.from({ length: ill.end + 1 }, (_, i) => (
            <span
              key={i}
              className="num flex h-6 w-5 items-center justify-center rounded text-[9px]"
              style={{
                background: i === ill.start ? 'var(--you)' : i === 0 || i === ill.end ? 'var(--panel-2)' : 'var(--line)',
                color: i === ill.start ? '#1b1206' : 'var(--dim)',
              }}
            >
              {i === 0 || i === ill.end || i === ill.start ? i : ''}
            </span>
          ))}
        </div>
      );
    case 'boxes':
      return (
        <div className="flex flex-wrap justify-center gap-2">
          {ill.boxes.map((b, i) => (
            <div key={i} className="flex gap-0.5 rounded-md border border-line bg-panel-2 p-1.5">
              {b.split('').map((c, j) => (
                <Ball key={j} color={c === 'G' ? 'gold' : 'silver'} />
              ))}
            </div>
          ))}
        </div>
      );
    case 'wheel': {
      const n = ill.red + ill.black + ill.green;
      return (
        <svg width={80} height={80} viewBox="-40 -40 80 80" role="img" aria-label="Roulette wheel">
          {Array.from({ length: n }, (_, i) => {
            const a0 = (i / n) * 2 * Math.PI;
            const a1 = ((i + 1) / n) * 2 * Math.PI;
            const color = i >= ill.red + ill.black ? '#2e8b57' : i % 2 ? '#1a1a1a' : '#b8332a';
            return <path key={i} d={`M0 0 L ${36 * Math.sin(a0)} ${-36 * Math.cos(a0)} A 36 36 0 0 1 ${36 * Math.sin(a1)} ${-36 * Math.cos(a1)} Z`} fill={color} />;
          })}
          <circle r={14} fill="#2a2319" stroke="var(--you)" />
        </svg>
      );
    }
  }
}
