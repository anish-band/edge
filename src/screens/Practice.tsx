import { useMemo, useState } from 'react';
import { generateBets, practiceBetCount } from '../engine/bets';
import { generateMarket } from '../engine/market';
import { rngFrom } from '../engine/rng';
import { TEMPLATES } from '../engine/templates';
import { navigate, parsePath, usePath } from '../lib/router';
import { BetRound } from '../modes/bet/BetRound';
import { GutRound } from '../modes/gut/GutRound';
import { MarketRound } from '../modes/market/MarketRound';
import { Button } from '../ui/controls';

type Mode = 'gut' | 'bet' | 'market';
const MODES: { id: Mode; label: string }[] = [
  { id: 'gut', label: 'Gut Check' },
  { id: 'bet', label: 'Bet Sizing' },
  { id: 'market', label: 'Market' },
];

export function Practice() {
  const { query } = parsePath(usePath());
  const mode = (query.get('mode') as Mode) || 'gut';
  const [n, setN] = useState(0);
  const [session] = useState(() => String(Date.now()));
  const seed = `${session}:${mode}:${n}`;

  const gut = useMemo(() => {
    const rng = rngFrom('practice', seed);
    const t = TEMPLATES[Math.floor(rng() * TEMPLATES.length)];
    return { templateId: t.id, params: t.generate(rng, 0.2 + rng() * 0.6) };
  }, [seed]);
  const bets = useMemo(() => {
    const rng = rngFrom('practice-bets', seed);
    return generateBets(rng, practiceBetCount(rng), 0.5);
  }, [seed]);

  const market = useMemo(() => generateMarket(rngFrom('practice-market', seed), 0.5), [seed]);

  const next = (
    <Button variant="primary" className="w-full" onClick={() => setN((x) => x + 1)} data-testid="next">
      {mode === 'bet' ? 'New bankroll' : mode === 'market' ? 'Next market' : 'Next problem'}
    </Button>
  );

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate('/')}>
          ← EDGE
        </button>
        <span className="num text-xs text-dim">practice · #{n + 1}</span>
      </header>
      <nav className="flex gap-2" aria-label="Practice mode">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => navigate(`/practice?mode=${m.id}`, true)}
            className="rounded-full border px-3 py-1 text-xs uppercase tracking-wider"
            style={{ borderColor: m.id === mode ? 'var(--you)' : 'var(--line)', color: m.id === mode ? 'var(--you)' : 'var(--dim)' }}
          >
            {m.label}
          </button>
        ))}
      </nav>
      {mode === 'bet' ? (
        <BetRound key={seed} bets={bets} seed={seed} source="practice" next={next} />
      ) : mode === 'market' ? (
        <MarketRound key={seed} round={market} seed={seed} source="practice" next={next} />
      ) : (
        <GutRound key={seed} {...gut} seed={seed} source="practice" next={next} />
      )}
    </div>
  );
}
