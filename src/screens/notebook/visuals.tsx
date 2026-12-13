import { useMemo, useState, type ReactNode } from 'react';
import { binomPmf, fmtPct } from '../../engine/math';
import { expectedLogGrowth, kellyFraction } from '../../engine/bets';
import type { Concept } from '../../engine/types';
import { rngFrom } from '../../engine/rng';

/** Small interactive "aha" visuals, one per concept card. Each is self-contained and cheap. */

function Slider({ label, value, min, max, step = 1, onChange, fmt }: { label: string; value: number; min: number; max: number; step?: number; onChange(v: number): void; fmt?: (v: number) => string }) {
  return (
    <label className="block text-xs text-dim">
      <span className="flex justify-between">
        <span>{label}</span>
        <span className="num text-you">{fmt ? fmt(value) : value}</span>
      </span>
      <input type="range" className="prob-range !h-8" min={min} max={max} step={step} value={value} style={{ ['--fill' as string]: `${((value - min) / (max - min)) * 100}%` }} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </label>
  );
}

function Readout({ children }: { children: ReactNode }) {
  return <p className="num text-center text-sm">{children}</p>;
}

function Counting() {
  const [k, setK] = useState(7);
  const cells = [];
  let hits = 0;
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const on = a + b === k;
      if (on) hits++;
      cells.push(<span key={`${a}${b}`} className="num flex h-6 items-center justify-center rounded text-[9px]" style={{ background: on ? 'var(--you)' : 'var(--line)', color: on ? '#1b1206' : 'var(--dim)' }}>{a + b}</span>);
    }
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-0.5">{cells}</div>
      <Slider label="target sum" value={k} min={2} max={12} onChange={setK} />
      <Readout>
        P(sum = {k}) = {hits}/36 = <span className="text-truth">{fmtPct(hits / 36)}</span>
      </Readout>
    </div>
  );
}

function Complement() {
  const [n, setN] = useState(4);
  const none = (5 / 6) ** n;
  return (
    <div className="space-y-2">
      <div className="flex h-6 overflow-hidden rounded">
        <div style={{ width: `${none * 100}%`, background: 'var(--line)' }} className="num flex items-center pl-1 text-[10px] text-dim">no 6</div>
        <div style={{ width: `${(1 - none) * 100}%`, background: 'var(--truth)' }} className="num flex items-center justify-end pr-1 text-[10px] text-ink">≥1 six</div>
      </div>
      <Slider label="rolls" value={n} min={1} max={20} onChange={setN} />
      <Readout>
        1 − (5/6)<sup>{n}</sup> = <span className="text-truth">{fmtPct(1 - none)}</span>
        <span className="text-dim"> · adding would say {fmtPct(Math.min(n / 6, 9.99), 0)}</span>
      </Readout>
    </div>
  );
}

