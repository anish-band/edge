import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clamp, fmtProbExact, logit } from '../../engine/math';
import { fellForTrap, GUT_BONUS_SECONDS, PROB_CLAMP, scoreGuess, withGutBonus } from '../../engine/scoring';
import { getTemplate } from '../../engine/templates';
import type { JsonParams } from '../../engine/types';
import { fmtAnswer, INTRO_LINE, verdict } from '../../lib/copy';
import { buzz } from '../../lib/haptics';
import { runSimulation } from '../../lib/sim';
import { sound } from '../../lib/sound';
import { ConvergenceChart } from '../../ui/ConvergenceChart';
import { Button, EvInput, ProbSlider } from '../../ui/controls';
import { Scene } from '../../ui/illustrations';
import { SevenSeg } from '../../ui/SevenSeg';
import { BonusBar, TrialStrip, WhyPanel } from './parts';
import { recordTrials, useCountUp } from './logic';

export interface GutResult {
  guess: number;
  truth: number;
  basePoints: number;
  points: number;
  early: boolean;
  fell: boolean;
  /** Signed error in scoring space (+ = overestimate). */
  signedErr: number;
  relErr: number;
}

type Stage = 'answer' | 'trials' | 'chart' | 'done';

const TRIAL_MS = 50;
const CHART_MS = 1300;

function initialGuess(kind: 'prob' | 'ev', range?: [number, number]): number {
  if (kind === 'prob') return 0.5;
  const [lo, hi] = range ?? [0, 10];
  const mid = lo > 0 && hi / lo > 30 ? Math.sqrt(lo * hi) : (lo + hi) / 2;
  return Number(mid.toPrecision(2));
}

