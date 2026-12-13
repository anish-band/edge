import { useEffect, useMemo, useState } from 'react';
import { dailyPuzzle, msUntilNextPuzzle, todayKey } from '../engine/daily';
import { getTemplate } from '../engine/templates';
import { bandColor, fmtCountdown } from '../lib/format';
import { navigate } from '../lib/router';
import { downloadCard, shareResult, shareText, type CardInput } from '../lib/share';
import { useCrowd } from '../lib/crowd';
import { buzz } from '../lib/haptics';
import { sound } from '../lib/sound';
import { edgeOf, useDaily, type RoundRecord } from '../store/daily';
import { useSettings } from '../store/settings';
import { liveStreak, useStreak } from '../store/streak';
import { Button } from '../ui/controls';
import { Meter } from '../ui/Meter';
import { ROUND_PIPS } from '../ui/pips';
import { dayIndex } from '../engine/daily';

const NAMES = ['Warm-up', 'Medium', 'Bet Sizing', 'Market', 'The Trap'];

function Countdown() {
  const [ms, setMs] = useState(() => msUntilNextPuzzle());
  useEffect(() => {
    const id = window.setInterval(() => setMs(msUntilNextPuzzle()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <p className="text-center text-sm text-dim">
      Next puzzle in <span className="num text-text">{fmtCountdown(ms)}</span>
    </p>
  );
}

export function DailyEnd({ dateKey, number, rounds, archive }: { dateKey: string; number: number; rounds: RoundRecord[]; archive: boolean }) {
  const edge = edgeOf(rounds);
  const colorblind = useSettings((s) => s.colorblind);
  const streak = useStreak();
  const runsCount = useDaily((s) => Object.values(s.runs).filter((r) => r.finished).length);
  const isToday = dateKey === todayKey();
  const crowd = useCrowd(archive ? null : dateKey, rounds);
  const [toast, setToast] = useState<string | null>(null);
  const puzzle = useMemo(() => dailyPuzzle(dateKey), [dateKey]);

  // Extend the streak exactly once, only for today's puzzle.
  useEffect(() => {
    if (!archive && isToday) streak.complete(dateKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [archive, isToday, dateKey]);
  useEffect(() => {
    sound.finale(edge);
    buzz([20, 60, 20, 60, 40]);
    // Once per end screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const update = streak.lastUpdate;
  const shownStreak = archive ? liveStreak(streak, dayIndex(todayKey())) : streak.current;

  const percentile = crowd?.percentile ?? null;
  const trap = rounds[4];
  const trapPct = crowd?.trapFellPct ?? null;

  const brags: string[] = [];
  if (rounds[2]?.beatKelly) brags.push('You beat the Kelly bot.');
  rounds.forEach((r, i) => {
    if (r.within1 && i !== 4) brags.push('Within 1% of the truth.');
  });
  if (trap && !trap.fell && trap.basePoints >= 60) brags.push(trapPct != null ? `You dodged a trap ${Math.round(trapPct)}% of players fell for.` : 'You dodged the trap.');
  if (rounds[2]?.allInBrokeAt) brags.push(`The all-in bot went broke on bet ${rounds[2].allInBrokeAt}.`);
  const uniqueBrags = [...new Set(brags)];

  const card: CardInput = { number, dateKey, edge, rounds, percentile, streak: shownStreak };
  const text = (brag?: string) => shareText({ number, edge, rounds, percentile, streak: shownStreak, colorblind, brag });

  const share = async (brag?: string) => {
    const r = await shareResult(text(brag), card);
    setToast(r === 'copied' ? 'Copied to clipboard.' : r === 'shared' ? 'Shared.' : r === 'failed' ? "Couldn't share. Copy it from below." : null);
    crowd?.trackShare();
  };

  // Weakest round → targeted practice.
  const weakest = rounds.reduce((w, r, i) => (r.basePoints < rounds[w].basePoints ? i : w), 0);
  const weakRound = puzzle.rounds[weakest];
  const practiceHref =
    weakRound.mode === 'gut'
      ? `/practice?mode=gut&concept=${getTemplate(weakRound.templateId).concepts[0]}`
      : `/practice?mode=${weakRound.mode}`;

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5" data-testid="daily-end">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate(archive ? '/archive' : '/')}>
          ← EDGE
        </button>
        <span className="num text-xs text-dim">
          {archive ? 'archive · ' : ''}#{number} · {dateKey}
        </span>
      </header>

      <section className="instrument flex flex-col items-center gap-3 p-4 pop-in">
        <Meter value={edge} />
        {percentile != null && (
          <p className="text-lg">
            Better than <span className="num text-you">{Math.round(percentile)}%</span> of players today
          </p>
        )}
        <ul className="w-full space-y-1.5">
          {rounds.map((r, i) => (
            <li key={i} className="flex items-center justify-between rounded-md bg-ink/50 px-3 py-2 text-sm">
              <span className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: ROUND_PIPS[i].color }} />
                {NAMES[i]}
                {r.early && <span className="num text-[10px] text-you">×1.2</span>}
                {i === 4 && <span className={r.fell ? 'text-miss' : 'text-great'}>{r.fell ? 'fell for it' : 'dodged'}</span>}
              </span>
              <span className="num" style={{ color: bandColor(r.basePoints) }}>
                {r.points}
              </span>
            </li>
          ))}
        </ul>
        {trap && trapPct != null && (
          <p className="text-center text-sm text-dim">
            {Math.round(trapPct)}% of players walked into today's trap{trap.fell ? ', you included.' : '. Not you.'}
          </p>
        )}
      </section>

      {!archive && (
        <section className="instrument space-y-1 p-4 text-center">
          <p className="text-2xl">
            🔥 <span className="num text-you">{shownStreak}</span> <span className="text-base text-dim">day streak</span>
          </p>
          {update && update.freezesUsed > 0 && (
            <p className="text-sm text-truth">
              You missed {update.freezesUsed === 1 ? 'a day' : `${update.freezesUsed} days`}. A rest day covered it, and your streak lives.
            </p>
          )}
          {update?.earnedFreeze && <p className="text-sm text-you">Seven days in a row earns a rest day ({streak.freezes} banked).</p>}
          {update?.reset && <p className="text-sm text-dim">New streak. The best ones start at 1.</p>}
          {!update?.earnedFreeze && streak.freezes > 0 && <p className="text-xs text-dim">☕ {streak.freezes} rest day{streak.freezes > 1 ? 's' : ''} banked</p>}
          {!isToday && <p className="text-xs text-dim">Streaks only count today's puzzle.</p>}
        </section>
      )}

      {uniqueBrags.length > 0 && (
        <section className="space-y-2">
          {uniqueBrags.map((b) => (
            <button key={b} type="button" className="instrument flex w-full items-center justify-between px-4 py-3 text-left text-sm active:translate-y-0.5" onClick={() => share(b)}>
              <span className="text-you">{b}</span>
              <span className="text-xs uppercase tracking-wider text-dim">share ↗</span>
            </button>
          ))}
        </section>
      )}

      <div className="flex gap-3">
        <Button variant="primary" className="flex-1" onClick={() => share()} data-testid="share">
          Share
        </Button>
        <Button className="shrink-0" onClick={async () => setToast((await downloadCard(card)) === 'downloaded' ? 'Image saved.' : "Couldn't make the image.")} aria-label="Save result image" data-testid="share-image">
          🖼
        </Button>
      </div>
      {toast && (
        <p className="pop-in text-center text-sm text-truth" role="status">
          {toast}
        </p>
      )}
      <pre className="num rounded-lg border border-line bg-ink/60 p-3 text-xs whitespace-pre-wrap text-dim select-all" data-testid="share-text">
        {text()}
      </pre>

      {!archive && <Countdown />}
      {!archive && runsCount <= 1 && <p className="text-center text-sm text-you">That's today done. A new puzzle drops at midnight UTC. Come back tomorrow.</p>}
      <Button variant="truth" className="w-full" onClick={() => navigate(practiceHref)} data-testid="keep-practicing">
        Keep practicing
      </Button>
      <p className="-mt-2 text-center text-xs text-dim">Targets your weakest round today: {NAMES[weakest]}.</p>
    </div>
  );
}
