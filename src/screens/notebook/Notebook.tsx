import { useEffect, useState } from 'react';
import { CONCEPT_INFO } from '../../engine/concepts';
import { mastery } from '../../engine/elo';
import { CONCEPTS, type Concept } from '../../engine/types';
import { navigate } from '../../lib/router';
import { calibrationBias, useProgress } from '../../store/progress';
import { ConceptVisual } from './visuals';

function biasLine(bias: number): string {
  const pct = Math.round(Math.abs(bias) * 100);
  if (pct < 5) return 'Well calibrated: no consistent lean either way.';
  return bias > 0 ? `You tend to overestimate by ${pct}%.` : `You tend to underestimate by ${pct}%.`;
}

function Card({ c, fresh }: { c: Concept; fresh: boolean }) {
  const [open, setOpen] = useState(fresh);
  const rating = useProgress((s) => s.ratings[c]);
  const attempts = useProgress((s) => s.attempts);
  const info = CONCEPT_INFO[c];
  const m = mastery(rating);
  const cal = calibrationBias(attempts, c);
  const n = attempts.filter((a) => a.concepts.includes(c)).length;
  return (
    <article className={`instrument space-y-3 p-4 ${fresh ? 'pop-in ring-1 ring-you' : ''}`} data-testid="concept-card-unlocked" data-concept={c}>
      <button type="button" className="flex w-full items-start justify-between gap-3 text-left" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>
          <span className="block text-base font-bold">{info.title}</span>
          <span className="num text-[10px] uppercase tracking-wider text-dim">
            {c} · {n} problem{n === 1 ? '' : 's'}
          </span>
        </span>
        {fresh && <span className="rounded-full bg-you px-2 py-0.5 text-[10px] font-bold text-ink uppercase">new</span>}
      </button>
      <div>
        <div className="flex justify-between text-[10px] uppercase tracking-wider text-dim">
          <span>mastery</span>
          <span className="num">{Math.round(m * 100)}%</span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" role="meter" aria-valuenow={Math.round(m * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${info.title} mastery`}>
          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${m * 100}%`, background: 'linear-gradient(to right, var(--you), var(--truth))' }} />
        </div>
      </div>
      <p className="text-xs" style={{ color: cal ? 'var(--text)' : 'var(--dim)' }}>
        {cal ? biasLine(cal.bias) : 'Calibration shows up after three problems.'}
      </p>
      {open && (
        <div className="space-y-3 border-t border-line pt-3 pop-in">
          <p className="text-sm leading-relaxed text-dim">{info.insight}</p>
          <div className="rounded-lg bg-ink/50 p-3">
            <ConceptVisual concept={c} />
          </div>
          <button type="button" className="text-xs uppercase tracking-wider text-truth" onClick={() => navigate(c === 'kelly' ? '/practice?mode=bet' : c === 'market' || c === 'adverse-selection' ? '/practice?mode=market' : `/practice?mode=gut&concept=${c}`)}>
            Practice this →
          </button>
        </div>
      )}
    </article>
  );
}

export function Notebook() {
  const unlocked = useProgress((s) => s.unlocked);
  const [fresh] = useState(() => useProgress.getState().fresh);
  const clearFresh = useProgress((s) => s.clearFresh);
  useEffect(() => clearFresh, [clearFresh]);
  const locked = CONCEPTS.filter((c) => !unlocked.includes(c));

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate('/')}>
          ← EDGE
        </button>
        <span className="text-xs uppercase tracking-[0.25em] text-dim">notebook</span>
      </header>
      <p className="text-sm text-dim">
        {unlocked.length}/{CONCEPTS.length} ideas met. Mastery tracks how hard a problem you can usually handle; calibration tracks which way your gut leans.
      </p>
      <div className="space-y-3">
        {unlocked.map((c) => (
          <Card key={c} c={c} fresh={fresh.includes(c)} />
        ))}
      </div>
      {locked.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {locked.map((c) => (
            <div key={c} className="rounded-xl border border-dashed border-line p-3 text-center text-xs text-dim" data-testid="concept-card-locked">
              <div className="text-lg">?</div>
              Meet it in a problem to unlock
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
