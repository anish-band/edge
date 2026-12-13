import { useEffect, useMemo, useState } from 'react';
import type { Step } from '../../engine/types';
import type { Tok, Trial } from './logic';
import { fmtNum } from '../../engine/math';
import { Coin, Die, PlayingCard } from '../../ui/illustrations';
import { Rich, Tex } from '../../ui/Tex';

/* ---------------- Visible trials ---------------- */

function MiniTok({ tok }: { tok: Tok }) {
  switch (tok.k) {
    case 'die':
      return <Die face={tok.sides === 6 ? tok.face : tok.face} sides={tok.sides} size={15} />;
    case 'coin':
      return <Coin heads={tok.h} size={14} />;
    case 'card':
      return <PlayingCard card={tok.c} size={19} />;
    case 'tok':
      return <span className="num max-w-[64px] truncate text-[9px] text-dim">{tok.label}</span>;
  }
}

export function TrialStrip({ trials, shown, isProb }: { trials: Trial[]; shown: number; isProb: boolean }) {
  const visible = trials.slice(0, shown);
  const tally = isProb
    ? `${visible.filter((t) => t.value === 1).length}/${visible.length} hits`
    : visible.length
      ? `avg ${fmtNum(visible.reduce((a, t) => a + t.value, 0) / visible.length, 2)}`
      : '';
  return (
    <div>
      <div className="grid grid-cols-4 gap-1">
        {trials.map((t, i) => (
          <div
            key={i}
            className="flex h-9 items-center justify-between gap-0.5 overflow-hidden rounded-md border px-1 transition-opacity"
            style={{
              opacity: i < shown ? 1 : 0.15,
              borderColor: i < shown && isProb && t.value === 1 ? 'var(--truth)' : 'var(--line)',
              background: 'var(--ink)',
            }}
          >
            {i < shown ? (
              <>
                <span className="flex items-center gap-0.5 overflow-hidden tumble">
                  {t.total > t.tokens.length && <span className="text-[9px] text-dim">…</span>}
                  {t.tokens.map((tok, j) => (
                    <MiniTok key={j} tok={tok} />
                  ))}
                </span>
                <span className="num shrink-0 text-[10px] font-bold" style={{ color: isProb ? (t.value ? 'var(--truth)' : 'var(--dim)') : 'var(--truth)' }}>
                  {isProb ? (t.value ? '✓' : '·') : fmtNum(t.value, 1)}
                </span>
              </>
            ) : null}
          </div>
        ))}
      </div>
      <p className="num mt-1 text-right text-[11px] text-truth">{tally}</p>
    </div>
  );
}

/* ---------------- Gut bonus bar ---------------- */

export function BonusBar({ seconds, running, onExpire }: { seconds: number; running: boolean; onExpire(): void }) {
  const [started, setStarted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setStarted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(() => {
    if (!running) return;
    const t = window.setTimeout(onExpire, seconds * 1000);
    return () => window.clearTimeout(t);
  }, [running, seconds, onExpire]);
  return (
    <div className="flex items-center gap-2" aria-label={`Gut bonus: commit within ${seconds} seconds for ×1.2`}>
      <span className="num text-[10px] uppercase tracking-wider text-you">×1.2 gut bonus</span>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-you"
          style={{
            width: started && running ? '0%' : running ? '100%' : '0%',
            transition: running ? `width ${seconds}s linear` : 'none',
            boxShadow: 'var(--glow)',
          }}
        />
      </div>
    </div>
  );
}

/* ---------------- Why panel ---------------- */

export function WhyPanel({ steps, insight, fallacy, answer }: { steps: Step[]; insight: string; fallacy?: string; answer?: string }) {
  const [full, setFull] = useState(false);
  const keyIdx = Math.max(0, steps.findIndex((s) => s.key));
  const brief = useMemo(() => {
    const idx = new Set([keyIdx, steps.length - 1]);
    return steps.map((s, i) => ({ s, i })).filter(({ i }) => idx.has(i));
  }, [steps, keyIdx]);
  const list = full ? steps.map((s, i) => ({ s, i })) : brief;
  const hidden = steps.length - brief.length;

  return (
    <section className="instrument space-y-3 p-4 pop-in" aria-label="Why">
      <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Why</h3>
      {fallacy && (
        <p className="rounded-md border border-trap/50 bg-trap/10 px-3 py-2 text-sm text-trap">
          <span className="font-bold">The trap:</span> {fallacy}
        </p>
      )}
      <ol className="space-y-2.5">
        {list.map(({ s, i }) => (
          <li
            key={i}
            className="border-l-2 pl-3 text-sm leading-relaxed"
            style={{ borderColor: s.key ? 'var(--you)' : 'var(--line)', color: s.key ? 'var(--text)' : 'color-mix(in oklab, var(--text) 80%, var(--dim))' }}
          >
            <Rich text={s.text} />
            {s.tex && <Tex tex={s.tex} display className="mt-1 text-[0.95em]" />}
          </li>
        ))}
      </ol>
      {answer && (
        <p className="num flex items-center justify-between rounded-md bg-truth/10 px-3 py-2 text-sm">
          <span className="text-dim">answer</span>
          <span className="text-truth">{answer}</span>
        </p>
      )}
      {hidden > 0 && (
        <button type="button" className="text-xs uppercase tracking-wider text-truth underline-offset-4 hover:underline" onClick={() => setFull((f) => !f)}>
          {full ? 'Show less' : `Show full derivation (+${hidden})`}
        </button>
      )}
      <p className="border-t border-line pt-3 text-sm text-dim">
        <span className="text-you">Takeaway · </span>
        {insight}
      </p>
    </section>
  );
}
