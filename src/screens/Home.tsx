import { lazy, useState } from 'react';
import { dayIndex, todayKey } from '../engine/dates';
import { navigate } from '../lib/router';
import { edgeOf, useDaily } from '../store/daily';
import { useSettings } from '../store/settings';
import { liveStreak, useStreak } from '../store/streak';
import { Button, Pips, Toggle } from '../ui/controls';
import { ROUND_PIPS } from '../ui/pips';
import { bandColor } from '../lib/format';

const Daily = lazy(() => import('./Daily').then((m) => ({ default: m.Daily })));

export function Home() {
  const today = todayKey();
  const run = useDaily((s) => s.runs[today]);
  const { colorblind, sound, seenIntro, set } = useSettings();
  const streak = useStreak();
  const live = liveStreak(streak, dayIndex(today));

  // First visit: straight into round 1. The first round is the tutorial. Decided once, on mount.
  const [firstVisit] = useState(() => !seenIntro && !run);
  if (firstVisit) return <Daily />;

  const puzzleNumber = dayIndex(today) + 1;
  const played = run?.rounds.length ?? 0;
  const finished = run?.finished;

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col gap-5 px-4 py-8">
      <header className="text-center">
        <h1 className="text-6xl font-bold tracking-[0.3em] text-you" style={{ textShadow: '0 0 24px color-mix(in oklab, var(--you) 45%, transparent)' }}>
          EDGE
        </h1>
        <p className="mt-1 text-sm text-dim">a daily game for probability gut-feel</p>
      </header>

      <div className="flex items-center justify-center gap-4 text-sm">
        <span>
          🔥 <span className="num text-you">{live}</span> <span className="text-dim">day streak</span>
        </span>
        {streak.freezes > 0 && <span className="text-dim" title="Rest days banked">☕ {streak.freezes}</span>}
      </div>

      <section className="instrument space-y-4 p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Today's Daily</h2>
          <span className="num text-xs text-dim">
            #{puzzleNumber} · {today}
          </span>
        </div>
        <div className="flex justify-center">
          <Pips
            pips={ROUND_PIPS.map((p, i) => ({
              ...p,
              state: i < played ? 'done' : i === played && !finished ? 'current' : 'todo',
              result: run?.rounds[i] ? bandColor(run.rounds[i].basePoints) : undefined,
            }))}
          />
        </div>
        <p className="text-center text-xs text-dim">Five rounds, about four minutes. Warm-up → hard → a trap.</p>
        <Button variant="primary" className="w-full" onClick={() => navigate('/daily')} data-testid="play-daily">
          {finished ? `Done · ${edgeOf(run.rounds)} bps · results` : played > 0 ? `Continue · round ${played + 1}/5` : 'Play'}
        </Button>
      </section>

      <div className="grid grid-cols-3 gap-3">
        <Button onClick={() => navigate('/practice')}>Practice</Button>
        <Button onClick={() => navigate('/notebook')}>Notebook</Button>
        <Button onClick={() => navigate('/archive')}>Archive</Button>
      </div>

      <section className="instrument px-4 py-2">
        <Toggle label="Colourblind / high contrast" on={colorblind} onChange={(v) => set({ colorblind: v })} />
        <Toggle label="Sound" on={sound} onChange={(v) => set({ sound: v })} />
      </section>

      <footer className="mt-auto text-center text-[11px] text-dim">No accounts. No ads. Every answer is computed, then checked by simulation.</footer>
    </div>
  );
}
