import { useEffect, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { buzz } from '../lib/haptics';
import { fmtPctSeg } from '../lib/format';
import { SevenSeg } from './SevenSeg';

/* ---------------- Button ---------------- */

type Variant = 'primary' | 'truth' | 'ghost' | 'default';

export function Button({
  variant = 'default',
  size,
  className = '',
  onClick,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' }) {
  const cls = ['btn', variant !== 'default' && `btn-${variant}`, size === 'sm' && 'btn-sm', className].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      className={cls}
      onClick={(e) => {
        buzz(8);
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ---------------- Probability slider ---------------- */

export interface Marker {
  value: number;
  color: string;
  label: string;
}

export function ProbSlider({
  value,
  onChange,
  disabled,
  markers = [],
}: {
  value: number;
  onChange(v: number): void;
  disabled?: boolean;
  markers?: Marker[];
}) {
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const pct = Math.round(value * 1000) / 10;
  const set = (v: number) => onChange(Math.max(0, Math.min(1, Math.round(v * 1000) / 1000)));

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-center gap-3">
        <Button size="sm" variant="ghost" aria-label="Decrease by 1%" disabled={disabled} onClick={() => set(value - 0.01)}>
          −
        </Button>
        {typing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = parseFloat(draft);
              if (Number.isFinite(n)) set(n / 100);
              setTyping(false);
            }}
          >
            <input
              autoFocus
              inputMode="decimal"
              aria-label="Probability in percent"
              className="num w-36 rounded-lg border border-line bg-ink px-3 py-2 text-center text-4xl text-you outline-none focus:border-you"
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
              onBlur={() => {
                const n = parseFloat(draft);
                if (Number.isFinite(n)) set(n / 100);
                setTyping(false);
              }}
            />
          </form>
        ) : (
          <button
            type="button"
            className="rounded-lg px-2 py-1 focus-visible:outline-2 focus-visible:outline-truth"
            aria-label={`Your answer: ${pct}%. Tap to type.`}
            disabled={disabled}
            onClick={() => {
              setDraft(String(pct));
              setTyping(true);
            }}
          >
            <SevenSeg value={fmtPctSeg(value)} size={56} />
          </button>
        )}
        <Button size="sm" variant="ghost" aria-label="Increase by 1%" disabled={disabled} onClick={() => set(value + 0.01)}>
          +
        </Button>
      </div>
      <div className="relative mt-1">
        <input
          type="range"
          className="prob-range"
          min={0}
          max={1000}
          step={5}
          value={Math.round(value * 1000)}
          disabled={disabled}
          aria-label="Probability"
          style={{ ['--fill' as string]: `${value * 100}%` }}
          onChange={(e) => set(Number(e.target.value) / 1000)}
        />
        {markers.map((m, i) => (
          <div
            key={m.label}
            className="pointer-events-none absolute flex -translate-x-1/2 flex-col items-center pop-in"
            style={{ left: `calc(17px + (100% - 34px) * ${m.value})`, top: i % 2 ? 38 : -4, flexDirection: i % 2 ? 'column-reverse' : 'column' }}
          >
            <span className="num text-[10px] leading-none" style={{ color: m.color }}>
              {m.label}
            </span>
            <span className="h-6 w-0.5 rounded" style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
          </div>
        ))}
        <div className="num flex justify-between px-1 text-[10px] text-dim">
          <span>0%</span>
          <span>25</span>
          <span>50</span>
          <span>75</span>
          <span>100%</span>
        </div>
      </div>
    </div>
  );
}

/* ---------------- EV input ---------------- */

function niceStep(lo: number, hi: number): number {
  const span = hi - lo;
  if (span <= 12) return 0.1;
  if (span <= 60) return 0.5;
  if (span <= 300) return 1;
  return 10 ** Math.floor(Math.log10(span / 100));
}

export function EvInput({
  value,
  onChange,
  range,
  unit,
  disabled,
}: {
  value: number;
  onChange(v: number): void;
  range: [number, number];
  unit?: string;
  disabled?: boolean;
}) {
  const [lo, hi] = range;
  const step = niceStep(lo, hi);
  const logScale = lo > 0 && hi / lo > 30;
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const repeat = useRef<number | null>(null);
  const valRef = useRef(value);
  useEffect(() => {
    valRef.current = value;
  }, [value]);

  const clampV = (v: number) => {
    const r = Math.round(v / step) * step;
    return Math.max(lo, Math.min(hi, Number(r.toFixed(6))));
  };
  const toSlider = (v: number) => (logScale ? Math.log(v / lo) / Math.log(hi / lo) : (v - lo) / (hi - lo));
  const fromSlider = (t: number) => (logScale ? lo * (hi / lo) ** t : lo + t * (hi - lo));

  const startNudge = (dir: 1 | -1) => {
    onChange(clampV(valRef.current + dir * step));
    let delay = 350;
    const tick = () => {
      onChange(clampV(valRef.current + dir * step));
      delay = Math.max(40, delay * 0.8);
      repeat.current = window.setTimeout(tick, delay);
    };
    repeat.current = window.setTimeout(tick, delay);
  };
  const stopNudge = () => {
    if (repeat.current) window.clearTimeout(repeat.current);
    repeat.current = null;
  };
  useEffect(() => stopNudge, []);

  const digits = step < 1 ? (step < 0.5 ? 1 : 1) : 0;
  const shown = value.toFixed(digits);

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-label={`Decrease by ${step}`}
          disabled={disabled}
          onPointerDown={() => startNudge(-1)}
          onPointerUp={stopNudge}
          onPointerLeave={stopNudge}
          onKeyDown={(e) => e.key === 'Enter' && onChange(clampV(value - step))}
        >
          −
        </button>
        {typing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = parseFloat(draft);
              if (Number.isFinite(n)) onChange(Math.max(lo, Math.min(hi, n)));
              setTyping(false);
            }}
          >
            <input
              autoFocus
              inputMode="decimal"
              aria-label="Your estimate"
              className="num w-36 rounded-lg border border-line bg-ink px-3 py-2 text-center text-4xl text-you outline-none focus:border-you"
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
              onBlur={() => {
                const n = parseFloat(draft);
                if (Number.isFinite(n)) onChange(Math.max(lo, Math.min(hi, n)));
                setTyping(false);
              }}
            />
          </form>
        ) : (
          <button
            type="button"
            className="flex items-end gap-1 rounded-lg px-2 py-1"
            aria-label={`Your answer: ${shown}${unit ? ' ' + unit : ''}. Tap to type.`}
            disabled={disabled}
            onClick={() => {
              setDraft(shown);
              setTyping(true);
            }}
          >
            {unit === '$' && <span className="num mb-2 text-xl text-you">$</span>}
            <SevenSeg value={shown} size={56} />
            {unit && unit !== '$' && <span className="num mb-1 text-xs text-dim">{unit}</span>}
          </button>
        )}
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-label={`Increase by ${step}`}
          disabled={disabled}
          onPointerDown={() => startNudge(1)}
          onPointerUp={stopNudge}
          onPointerLeave={stopNudge}
          onKeyDown={(e) => e.key === 'Enter' && onChange(clampV(value + step))}
        >
          +
        </button>
      </div>
      <input
        type="range"
        className="prob-range mt-1"
        min={0}
        max={1000}
        value={Math.round(toSlider(Math.max(lo, value)) * 1000)}
        disabled={disabled}
        aria-label="Estimate"
        style={{ ['--fill' as string]: `${toSlider(Math.max(lo, value)) * 100}%` }}
        onChange={(e) => onChange(clampV(fromSlider(Number(e.target.value) / 1000)))}
      />
      <div className="num flex justify-between px-1 text-[10px] text-dim">
        <span>{lo}</span>
        {logScale && <span>log scale</span>}
        <span>{hi}</span>
      </div>
    </div>
  );
}

