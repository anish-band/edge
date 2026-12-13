import { dateKeyFromIndex, dayIndex, todayKey } from '../engine/daily';
import { bandColor } from '../lib/format';
import { navigate } from '../lib/router';
import { edgeOf, useDaily } from '../store/daily';

export function Archive() {
  const runs = useDaily((s) => s.runs);
  const today = dayIndex(todayKey());
  const days = Array.from({ length: Math.max(0, today) }, (_, i) => today - 1 - i);
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate('/')}>
          ← EDGE
        </button>
        <span className="text-xs uppercase tracking-[0.25em] text-dim">archive</span>
      </header>
      <p className="text-sm text-dim">Replay any past Daily. No streak effect, no crowd submission.</p>
      {days.length === 0 && <p className="text-sm text-dim">Nothing here yet. Today is puzzle #1.</p>}
      <ul className="space-y-1.5">
        {days.map((d) => {
          const key = dateKeyFromIndex(d);
          const run = runs[key];
          const edge = run?.finished ? edgeOf(run.rounds) : null;
          return (
            <li key={d}>
              <button
                type="button"
                className="instrument flex w-full items-center justify-between px-4 py-3 text-left text-sm active:translate-y-0.5"
                onClick={() => navigate(`/daily?date=${key}`)}
              >
                <span>
                  <span className="num text-you">#{d + 1}</span> <span className="num text-dim">{key}</span>
                </span>
                {edge != null ? (
                  <span className="num" style={{ color: bandColor(edge / 5) }}>
                    {edge} bps
                  </span>
                ) : (
                  <span className="text-xs uppercase tracking-wider text-dim">play</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
