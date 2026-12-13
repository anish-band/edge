import { useCallback, useEffect, useMemo, useState } from 'react';
import { dailyPuzzle, todayKey, type DailyRound } from '../engine/daily';
import { getTemplate } from '../engine/templates';
import { navigate } from '../lib/router';
import { BetRound } from '../modes/bet/BetRound';
import type { GutResult } from '../modes/gut/GutProblem';
import { GutRound } from '../modes/gut/GutRound';
import { MarketRound } from '../modes/market/MarketRound';
import { useDaily, type DailyRun, type RoundRecord } from '../store/daily';
import { useSettings } from '../store/settings';
import { Button, Pips, type PipInfo } from '../ui/controls';
import { ROUND_PIPS } from '../ui/pips';
import { DailyEnd } from './DailyEnd';
import { bandColor } from '../lib/format';
import { submitAnswer } from '../lib/crowd';
import { CrowdPanel } from '../ui/CrowdPanel';

const SLOT_TITLES: Record<RoundRecord['slot'], string> = {
  easy: 'Gut Check · warm-up',
  medium: 'Gut Check · medium',
  bet: 'Bet Sizing',
  market: 'Make a Market',
  trap: 'The Trap',
};

/** Persistence for today's run, or throwaway state for archive replays. */
function useRun(dateKey: string, archive: boolean) {
  const stored = useDaily((s) => s.runs[dateKey]);
  const [local, setLocal] = useState<DailyRun>({ dateKey, rounds: [], finished: false });
  const run: DailyRun = archive ? local : (stored ?? { dateKey, rounds: [], finished: false });
  const commit = useCallback(
    (index: number, record: RoundRecord, partial?: number[]) => {
      if (archive) return;
      useDaily.getState().commit(dateKey, index, record, partial);
    },
    [archive, dateKey],
  );
  const complete = useCallback(
    (index: number, record: RoundRecord) => {
      if (archive) setLocal((r) => (r.rounds.length > index ? r : { ...r, rounds: [...r.rounds, record] }));
      else useDaily.getState().complete(dateKey, index, record);
    },
    [archive, dateKey],
  );
  const finish = useCallback(() => {
    if (archive) setLocal((r) => ({ ...r, finished: true }));
    else useDaily.getState().finish(dateKey);
  }, [archive, dateKey]);
  return { run, commit, complete, finish };
}

function gutRecord(slot: RoundRecord['slot'], r: GutResult, isProb: boolean): RoundRecord {
  return {
    slot,
    points: r.points,
    basePoints: r.basePoints,
    early: r.early,
    fell: slot === 'trap' ? r.fell : undefined,
    value: r.guess,
    within1: isProb ? Math.abs(r.guess - r.truth) <= 0.01 : Math.abs(r.relErr) <= 0.01,
  };
}

