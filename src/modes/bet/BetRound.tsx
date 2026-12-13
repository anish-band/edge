import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  betEv,
  betVisual,
  botFractions,
  expectedLogGrowth,
  explainBet,
  kellyFraction,
  oddsLabel,
  runPath,
  scoreBets,
  type Bet,
} from '../../engine/bets';
import { fmtPct } from '../../engine/math';
import { rngFrom } from '../../engine/rng';
import { buzz } from '../../lib/haptics';
import { sound } from '../../lib/sound';
import { useProgress, type Source } from '../../store/progress';
import { BankrollChart } from '../../ui/BankrollChart';
import { Button } from '../../ui/controls';
import { Coin, Die, PlayingCard } from '../../ui/illustrations';
import { SevenSeg } from '../../ui/SevenSeg';
import { Rich, Tex } from '../../ui/Tex';
import { useCountUp } from '../gut/logic';

export interface BetResult {
  score: number;
  fractions: number[];
  final: number;
  kellyFinal: number;
  allInBrokeAt: number | null;
}

function money(v: number): string {
  return v <= 0 ? '$0' : `$${Math.round(v).toLocaleString()}`;
}

export function BetRound({
  bets,
  seed,
  source,
  label,
  onComplete,
  onBet,
  initialFractions,
  next,
}: {
  bets: Bet[];
  seed: string;
  source: Source;
  label?: ReactNode;
  onComplete?(r: BetResult): void;
  /** Fired after each stake, so a reload resumes instead of replaying known outcomes. */
  onBet?(fractions: number[]): void;
  initialFractions?: number[];
  next?: ReactNode;
}) {
  const [i, setI] = useState(() => Math.min(initialFractions?.length ?? 0, bets.length - 1));
  const [stake, setStake] = useState(0);
  const [fractions, setFractions] = useState<number[]>(() => initialFractions ?? []);
  const [resolving, setResolving] = useState(false);
  const [done, setDone] = useState(() => (initialFractions?.length ?? 0) >= bets.length);
  const record = useProgress((s) => s.record);
  const timer = useRef<number | null>(null);
  const reported = useRef(false);

  const bots = useMemo(() => botFractions(bets), [bets]);
  const you = runPath('you', bets, fractions);
  const bankroll = you.values[you.values.length - 1];
  const bet = bets[Math.min(i, bets.length - 1)];
  const visual = useMemo(() => betVisual(bet, `${seed}:${i}`, (s) => rngFrom('betvis', s)), [bet, seed, i]);

  const advance = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setResolving(false);
    if (i + 1 >= bets.length) setDone(true);
    else {
      setI(i + 1);
      setStake(0);
    }
  };

  const place = () => {
    buzz(15);
    sound.click();
    const nextF = [...fractions, stake];
    setFractions(nextF);
    onBet?.(nextF);
    setResolving(true);
    timer.current = window.setTimeout(advance, 1300);
  };

  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), []);

  const paths = useMemo(
    () => [
      runPath('you', bets, fractions),
      runPath('kelly', bets, bots.kelly),
      runPath('half', bets, bots.half),
      runPath('allin', bets, bots.allin),
    ],
    [bets, fractions, bots],
  );
  const score = done ? scoreBets(bets, fractions) : 0;
  const shownScore = useCountUp(score, done);

  const allInBrokeAt = useMemo(() => {
    const idx = paths[3].values.findIndex((v, k) => k > 0 && v <= 0);
    return idx > 0 ? idx : null;
  }, [paths]);

  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    const totalYou = fractions.reduce((a, b) => a + b, 0);
    const totalKelly = bots.kelly.reduce((a, b) => a + b, 0);
    const over = Math.log((totalYou + 0.01) / (totalKelly + 0.01));
    record({ t: Date.now(), templateId: 'bet-sizing', concepts: ['kelly', 'expectation'], signedErr: over, relErr: Math.exp(over) - 1, points: score, source, difficulty: 0.5 });
    buzz([10, 40, 20]);
    sound.chime(score);
    onComplete?.({ score, fractions, final: paths[0].values[bets.length], kellyFinal: paths[1].values[bets.length], allInBrokeAt });
  }, [done, fractions, bots, score, record, source, onComplete, paths, bets.length, allInBrokeAt]);

  if (done) {
    const brags: string[] = [];
    if (paths[0].values[bets.length] > paths[1].values[bets.length] * 1.0001) brags.push('You beat the Kelly bot. (On this run. Kelly wins the long game.)');
    if (allInBrokeAt) brags.push(`The all-in bot went broke on bet ${allInBrokeAt}.`);
    const negBets = bets.map((b, k) => ({ b, k })).filter(({ b, k }) => betEv(b.kind.p, b.b) < 0 && (fractions[k] ?? 0) > 0);
    // The single costliest decision, explained.
    let worst = 0;
    let worstLoss = -1;
    bets.forEach((b, k) => {
      const loss = expectedLogGrowth(kellyFraction(b.kind.p, b.b), b.kind.p, b.b) - expectedLogGrowth(fractions[k] ?? 0, b.kind.p, b.b);
      if (loss > worstLoss) {
        worstLoss = loss;
        worst = k;
      }
    });

    return (
      <div className="space-y-4" data-testid="bet-summary">
        <section className="instrument space-y-3 p-4 pop-in">
          {label}
          <div className="flex items-end justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-dim">final bankroll</div>
              <div className="num text-2xl text-you">{money(paths[0].values[bets.length])}</div>
            </div>
            <div className="flex flex-col items-end">
              <div className="text-[10px] uppercase tracking-wider text-dim">points</div>
              <SevenSeg value={String(shownScore).padStart(3, ' ')} size={32} color="var(--text)" label={`${score} points`} />
            </div>
          </div>
          <BankrollChart paths={paths} />
          <p className="text-center text-xs text-dim">Score = your expected log-growth as a share of Kelly's. Luck doesn't count, decisions do.</p>
          {brags.map((b) => (
            <p key={b} className="rounded-md bg-you/10 px-3 py-2 text-center text-sm text-you">
              {b}
            </p>
          ))}
        </section>

        <section className="instrument space-y-3 p-4 pop-in" aria-label="Why">
          <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Why</h3>
          {negBets.length > 0 && (
            <p className="rounded-md border border-miss/50 bg-miss/10 px-3 py-2 text-sm text-miss">
              You staked on {negBets.length === 1 ? `bet ${negBets[0].k + 1}` : `bets ${negBets.map((x) => x.k + 1).join(', ')}`}, which had <b>negative EV</b>. The right stake on a losing bet is 0, however tempting the odds.
            </p>
          )}
          <table className="num w-full text-left text-[11px]">
            <thead className="text-dim">
              <tr>
                <th className="py-1 font-normal">#</th>
                <th className="font-normal">p</th>
                <th className="font-normal">odds</th>
                <th className="font-normal">EV</th>
                <th className="font-normal text-you">you</th>
                <th className="font-normal text-truth">Kelly</th>
              </tr>
            </thead>
            <tbody>
              {bets.map((b, k) => {
                const ev = betEv(b.kind.p, b.b);
                const kf = kellyFraction(b.kind.p, b.b);
                const f = fractions[k] ?? 0;
                return (
                  <tr key={k} className="border-t border-line" style={{ background: k === worst ? 'color-mix(in oklab, var(--you) 8%, transparent)' : undefined }}>
                    <td className="py-1">{k + 1}</td>
                    <td>{fmtPct(b.kind.p, 0)}</td>
                    <td>{oddsLabel(b.b)}</td>
                    <td style={{ color: ev > 0 ? 'var(--great)' : 'var(--miss)' }}>{ev > 0 ? '+' : ''}{ev.toFixed(2)}</td>
                    <td className="text-you">{fmtPct(f, 0)}</td>
                    <td className="text-truth">{fmtPct(kf, 0)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="space-y-2 border-t border-line pt-3">
            <p className="text-xs text-dim">
              Your costliest call was bet {worst + 1}: <span className="text-text">{bets[worst].kind.text}</span>, paying {oddsLabel(bets[worst].b)}.
            </p>
            <ol className="space-y-2">
              {explainBet(bets[worst], fractions[worst] ?? 0).map((s, k) => (
                <li key={k} className="border-l-2 pl-3 text-sm" style={{ borderColor: s.key ? 'var(--you)' : 'var(--line)' }}>
                  <Rich text={s.text} />
                  {s.tex && <Tex tex={s.tex} display />}
                </li>
              ))}
            </ol>
          </div>
          <p className="border-t border-line pt-3 text-sm text-dim">
            <span className="text-you">Takeaway · </span>
            The sign of the EV decides <em>whether</em> to bet; edge ÷ odds decides <em>how much</em>. Overbetting ruins you even with an edge.
          </p>
        </section>
        {next}
      </div>
    );
  }

  const win = bet.u < bet.kind.p;
  const derived = bet.kind.derived;

  return (
    <div className="space-y-4">
      <section className="instrument space-y-4 p-4">
        {label}
        <div className="flex items-center justify-between">
          <span className="num text-xs text-dim">
            bet {i + 1}/{bets.length}
          </span>
          <div className="flex items-center gap-1">
            <span className="num text-sm text-you">$</span>
            <SevenSeg value={Math.round(bankroll).toLocaleString('en-US').replace(/,/g, '')} size={30} label={`Bankroll ${money(bankroll)}`} />
          </div>
        </div>
        <div className="rounded-lg border border-line bg-ink/50 p-3">
          <p className="text-lg leading-snug font-medium" data-testid="bet-text">
            {bet.kind.text}
          </p>
          <p className="num mt-1 text-sm text-dim">
            pays <span className="text-text">{oddsLabel(bet.b)}</span>
            {!derived && (
              <>
                {' '}
                · p = <span className="text-text">{fmtPct(bet.kind.p, 0)}</span>
              </>
            )}
            {derived && <span className="ml-1 text-trap">· work out p yourself</span>}
          </p>
        </div>

        {resolving ? (
          <button type="button" className="flex w-full flex-col items-center gap-2 py-2" onClick={advance} aria-label="Continue">
            {visual.every((t) => t.k === 'tok') && (
              <div className="w-full px-2" aria-label={`Random draw ${bet.u.toFixed(2)} against p ${bet.kind.p.toFixed(2)}`}>
                <div className="relative h-4 rounded-full bg-line">
                  <div className="absolute inset-y-0 left-0 rounded-full bg-great/40" style={{ width: `${bet.kind.p * 100}%` }} />
                  <div className="absolute -top-1 h-6 w-1 rounded bg-text pop-in" style={{ left: `${bet.u * 100}%` }} />
                </div>
                <div className="num mt-1 flex justify-between text-[10px] text-dim">
                  <span>win zone 0–{bet.kind.p.toFixed(2)}</span>
                  <span>draw {bet.u.toFixed(2)}</span>
                </div>
              </div>
            )}
            <div className="flex min-h-12 flex-wrap items-center justify-center gap-1.5">
              {visual.map((t, k) => (
                <span key={k} className="tumble" style={{ animationDelay: `${k * 60}ms` }}>
                  {t.k === 'die' ? <Die face={t.face} size={36} /> : t.k === 'coin' ? <Coin heads={t.h} size={32} /> : t.k === 'card' ? <PlayingCard card={t.c} size={44} /> : null}
                </span>
              ))}
            </div>
            <span className="num pop-in text-2xl font-bold" style={{ color: win ? 'var(--great)' : 'var(--miss)', animationDelay: '250ms' }}>
              {fractions[i] === 0 ? (win ? 'would have won' : 'dodged it') : win ? `WIN +${money(you.values[i] * bet.b * fractions[i])}` : `LOSS −${money(you.values[i] * fractions[i])}`}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-dim">tap to continue</span>
          </button>
        ) : (
          <>
            <div className="flex items-end justify-center gap-3">
              <SevenSeg value={`${Math.round(stake * 100)}%`} size={48} />
              <span className="num mb-1 text-lg text-dim">= {money(bankroll * stake)}</span>
            </div>
            <input
              type="range"
              className="prob-range"
              min={0}
              max={100}
              step={1}
              value={Math.round(stake * 100)}
              aria-label="Stake as a percentage of bankroll"
              style={{ ['--fill' as string]: `${stake * 100}%` }}
              onChange={(e) => setStake(Number(e.target.value) / 100)}
            />
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" className="flex-1" onClick={() => setStake(Math.max(0, Math.round(stake * 100 - 1) / 100))} aria-label="Stake 1% less">
                −1%
              </Button>
              <Button size="sm" variant="ghost" className="flex-1" onClick={() => setStake(Math.min(1, Math.round(stake * 100 + 1) / 100))} aria-label="Stake 1% more">
                +1%
              </Button>
            </div>
            <Button variant="primary" className="w-full" onClick={place} data-testid="place-bet">
              {stake === 0 ? 'Pass' : `Bet ${money(bankroll * stake)}`}
            </Button>
          </>
        )}
      </section>
      <section className="instrument p-3">
        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
          {(
            [
              ['Kelly', paths[1], 'var(--truth)'],
              ['½ Kelly', paths[2], 'var(--truth)'],
              ['All-in', paths[3], 'var(--miss)'],
            ] as const
          ).map(([name, p, c]) => (
            <div key={name}>
              <div style={{ color: c }}>{name} bot</div>
              <div className="num text-dim">{money(p.values[Math.min(fractions.length, p.values.length - 1)])}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