/* ---------------- Dual-handle bid/ask slider ---------------- */

export function RangeSlider({
  min,
  max,
  step,
  bid,
  ask,
  maxWidth,
  onChange,
  disabled,
  overlay,
}: {
  min: number;
  max: number;
  step: number;
  bid: number;
  ask: number;
  maxWidth: number;
  onChange(bid: number, ask: number): void;
  disabled?: boolean;
  overlay?: ReactNode;
}) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ which: 'bid' | 'ask' | 'band'; start: number; bid: number; ask: number } | null>(null);
  const toPct = (v: number) => ((v - min) / (max - min)) * 100;
  const snap = (v: number) => Math.round(v / step) * step;

  const valueAt = (clientX: number) => {
    const r = track.current!.getBoundingClientRect();
    return min + ((clientX - r.left) / r.width) * (max - min);
  };

  const update = (which: 'bid' | 'ask' | 'band', v: number) => {
    let b = bid;
    let a = ask;
    if (which === 'bid') {
      b = Math.max(min, Math.min(snap(v), max - step));
      if (a < b + step) a = b + step;
      if (a - b > maxWidth) a = b + maxWidth;
    } else if (which === 'ask') {
      a = Math.min(max, Math.max(snap(v), min + step));
      if (b > a - step) b = a - step;
      if (a - b > maxWidth) b = a - maxWidth;
    }
    onChange(Number(b.toFixed(4)), Number(Math.min(max, a).toFixed(4)));
  };

  const onDown = (e: PointerEvent) => {
    if (disabled) return;
    const v = valueAt(e.clientX);
    let which: 'bid' | 'ask' | 'band';
    if (v > bid && v < ask && ask - bid > step * 2 && Math.abs(v - bid) > (max - min) * 0.04 && Math.abs(v - ask) > (max - min) * 0.04) which = 'band';
    else which = Math.abs(v - bid) <= Math.abs(v - ask) ? 'bid' : 'ask';
    if (v < bid) which = 'bid';
    if (v > ask) which = 'ask';
    drag.current = { which, start: v, bid, ask };
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (which !== 'band') update(which, v);
  };
  const onMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const v = valueAt(e.clientX);
    if (d.which === 'band') {
      const w = d.ask - d.bid;
      let nb = snap(d.bid + (v - d.start));
      nb = Math.max(min, Math.min(max - w, nb));
      onChange(Number(nb.toFixed(4)), Number((nb + w).toFixed(4)));
    } else update(d.which, v);
  };
  const onUp = () => {
    drag.current = null;
  };

  const key = (which: 'bid' | 'ask') => (e: KeyboardEvent) => {
    const v = which === 'bid' ? bid : ask;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') update(which, v - step);
    else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') update(which, v + step);
    else return;
    e.preventDefault();
  };

  return (
    <div className="w-full select-none">
      <div
        ref={track}
        className="relative h-16 touch-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {overlay}
        <div className="absolute inset-x-0 top-1/2 h-2.5 -translate-y-1/2 rounded-full bg-line shadow-inner" />
        <div
          className="absolute top-1/2 h-2.5 -translate-y-1/2 rounded-full"
          style={{ left: `${toPct(bid)}%`, width: `${toPct(ask) - toPct(bid)}%`, background: 'var(--you)', boxShadow: 'var(--glow)' }}
        />
        {(['bid', 'ask'] as const).map((w) => (
          <div
            key={w}
            role="slider"
            tabIndex={disabled ? -1 : 0}
            aria-label={w === 'bid' ? 'Bid' : 'Ask'}
            aria-valuemin={min}
            aria-valuemax={max}
            aria-valuenow={w === 'bid' ? bid : ask}
            onKeyDown={key(w)}
            className="absolute top-1/2 flex h-9 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border-2 border-you bg-panel-2 shadow-[0_4px_0_#050403] focus-visible:outline-2 focus-visible:outline-truth"
            style={{ left: `${toPct(w === 'bid' ? bid : ask)}%` }}
          >
            <span className="num text-[9px] font-bold text-you">{w === 'bid' ? 'B' : 'A'}</span>
          </div>
        ))}
      </div>
      <div className="num flex justify-between px-1 text-[10px] text-dim">
        <span>{min}</span>
        <span>max width {maxWidth}</span>
        <span>{max}</span>
      </div>
    </div>
  );
}