export function Daily({ dateKey: forced, archive = false }: { dateKey?: string; archive?: boolean }) {
  const dateKey = forced ?? todayKey();
  const puzzle = useMemo(() => dailyPuzzle(dateKey), [dateKey]);
  const { run, commit, complete, finish } = useRun(dateKey, archive);
  const seenIntro = useSettings((s) => s.seenIntro);
  const setSettings = useSettings((s) => s.set);
  // Resume: a committed-but-unrevealed gut/market round counts as played (no peeking and retrying).
  const [resume] = useState(() => {
    const p = run.pending;
    if (!archive && p && p.index === run.rounds.length && puzzle.rounds[p.index].mode !== 'bet') {
      queueMicrotask(() => complete(p.index, p.record));
      return { active: p.index + 1, note: 'You had already locked in an answer for that round, so it counts as played.' };
    }
    return { active: run.rounds.length, note: null as string | null };
  });
  const [active, setActive] = useState(resume.active);
  const resumedNote = resume.note;

  const done = run.finished || (active >= 5 && run.rounds.length >= 5);
  useEffect(() => {
    if (!run.finished && run.rounds.length >= 5 && active >= 5) finish();
  }, [run.finished, run.rounds.length, active, finish]);

  if (done) return <DailyEnd dateKey={dateKey} number={puzzle.number} rounds={run.rounds} archive={archive} />;

  const round: DailyRound = puzzle.rounds[Math.min(active, 4)];
  const index = Math.min(active, 4);
  const completedThis = run.rounds.length > index;

  const pips: PipInfo[] = ROUND_PIPS.map((p, i) => ({
    ...p,
    state: i < run.rounds.length && i !== index ? 'done' : i === index ? 'current' : i < run.rounds.length ? 'done' : 'todo',
    result: run.rounds[i] ? bandColor(run.rounds[i].basePoints) : undefined,
  }));

  const nextBtn = (
    <Button variant="primary" className="w-full" onClick={() => setActive(index + 1)} data-testid="next-round" disabled={!completedThis}>
      {index === 4 ? 'See your edge' : 'Next round →'}
    </Button>
  );

  const label = (
    <div className="flex items-center justify-between">
      <span className="text-[10px] uppercase tracking-[0.25em]" style={{ color: ROUND_PIPS[index].color }}>
        {index + 1}/5 · {SLOT_TITLES[round.slot]}
      </span>
      {round.slot === 'trap' && <span className="text-[10px] uppercase tracking-wider text-trap">gut is usually wrong here</span>}
    </div>
  );

  const seed = `daily:${dateKey}:${index}`;

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate(archive ? '/archive' : '/')}>
          ← EDGE
        </button>
        <span className="num text-xs text-dim">
          {archive ? 'archive · ' : ''}#{puzzle.number} · {dateKey}
        </span>
      </header>
      <div className="flex justify-center">
        <Pips pips={pips} />
      </div>
      {resumedNote && <p className="rounded-md bg-panel-2 px-3 py-2 text-center text-xs text-dim">{resumedNote}</p>}

      {round.mode === 'gut' && (
        <GutRound
          key={seed}
          templateId={round.templateId}
          params={round.params}
          seed={seed}
          source={archive ? 'archive' : 'daily'}
          bonus
          intro={!seenIntro && index === 0 && !archive}
          label={label}
          onCommit={(r) => {
            if (!seenIntro) setSettings({ seenIntro: true });
            commit(index, gutRecord(round.slot, r, getTemplate(round.templateId).answer === 'prob'));
            if (!archive) void submitAnswer(dateKey, index, r.guess);
          }}
          afterReveal={(r) => (archive ? null : <CrowdPanel day={dateKey} round={index} isProb={getTemplate(round.templateId).answer === 'prob'} guess={r.guess} trap={round.slot === 'trap'} />)}
          onComplete={(r) => complete(index, gutRecord(round.slot, r, getTemplate(round.templateId).answer === 'prob'))}
          next={nextBtn}
        />
      )}
      {round.mode === 'bet' && (
        <BetRound
          key={seed}
          bets={round.bets}
          seed={seed}
          source={archive ? 'archive' : 'daily'}
          label={label}
          initialFractions={archive ? undefined : run.pending?.index === index ? run.pending.partial : undefined}
          onBet={(f) => commit(index, { slot: 'bet', points: 0, basePoints: 0 }, f)}
          onComplete={(r) => {
            if (!archive) void submitAnswer(dateKey, index, r.fractions.reduce((a, b) => a + b, 0) / Math.max(1, r.fractions.length));
            complete(index, {
              slot: 'bet',
              points: r.score,
              basePoints: r.score,
              value: r.fractions.reduce((a, b) => a + b, 0) / Math.max(1, r.fractions.length),
              beatKelly: r.final > r.kellyFinal * 1.0001,
              allInBrokeAt: r.allInBrokeAt,
            });
          }}
          next={<div className="mt-1">{nextBtn}</div>}
        />
      )}
      {round.mode === 'market' && (
        <MarketRound
          key={seed}
          round={round.market}
          seed={seed}
          source={archive ? 'archive' : 'daily'}
          label={label}
          onCommit={(r) => {
            commit(index, { slot: 'market', points: r.score, basePoints: r.score, value: r.mid });
            if (!archive) void submitAnswer(dateKey, index, r.mid);
          }}
          onComplete={(r) => complete(index, { slot: 'market', points: r.score, basePoints: r.score, value: r.mid })}
          next={nextBtn}
        />
      )}
    </div>
  );
}
