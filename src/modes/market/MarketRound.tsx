import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { evaluateQuote, getQuantity, marketStats, TICK, tradePnl, type MarketRound as Round } from '../../engine/market';
import { fmtNum } from '../../engine/math';
import { rngFrom } from '../../engine/rng';
import type { Recorder } from '../../engine/types';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { useProgress, type Source } from '../../store/progress';
import { Button, RangeSlider } from '../../ui/controls';
import { DistChart } from '../../ui/DistChart';
import { Coin, Die, PlayingCard, Scene } from '../../ui/illustrations';
import { SevenSeg } from '../../ui/SevenSeg';
import { Rich, Tex } from '../../ui/Tex';
import { useCountUp } from '../gut/logic';

type Tok = { k: 'die'; f: number } | { k: 'coin'; h: boolean } | { k: 'card'; c: number } | { k: 'tok'; l: string };

/** A draw of the quantity that lands on the seeded value, so the animation agrees with settlement. */
function drawVisual(round: Round, value: number, seed: string): Tok[] {
  const q = getQuantity(round.quantityId);
  const rng = rngFrom('mkt-vis', seed);
  for (let i = 0; i < 3000; i++) {
    const toks: Tok[] = [];
    const rec: Recorder = {
      die: (f) => toks.push({ k: 'die', f }),
      coin: (h) => toks.push({ k: 'coin', h }),
      card: (c) => toks.push({ k: 'card', c }),
      token: (l) => toks.push({ k: 'tok', l }),
    };
    if (q.sample(round.params, rng, rec) === value) return toks.slice(0, 13);
  }
  return [{ k: 'tok', l: String(value) }];
}

type Stage = 'quote' | 'tape' | 'draw' | 'done';

export interface MarketResultView {
  score: number;
  mid: number;
}

