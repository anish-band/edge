import { fmtNum } from '../engine/math';
import { useStats } from '../lib/crowd';

/** The crowd's guesses (magenta) with yours (amber) and the truth (cyan). Hidden when there's no backend. */
export function CrowdPanel({ day, round, isProb, guess, trap }: { day: string | null; round: number; isProb: boolean; guess: number; trap?: boolean }) {
  const stats = useStats(day, round);
  if (!stats || stats.count < 1) return null;
  const { lo, hi, counts } = stats.histogram;
  const max = Math.max(...counts, 1);
  const X = (v: number) => `${((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1)) * 100}%`;
  const fmt = (v: number) => (isProb ? `${Math.round(v * 100)}%` : fmtNum(v, 1));
  return (
    <section className="instrument space-y-2 p-4 pop-in" aria-label="How everyone else guessed" data-testid="crowd">
      <div className="flex items-baseline justify-between">
        <h3 className="text-xs uppercase tracking-[0.25em] text-crowd">The crowd</h3>
        <span className="num text-[11px] text-dim">{stats.count.toLocaleString()} players</span>
      </div>
      <div className="relative h-20">
        <div className="absolute inset-0 flex items-end gap-px">
          {counts.map((c, i) => (
            <div key={i} className="flex-1 rounded-t-sm" style={{ height: `${(c / max) * 100}%`, background: 'var(--crowd)', opacity: 0.75, transition: `height 500ms ${i * 15}ms` }} />
          ))}
        </div>
        {stats.truth != null && <div className="absolute inset-y-0 w-0.5" style={{ left: X(stats.truth), background: 'var(--truth)', boxShadow: '0 0 6px var(--truth)' }} />}
        <div className="absolute -inset-y-1 w-1 rounded" style={{ left: X(guess), background: 'var(--you)', boxShadow: '0 0 8px var(--you)' }} />
      </div>
      <div className="num flex justify-between text-[10px] text-dim">
        <span>{fmt(lo)}</span>
        <span>
          median <span className="text-crowd">{fmt(stats.median)}</span>
        </span>
        <span>{fmt(hi)}</span>
      </div>
      <p className="text-center text-sm">
        {trap && stats.fellPct != null ? (
          <>
            <span className="num text-trap">{Math.round(stats.fellPct)}%</span> of players walked into this one.
          </>
        ) : stats.percentile != null ? (
          <>
            You beat <span className="num text-you">{Math.round(stats.percentile)}%</span> of players
            {stats.withinPct != null && (
              <span className="text-dim">
                {' '}
                · {Math.round(stats.withinPct)}% were within {isProb ? '5 points' : '5%'}
              </span>
            )}
          </>
        ) : null}
      </p>
    </section>
  );
}