/* ---------------- Difficulty pips ---------------- */

export interface PipInfo {
  label: string;
  color: string;
  state: 'done' | 'current' | 'todo';
  result?: string; // colour of the result band when done
}

export function Pips({ pips }: { pips: PipInfo[] }) {
  return (
    <ol className="flex items-end gap-2" aria-label="Today's rounds">
      {pips.map((p, i) => (
        <li key={i} className="flex flex-col items-center gap-1" aria-current={p.state === 'current' ? 'step' : undefined}>
          <span
            className="block h-3 w-8 rounded-sm transition-all duration-300"
            style={{
              background: p.state === 'done' ? (p.result ?? p.color) : p.state === 'current' ? p.color : 'transparent',
              border: `1.5px solid ${p.color}`,
              boxShadow: p.state === 'current' ? `0 0 10px ${p.color}` : undefined,
              opacity: p.state === 'todo' ? 0.55 : 1,
            }}
          />
          <span className="text-[9px] uppercase tracking-wider text-dim">{p.label}</span>
        </li>
      ))}
    </ol>
  );
}



/* ---------------- Toggle ---------------- */

export function Toggle({ on, onChange, label }: { on: boolean; onChange(v: boolean): void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        onClick={() => onChange(!on)}
        className="relative h-7 w-12 rounded-full border border-line transition-colors"
        style={{ background: on ? 'var(--you)' : 'var(--panel-2)' }}
      >
        <span
          className="absolute top-0.5 h-5.5 w-5.5 rounded-full bg-text shadow transition-all"
          style={{ left: on ? 'calc(100% - 1.5rem)' : '0.15rem', width: '1.35rem', height: '1.35rem' }}
        />
      </button>
    </label>
  );
}