export function MarketRound({
  round,
  seed,
  source,
  label,
  onComplete,
  onCommit,
  next,
}: {
  round: Round;
  seed: string;
  source: Source;
  label?: ReactNode;
  onComplete?(r: MarketResultView): void;
  onCommit?(r: MarketResultView): void;
  next?: ReactNode;
}) {
  const q = getQuantity(round.quantityId);
  const { pmf, ev, sd } = useMemo(() => marketStats(q, round.params), [q, round.params]);
  const min = pmf[0][0];
  const max = pmf[pmf.length - 1][0];
  // Start off-centre so the default quote isn't a giveaway.
  const start = useMemo(() => {
    const r = rngFrom('mkt-start', seed)();
    const mid = Math.round((min + (max - min) * (0.2 + 0.6 * r)) / TICK) * TICK;
    const w = round.maxWidth;
    const b = Math.max(min, Math.min(max - w, mid - w / 2));
    return [b, b + w] as [number, number];
  }, [seed, min, max, round.maxWidth]);
  const [[bid, ask], setQuote] = useState<[number, number]>(start);
  const [stage, setStage] = useState<Stage>('quote');
  const [tapeShown, setTapeShown] = useState(0);
  const record = useProgress((s) => s.record);
  const timers = useRef<number[]>([]);
  const reported = useRef(false);

  const result = useMemo(() => (stage === 'quote' ? null : evaluateQuote(round, bid, ask)), [stage, round, bid, ask]);
  const visual = useMemo(() => (result ? drawVisual(round, result.value, seed) : []), [result, round, seed]);

  const skip = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setTapeShown(result?.trades.length ?? 0);
    setStage('done');
  };

  const submit = () => {
    buzz(15);
    sound.click();
    const r = evaluateQuote(round, bid, ask);
    onCommit?.({ score: r.score, mid: (bid + ask) / 2 });
    setStage('tape');
    r.trades.forEach((_, k) => timers.current.push(window.setTimeout(() => setTapeShown(k + 1), 350 * (k + 1))));
    const tEnd = 350 * (r.trades.length + 1);
    timers.current.push(window.setTimeout(() => setStage('draw'), tEnd));
    timers.current.push(window.setTimeout(() => setStage('done'), tEnd + 1100));
  };

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    if (stage !== 'done' || !result || reported.current) return;
    reported.current = true;
    const mid = (bid + ask) / 2;
    record({
      t: Date.now(),
      templateId: `market:${round.quantityId}`,
      concepts: ['market', 'adverse-selection', 'expectation'],
      signedErr: (mid - ev) / sd,
      relErr: (mid - ev) / Math.max(1e-9, Math.abs(ev)),
      points: result.score,
      source,
      difficulty: 0.5,
    });
    buzz([10, 40, 20]);
    sound.chime(result.score);
    onComplete?.({ score: result.score, mid });
  }, [stage, result, bid, ask, ev, sd, record, round.quantityId, source, onComplete]);

  const shownScore = useCountUp(result?.score ?? 0, stage === 'done');
  const pnlTarget = result ? Math.round(result.realizedPnl * 100) : 0;
  const shownPnl = useCountUp(pnlTarget, stage === 'done', 700) / 100;
  const busy = stage === 'tape' || stage === 'draw';

  return (
    <div className="space-y-4">
      <section className="instrument space-y-4 p-4">
        {label}
        <p className="text-xs uppercase tracking-[0.25em] text-dim">Make a market on</p>
        <p className="-mt-2 text-lg leading-snug font-medium" data-testid="market-text">
          {q.text(round.params)}
        </p>
        <div className="flex min-h-14 items-center justify-center rounded-lg bg-ink/40 py-3">
          <Scene ill={q.illustration(round.params)} />
        </div>
        <p className="text-xs text-dim">
          Quote a bid (you buy there) and an ask (you sell there), at most <span className="num text-text">{round.maxWidth}</span> apart. A bot that knows the true average will trade against you if your quote is off.
        </p>
        <div className="flex items-end justify-around">
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-dim">bid</span>
            <SevenSeg value={fmtNum(bid, 2)} size={38} />
          </div>
          <span className="num mb-2 text-xs text-dim">w {fmtNum(ask - bid, 2)}</span>
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-wider text-dim">ask</span>
            <SevenSeg value={fmtNum(ask, 2)} size={38} />
          </div>
        </div>
        <RangeSlider min={min} max={max} step={TICK} bid={bid} ask={ask} maxWidth={round.maxWidth} onChange={(b, a) => setQuote([b, a])} disabled={stage !== 'quote'} />
        {stage === 'quote' && (
          <Button variant="primary" className="w-full" onClick={submit} data-testid="quote">
            Quote
          </Button>
        )}
      </section>

      {result && (
        <section className="instrument space-y-3 p-4" onClick={() => busy && skip()} role={busy ? 'button' : undefined} aria-label={busy ? 'Tap to skip' : undefined} data-testid="market-reveal">
          <div className="flex items-center justify-between">
            <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Tape</h3>
            {busy && <span className="text-[10px] uppercase tracking-wider text-dim">tap to skip</span>}
          </div>
          <ul className="num space-y-1 text-xs">
            {result.trades.length === 0 && <li className="text-dim">No trades. Nobody wanted your prices.</li>}
            {result.trades.slice(0, tapeShown).map((t, k) => (
              <li key={k} className="flex justify-between rounded bg-ink/60 px-2 py-1 pop-in">
                <span style={{ color: t.who === 'bot' ? 'var(--trap)' : 'var(--dim)' }}>{t.who === 'bot' ? 'BOT' : 'flow'}</span>
                <span>
                  {t.side === 'buy' ? 'lifts your ask' : 'hits your bid'} · {t.size} @ {fmtNum(t.price, 2)}
                </span>
              </li>
            ))}
          </ul>
          {(stage === 'draw' || stage === 'done') && (
            <div className="flex flex-col items-center gap-2 border-t border-line pt-3">
              <div className="flex flex-wrap justify-center gap-1">
                {visual.map((t, k) => (
                  <span key={k} className="tumble" style={{ animationDelay: `${k * 50}ms` }}>
                    {t.k === 'die' ? <Die face={t.f} size={30} /> : t.k === 'coin' ? <Coin heads={t.h} size={26} /> : t.k === 'card' ? <PlayingCard card={t.c} size={36} /> : <span className="num text-xs text-dim">{t.l}</span>}
                  </span>
                ))}
              </div>
              <p className="text-sm">
                It came out <span className="num text-lg text-truth">{result.value}</span>
              </p>
            </div>
          )}
          {stage === 'done' && (
            <div className="space-y-3 pop-in" data-testid="market-result">
              <div className="grid grid-cols-2 items-end gap-2 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-dim">P&amp;L this time</div>
                  <div className="num text-xl" style={{ color: result.realizedPnl >= 0 ? 'var(--great)' : 'var(--miss)' }}>
                    {shownPnl >= 0 ? '+' : ''}
                    {shownPnl.toFixed(2)}
                  </div>
                </div>
                <div className="flex flex-col items-center">
                  <div className="text-[10px] uppercase tracking-wider text-dim">points</div>
                  <SevenSeg value={String(shownScore).padStart(3, ' ')} size={30} color="var(--text)" label={`${result.score} points`} />
                </div>
              </div>
              <DistChart pmf={pmf} bid={bid} ask={ask} ev={ev} value={result.value} />
              <p className="text-center text-xs text-dim">Scored on expected P&amp;L (vs a quote centred on the EV at your width), so the draw's luck doesn't count.</p>
            </div>
          )}
        </section>
      )}

      {stage === 'done' && result && (
        <section className="instrument space-y-3 p-4 pop-in" aria-label="Why">
          <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Why</h3>
          {result.adverselySelected ? (
            <p className="rounded-md border border-trap/50 bg-trap/10 px-3 py-2 text-sm text-trap">
              <b>Adverse selection.</b> The bot traded with you because your quote was wrong: it {ev > ask ? 'bought at your ask, below the true average' : 'sold at your bid, above the true average'}. If you got filled by someone who knows more, you were probably mispriced. Expected cost: {fmtNum(-result.trades.filter((t) => t.who === 'bot').reduce((s, t) => s + tradePnl(t, ev), 0), 2)}.
            </p>
          ) : (
            <p className="rounded-md border border-great/40 bg-great/10 px-3 py-2 text-sm text-great">Your quote straddled the true average, so the informed bot had nothing to pick off.</p>
          )}
          <ol className="space-y-2">
            {q.explain(round.params).map((s, k) => (
              <li key={k} className="border-l-2 pl-3 text-sm" style={{ borderColor: s.key ? 'var(--you)' : 'var(--line)' }}>
                <Rich text={s.text} />
                {s.tex && <Tex tex={s.tex} display />}
              </li>
            ))}
          </ol>
          <p className="num flex justify-between rounded-md bg-truth/10 px-3 py-2 text-sm">
            <span className="text-dim">EV · SD</span>
            <span className="text-truth">
              {fmtNum(ev, 3)} · {fmtNum(sd, 2)}
            </span>
          </p>
          <p className="border-t border-line pt-3 text-sm text-dim">
            <span className="text-you">Takeaway · </span>
            Centre your quote on the expected value; width is your protection. Getting filled is information, and usually bad news.
          </p>
        </section>
      )}
      {stage === 'done' && next}
    </div>
  );
}
