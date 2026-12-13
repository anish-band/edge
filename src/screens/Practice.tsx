import { useMemo, useState } from 'react';
import { rngFrom } from '../engine/rng';
import { TEMPLATES } from '../engine/templates';
import { navigate } from '../lib/router';
import { GutRound } from '../modes/gut/GutRound';
import { Button } from '../ui/controls';

/** Phase 3 practice: endless Gut Checks. (Adaptive difficulty and other modes come later.) */
export function Practice() {
  const [n, setN] = useState(0);
  const [session] = useState(() => String(Date.now()));
  const problem = useMemo(() => {
    const rng = rngFrom('practice', session, n);
    const t = TEMPLATES[Math.floor(rng() * TEMPLATES.length)];
    return { templateId: t.id, params: t.generate(rng, 0.2 + rng() * 0.6), seed: `${session}:${n}` };
  }, [session, n]);

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-5">
      <header className="flex items-center justify-between">
        <button type="button" className="text-xs uppercase tracking-[0.25em] text-dim" onClick={() => navigate('/')}>
          ← EDGE
        </button>
        <span className="num text-xs text-dim">practice · #{n + 1}</span>
      </header>
      <GutRound
        key={problem.seed}
        {...problem}
        source="practice"
        next={
          <Button variant="primary" className="w-full" onClick={() => setN((x) => x + 1)} data-testid="next">
            Next problem
          </Button>
        }
      />
    </div>
  );
}