export function GutProblem({
  templateId,
  params,
  seed,
  bonus = false,
  intro = false,
  label,
  onResult,
  onCommit,
  afterReveal,
  hideWhy = false,
}: {
  templateId: string;
  params: JsonParams;
  seed: string;
  bonus?: boolean;
  intro?: boolean;
  label?: ReactNode;
  onResult?(r: GutResult): void;
  /** Fired at commit, before the reveal: lets the Daily lock the answer in. */
  onCommit?(r: GutResult): void;
  afterReveal?: (r: GutResult) => ReactNode;
  hideWhy?: boolean;
}) {
  const t = getTemplate(templateId);
  const prompt = useMemo(() => t.prompt(params), [t, params]);
  const truth = useMemo(() => t.exact(params), [t, params]);
  const range = t.evRange?.(params);
  const [guess, setGuess] = useState(() => initialGuess(t.answer, range));
  const [touched, setTouched] = useState(false);
  const [stage, setStage] = useState<Stage>('answer');
  const [bonusLive, setBonusLive] = useState(bonus);
  const [shownTrials, setShownTrials] = useState(0);
  const [points, setPoints] = useState<[number, number][]>([]);
  const [chartProgress, setChartProgress] = useState(0);
  const [result, setResult] = useState<GutResult | null>(null);
  const trials = useMemo(() => recordTrials(t, params, seed), [t, params, seed]);
  const timers = useRef<number[]>([]);
  const reported = useRef(false);

  const expire = useCallback(() => setBonusLive(false), []);

  const finish = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setShownTrials(trials.length);
    setChartProgress(1);
    setStage('done');
  }, [trials.length]);

  const commit = () => {
    const early = bonus && bonusLive;
    setBonusLive(false);
    buzz(15);
    sound.click();
    const base = scoreGuess(t, params, guess, truth);
    const fell = fellForTrap(t, params, guess, truth);
    const signedErr =
      t.answer === 'prob'
        ? logit(clamp(guess, ...PROB_CLAMP)) - logit(clamp(truth, ...PROB_CLAMP))
        : guess > 0 && truth > 0
          ? Math.log(guess / truth)
          : guess - truth;
    const relErr = t.answer === 'prob' ? guess - truth : (guess - truth) / Math.max(1e-9, Math.abs(truth));
    const r = { guess, truth, basePoints: base, points: withGutBonus(base, early), early, fell, signedErr, relErr };
    setResult(r);
    onCommit?.(r);
    setStage('trials');
    runSimulation(templateId, params, seed).then(setPoints);
    for (let i = 1; i <= trials.length; i++) timers.current.push(window.setTimeout(() => setShownTrials(i), i * TRIAL_MS));
    timers.current.push(window.setTimeout(() => setStage((s) => (s === 'trials' ? 'chart' : s)), trials.length * TRIAL_MS + 120));
  };

  // Animate the chart once both the stage and the data are ready.
  useEffect(() => {
    if (stage !== 'chart' || points.length === 0) return;
    sound.rise(CHART_MS);
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / CHART_MS);
      setChartProgress(k * k * (3 - 2 * k));
      if (k < 1) raf = requestAnimationFrame(tick);
      else setStage('done');
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage, points.length]);

  useEffect(() => {
    if (stage === 'done' && result && !reported.current) {
      reported.current = true;
      buzz([10, 40, 20]);
      sound.chime(result.basePoints);
      onResult?.(result);
    }
  }, [stage, result, onResult]);

  useEffect(() => () => timers.current.forEach((id) => window.clearTimeout(id)), []);

  const shownScore = useCountUp(result?.points ?? 0, stage === 'done');
  const revealing = stage === 'trials' || stage === 'chart';
  const guessText = fmtAnswer(guess, t.answer, prompt.unit);

  return (
    <div className="space-y-4">
      <section className="instrument space-y-4 p-4">
        {label}
        <p className="text-lg leading-snug font-medium">{prompt.text}</p>
        <div className="flex min-h-16 items-center justify-center rounded-lg bg-ink/40 py-3">
          <Scene ill={prompt.illustration} />
        </div>
        {stage === 'answer' && bonus && <BonusBar seconds={GUT_BONUS_SECONDS} running={bonusLive} onExpire={expire} />}
        {intro && stage === 'answer' && !touched && (
          <p className="pop-in rounded-md bg-you/10 px-3 py-2 text-center text-sm text-you" role="note">
            {INTRO_LINE}
          </p>
        )}
        <div onPointerDown={() => setTouched(true)} onKeyDown={() => setTouched(true)}>
          {t.answer === 'prob' ? (
            <ProbSlider
              value={guess}
              onChange={setGuess}
              disabled={stage !== 'answer'}
              markers={stage === 'done' ? [{ value: truth, color: 'var(--truth)', label: 'truth' }] : []}
            />
          ) : (
            <EvInput value={guess} onChange={setGuess} range={range ?? [0, 100]} unit={prompt.unit} disabled={stage !== 'answer'} />
          )}
        </div>
        {stage === 'answer' && (
          <Button variant="primary" className="w-full" onClick={commit} data-testid="commit">
            Commit
          </Button>
        )}
      </section>

      {stage !== 'answer' && result && (
        <section
          className="instrument space-y-3 p-4"
          onClick={() => revealing && finish()}
          role={revealing ? 'button' : undefined}
          aria-label={revealing ? 'Tap to skip the animation' : undefined}
          data-testid="reveal"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Reality</h3>
            {revealing && <span className="text-[10px] uppercase tracking-wider text-dim">tap to skip</span>}
          </div>
          <TrialStrip trials={trials} shown={shownTrials} isProb={t.answer === 'prob'} />
          <div style={{ opacity: stage === 'trials' ? 0.25 : 1, transition: 'opacity 200ms' }}>
            <ConvergenceChart
              points={points}
              progress={chartProgress}
              guess={guess}
              truth={truth}
              showTruth={stage === 'done'}
              isProb={t.answer === 'prob'}
            />
          </div>
          {stage === 'done' && (
            <div className="space-y-3 pop-in" data-testid="result">
              <div className="grid grid-cols-3 items-end gap-2 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-you">you</div>
                  <div className="num text-lg text-you">{guessText}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-truth">truth</div>
                  <div className="num text-lg text-truth">{fmtAnswer(truth, t.answer, prompt.unit)}</div>
                </div>
                <div className="flex flex-col items-center">
                  <div className="text-[10px] uppercase tracking-wider text-dim">points</div>
                  <SevenSeg value={String(shownScore).padStart(3, ' ')} size={30} color="var(--text)" label={`${result.points} points`} />
                </div>
              </div>
              {result.early && <p className="num text-center text-xs text-you">Gut bonus ×1.2 · {result.basePoints} → {result.points}</p>}
              <p className="text-center text-sm">{verdict(result.basePoints, guessText, Math.round(truth * 1e6) + result.basePoints, result.fell)}</p>
            </div>
          )}
        </section>
      )}

      {stage === 'done' && result && afterReveal?.(result)}
      {stage === 'done' && !hideWhy && <WhyPanel steps={t.explain(params)} insight={t.insight} fallacy={t.trap?.fallacy} answer={t.answer === 'prob' ? fmtProbExact(truth) : fmtAnswer(truth, 'ev', prompt.unit)} />}
    </div>
  );
}