function Conditional() {
  const [mode, setMode] = useState<'any' | 'eldest'>('any');
  const fams = ['BB', 'BG', 'GB', 'GG'];
  const keep = (f: string) => (mode === 'any' ? f.includes('B') : f[0] === 'B');
  const kept = fams.filter(keep);
  return (
    <div className="space-y-2">
      <div className="flex justify-center gap-2">
        {(['any', 'eldest'] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className="rounded-full border px-3 py-1 text-xs" style={{ borderColor: mode === m ? 'var(--you)' : 'var(--line)', color: mode === m ? 'var(--you)' : 'var(--dim)' }}>
            {m === 'any' ? '"at least one boy"' : '"the eldest is a boy"'}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {fams.map((f) => (
          <span key={f} className="num rounded-md border py-2 text-center text-sm transition-opacity" style={{ opacity: keep(f) ? 1 : 0.2, borderColor: f === 'BB' && keep(f) ? 'var(--truth)' : 'var(--line)' }}>
            {f}
          </span>
        ))}
      </div>
      <Readout>
        P(two boys) = 1/{kept.length} = <span className="text-truth">{fmtPct(1 / kept.length)}</span>
      </Readout>
    </div>
  );
}

function Bayes() {
  const [prev, setPrev] = useState(2);
  const sens = 0.9;
  const fpr = 0.05;
  const N = 400;
  const sick = Math.round((N * prev) / 100);
  const tp = Math.round(sick * sens);
  const fp = Math.round((N - sick) * fpr);
  return (
    <div className="space-y-2">
      <div className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(25, 1fr)' }}>
        {Array.from({ length: N }, (_, i) => {
          const isSick = i < sick;
          const pos = isSick ? i < tp : i - sick < fp;
          return <span key={i} className="aspect-square rounded-full" style={{ background: pos ? (isSick ? 'var(--truth)' : 'var(--miss)') : isSick ? 'var(--you)' : 'var(--line)' }} />;
        })}
      </div>
      <Slider label="how common (per 100)" value={prev} min={1} max={30} onChange={setPrev} />
      <Readout>
        positives: <span className="text-truth">{tp} real</span> vs <span className="text-miss">{fp} false</span> → P(real | +) = <span className="text-truth">{fmtPct(tp / Math.max(1, tp + fp), 0)}</span>
      </Readout>
    </div>
  );
}

function Expectation() {
  const [n, setN] = useState(2);
  const probs = [1, 2, 3, 4, 5, 6].map((k) => (k / 6) ** n - ((k - 1) / 6) ** n);
  const ev = probs.reduce((s, p, i) => s + p * (i + 1), 0);
  const max = Math.max(...probs);
  return (
    <div className="space-y-2">
      <div className="flex h-20 items-end gap-1">
        {probs.map((p, i) => (
          <div key={i} className="flex flex-1 flex-col items-center gap-0.5">
            <div className="w-full rounded-t" style={{ height: `${(p / max) * 64}px`, background: 'var(--truth)', opacity: 0.7 }} />
            <span className="num text-[9px] text-dim">{i + 1}</span>
          </div>
        ))}
      </div>
      <Slider label="dice (keep the highest)" value={n} min={1} max={8} onChange={setN} />
      <Readout>
        E[max] = Σ k·P(k) = <span className="text-truth">{ev.toFixed(2)}</span>
      </Readout>
    </div>
  );
}

function Linearity() {
  const [n, setN] = useState(6);
  const p = 1 - (5 / 6) ** n;
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-6 gap-1">
        {[1, 2, 3, 4, 5, 6].map((f) => (
          <div key={f} className="flex flex-col items-center">
            <div className="flex h-14 w-full items-end rounded bg-line">
              <div className="w-full rounded" style={{ height: `${p * 100}%`, background: 'var(--truth)' }} />
            </div>
            <span className="num text-[9px] text-dim">face {f}</span>
          </div>
        ))}
      </div>
      <Slider label="rolls" value={n} min={1} max={20} onChange={setN} />
      <Readout>
        E[# faces seen] = 6 × {p.toFixed(3)} = <span className="text-truth">{(6 * p).toFixed(2)}</span>
      </Readout>
    </div>
  );
}

function Markov() {
  const [res, setRes] = useState<{ hh: number; ht: number } | null>(null);
  const run = () => {
    const rng = rngFrom('nb-markov', Date.now());
    const wait = (pat: string) => {
      let total = 0;
      for (let t = 0; t < 2000; t++) {
        let w = '';
        let n = 0;
        while (!w.endsWith(pat)) {
          w = (w + (rng() < 0.5 ? 'H' : 'T')).slice(-2);
          n++;
        }
        total += n;
      }
      return total / 2000;
    };
    setRes({ hh: wait('HH'), ht: wait('HT') });
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-center gap-2 text-xs">
        {['start', 'H', 'HH'].map((s, i) => (
          <span key={s} className="flex items-center gap-2">
            <span className="num rounded-full border border-you px-2 py-1 text-you">{s}</span>
            {i < 2 && <span className="text-dim">→</span>}
          </span>
        ))}
        <span className="text-dim">(a T sends you back to start)</span>
      </div>
      <button type="button" className="btn btn-sm w-full" onClick={run}>
        Flip 2,000 games of each
      </button>
      {res && (
        <Readout>
          avg wait for HH <span className="text-truth">{res.hh.toFixed(2)}</span> · HT <span className="text-truth">{res.ht.toFixed(2)}</span>
        </Readout>
      )}
    </div>
  );
}

function Stopping() {
  const [r, setR] = useState(2);
  const v = [3.5];
  for (let j = 1; j <= 5; j++) v.push([1, 2, 3, 4, 5, 6].reduce((s, f) => s + Math.max(f, v[j - 1]), 0) / 6);
  return (
    <div className="space-y-2">
      <ol className="num space-y-1 text-xs">
        {Array.from({ length: r + 1 }, (_, j) => r - j).map((left) => (
          <li key={left} className="flex justify-between rounded bg-ink/50 px-2 py-1">
            <span className="text-dim">{left} reroll{left === 1 ? '' : 's'} left</span>
            <span>{left === 0 ? 'keep anything' : `keep ≥ ${Math.ceil(v[left - 1] + 1e-9)}`}</span>
            <span className="text-truth">worth {v[left].toFixed(3)}</span>
          </li>
        ))}
      </ol>
      <Slider label="rerolls allowed" value={r} min={0} max={5} onChange={setR} />
    </div>
  );
}

function Distributions() {
  const [n, setN] = useState(10);
  const pmf = useMemo(() => Array.from({ length: n + 1 }, (_, k) => binomPmf(n, k, 0.5)), [n]);
  const max = Math.max(...pmf);
  const tail = pmf.reduce((s, p, k) => (k > 0.6 * n ? s + p : s), 0);
  return (
    <div className="space-y-2">
      <div className="flex h-20 items-end gap-px">
        {pmf.map((p, k) => (
          <div key={k} className="flex-1 rounded-t" style={{ height: `${(p / max) * 100}%`, background: k > 0.6 * n ? 'var(--you)' : 'var(--truth)', opacity: 0.75 }} />
        ))}
      </div>
      <Slider label="coin flips" value={n} min={4} max={100} onChange={setN} />
      <Readout>
        P(more than 60% heads) = <span className="text-you">{fmtPct(tail)}</span>
      </Readout>
    </div>
  );
}

function Kelly() {
  const [p, setP] = useState(0.55);
  const b = 1;
  const k = kellyFraction(p, b);
  const W = 260;
  const H = 90;
  const pts = Array.from({ length: 50 }, (_, i) => i / 50).map((f) => [f, expectedLogGrowth(f, p, b)] as const);
  const gMax = Math.max(...pts.map(([, g]) => g), 0.001);
  const gMin = -gMax * 2;
  const Y = (g: number) => H - ((Math.max(gMin, g) - gMin) / (gMax - gMin)) * H;
  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${W} ${H + 12}`} className="w-full">
        <line x1={0} x2={W} y1={Y(0)} y2={Y(0)} stroke="var(--line)" />
        <path d={pts.map(([f, g], i) => `${i ? 'L' : 'M'}${f * W},${Y(g)}`).join(' ')} fill="none" stroke="var(--truth)" strokeWidth={2} />
        <line x1={k * W} x2={k * W} y1={0} y2={H} stroke="var(--you)" strokeDasharray="3 3" />
        <text x={k * W + 3} y={10} fontSize={9} fill="var(--you)" fontFamily="var(--font-mono)">
          Kelly {fmtPct(k, 0)}
        </text>
        <text x={0} y={H + 10} fontSize={9} fill="var(--dim)" fontFamily="var(--font-mono)">
          0%
        </text>
        <text x={W - 70} y={H + 10} fontSize={9} fill="var(--dim)" fontFamily="var(--font-mono)">
          stake → 100%
        </text>
      </svg>
      <Slider label="win chance (even money)" value={p} min={0.4} max={0.8} step={0.01} onChange={setP} fmt={(v) => fmtPct(v, 0)} />
      <Readout>Growth peaks at Kelly and goes negative past ~2× Kelly.</Readout>
    </div>
  );
}

function Market({ adverse }: { adverse?: boolean }) {
  const [mid, setMid] = useState(9);
  const ev = 10.5;
  const w = 1;
  const bid = mid - w / 2;
  const ask = mid + w / 2;
  const fill = ev > ask ? 'bot buys at your ask' : ev < bid ? 'bot sells at your bid' : 'no informed fill';
  return (
    <div className="space-y-2">
      <div className="relative h-10 rounded bg-line">
        <div className="absolute inset-y-0 rounded" style={{ left: `${((bid - 3) / 15) * 100}%`, width: `${(w / 15) * 100}%`, background: 'var(--you)', opacity: 0.6 }} />
        <div className="absolute inset-y-0 w-0.5" style={{ left: `${((ev - 3) / 15) * 100}%`, background: 'var(--truth)' }} />
        <span className="num absolute -top-4 text-[9px] text-truth" style={{ left: `${((ev - 3) / 15) * 100}%` }}>
          EV
        </span>
      </div>
      <Slider label="your quote's centre (sum of 3 dice)" value={mid} min={4} max={17} step={0.5} onChange={setMid} />
      <Readout>
        <span style={{ color: fill.startsWith('no') ? 'var(--great)' : 'var(--trap)' }}>{fill}</span>
        {adverse && !fill.startsWith('no') && <span className="text-dim"> · that fill is the evidence you were wrong</span>}
      </Readout>
    </div>
  );
}

export function ConceptVisual({ concept }: { concept: Concept }) {
  switch (concept) {
    case 'counting':
      return <Counting />;
    case 'complement':
      return <Complement />;
    case 'conditional':
      return <Conditional />;
    case 'bayes':
      return <Bayes />;
    case 'expectation':
      return <Expectation />;
    case 'linearity':
      return <Linearity />;
    case 'markov':
      return <Markov />;
    case 'stopping':
      return <Stopping />;
    case 'distributions':
      return <Distributions />;
    case 'kelly':
      return <Kelly />;
    case 'market':
      return <Market />;
    case 'adverse-selection':
      return <Market adverse />;
  }
}
