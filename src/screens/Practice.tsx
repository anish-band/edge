import { useState } from 'react';
import { CONCEPT_INFO } from '../engine/concepts';
import { CONCEPTS, type Concept } from '../engine/types';
import { navigate, parsePath, usePath } from '../lib/router';
import { BetRound } from '../modes/bet/BetRound';
import { GutRound } from '../modes/gut/GutRound';
import { MarketRound } from '../modes/market/MarketRound';
import { pickProblem, type PracticeMode } from '../modes/practicePick';
import { useProgress } from '../store/progress';
import { Button } from '../ui/controls';
import { bandColor } from '../lib/format';
import { trackEvent } from '../lib/crowd';

const MODES: { id: PracticeMode; label: string }[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'weak', label: 'Weak spots' },
  { id: 'gut', label: 'Gut Check' },
  { id: 'bet', label: 'Bet Sizing' },
  { id: 'market', label: 'Market' },
];
const SESSION = 5;

export function Practice() {
  const { query } = parsePath(usePath());
  const mode = (MODES.some((m) => m.id === query.get('mode')) ? query.get('mode') : 'mixed') as PracticeMode;
  const conceptParam = query.get('concept') as Concept | null;
  const concept = conceptParam && (CONCEPTS as readonly string[]).includes(conceptParam) ? conceptParam : undefined;
  const [n, setN] = useState(0);
  const [session] = useState(() => String(Date.now()));
  const [scores, setScores] = useState<number[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const fresh = useProgress((s) => s.fresh);
  const seedFor = (k: number) => `${session}:${mode}:${concept ?? ''}:${k}`;
  const seed = seedFor(n);
  // Picked once per problem; ratings are read at pick time so difficulty adapts between problems.
  const [problem, setProblem] = useState(() => pickProblem(mode, seedFor(0), useProgress.getState().ratings, [], concept));

  const done = scores.length > n;
  const sessionScores = scores.slice(Math.floor(n / SESSION) * SESSION, n + 1);
  const sessionEnd = done && (n + 1) % SESSION === 0;

  const onScore = (points: number) => {
    setScores((s) => (s.length > n ? s : [...s, points]));
    if ((n + 1) % SESSION === 0) trackEvent('practice_session');
    if (problem.kind === 'gut') setRecent((r) => [problem.templateId, ...r].slice(0, 4));
  };

  const advance = () => {
    setProblem(pickProblem(mode, seedFor(n + 1), useProgress.getState().ratings, recent, concept));
    setN(n + 1);
  };

  const next = (
    <div className="space-y-3">
      {sessionEnd && (
        <section className="instrument space-y-2 p-4 pop-in" data-testid="session-summary">
          <h3 className="text-xs uppercase tracking-[0.25em] text-dim">Session {Math.floor(n / SESSION) + 1} done</h3>
          <div className="flex justify-center gap-2">
            {sessionScores.map((s, i) => (
              <span key={i} className="num flex h-9 w-12 items-center justify-center rounded-md text-sm" style={{ background: 'var(--ink)', color: bandColor(s), border: `1px solid ${bandColor(s)}` }}>
                {s}
              </span>
            ))}
          </div>
          <p className="text-center text-sm">
            Average <span className="num text-you">{Math.round(sessionScores.reduce((a, b) => a + b, 0) / sessionScores.length)}</span>. Difficulty is adjusting to keep you right about 60% of the time.
          </p>
        </section>
      )}
      <Button variant="primary" className="w-full" onClick={advance} data-testid="next">
        {sessionEnd ? 'Keep going' : 'Next'}
      </Button>
    </div>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate('/')}>
          ← EDGE
        </button>
        <span className="flex items-center gap-1.5" aria-label={`Problem ${(n % SESSION) + 1} of ${SESSION}`}>
          {Array.from({ length: SESSION }, (_, i) => (
            <span key={i} className="h-1.5 w-4 rounded-full" style={{ background: i < (n % SESSION) + (done ? 1 : 0) ? 'var(--you)' : 'var(--line)' }} />
          ))}
        </span>
      </header>
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label="Practice mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => navigate(`/practice?mode=${m.id}`, true)}
            className="shrink-0 rounded-full border px-3 py-1 text-xs uppercase tracking-wider"
            style={{ borderColor: m.id === mode && !concept ? 'var(--you)' : 'var(--line)', color: m.id === mode && !concept ? 'var(--you)' : 'var(--dim)' }}
          >
            {m.label}
          </button>
        ))}
      </nav>
      {concept && (
        <p className="flex items-center justify-between rounded-md bg-panel-2 px-3 py-2 text-xs">
          <span>
            Focus: <span className="text-you">{CONCEPT_INFO[concept].title}</span>
          </span>
          <button type="button" className="text-dim underline" onClick={() => navigate('/practice?mode=mixed', true)}>
            clear
          </button>
        </p>
      )}
      {fresh.length > 0 && (
        <button type="button" className="pop-in w-full rounded-md border border-you/60 bg-you/10 px-3 py-2 text-left text-sm text-you" onClick={() => navigate('/notebook')} data-testid="notebook-toast">
          New Notebook card: {CONCEPT_INFO[fresh[fresh.length - 1]].title}
          {fresh.length > 1 ? ` (+${fresh.length - 1} more)` : ''} →
        </button>
      )}

      {problem.kind === 'bet' && <BetRound key={seed} bets={problem.bets} seed={seed} source="practice" onComplete={(r) => onScore(r.score)} next={next} />}
      {problem.kind === 'market' && <MarketRound key={seed} round={problem.round} seed={seed} source="practice" onComplete={(r) => onScore(r.score)} next={next} />}
      {problem.kind === 'gut' && <GutRound key={seed} templateId={problem.templateId} params={problem.params} seed={seed} source="practice" onComplete={(r) => onScore(r.basePoints)} next={next} />}
    </div>
  );
}
