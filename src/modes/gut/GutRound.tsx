import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { getTemplate } from '../../engine/templates';
import type { JsonParams } from '../../engine/types';
import { useProgress, type Source } from '../../store/progress';
import { Button } from '../../ui/controls';
import { GutProblem, type GutResult } from './GutProblem';
import { makeTwin } from './logic';
import { trackEvent } from '../../lib/crowd';

function errText(e: number, kind: 'prob' | 'ev'): string {
  return kind === 'prob' ? `${(Math.abs(e) * 100).toFixed(1)} pts` : `${Math.round(Math.abs(e) * 100)}%`;
}

/** A Gut Check plus the optional Twin, recorded for the Notebook. */
export function GutRound({
  templateId,
  params,
  seed,
  source,
  bonus,
  intro,
  label,
  onComplete,
  onCommit,
  next,
  afterReveal,
}: {
  templateId: string;
  params: JsonParams;
  seed: string;
  source: Source;
  bonus?: boolean;
  intro?: boolean;
  label?: ReactNode;
  onComplete?(r: GutResult): void;
  onCommit?(r: GutResult): void;
  /** Rendered once the main problem is revealed (e.g. a Next button). */
  next?: ReactNode;
  afterReveal?: (r: GutResult) => ReactNode;
}) {
  const t = getTemplate(templateId);
  const record = useProgress((s) => s.record);
  const [main, setMain] = useState<GutResult | null>(null);
  const [twinOn, setTwinOn] = useState(false);
  const [twin, setTwin] = useState<GutResult | null>(null);
  const twinParams = useMemo(() => makeTwin(templateId, params, seed), [templateId, params, seed]);

  const onMain = useCallback(
    (r: GutResult) => {
      setMain(r);
      record({
        t: Date.now(),
        templateId,
        concepts: t.concepts,
        signedErr: r.signedErr,
        relErr: r.relErr,
        points: r.basePoints,
        source,
        difficulty: t.difficulty(params),
      });
      onComplete?.(r);
    },
    [record, templateId, t, source, params, onComplete],
  );

  const onTwin = useCallback(
    (r: GutResult) => {
      setTwin(r);
      record({
        t: Date.now(),
        templateId,
        concepts: t.concepts,
        signedErr: r.signedErr,
        relErr: r.relErr,
        points: r.basePoints,
        source: 'twin',
        difficulty: t.difficulty(twinParams),
      });
    },
    [record, templateId, t, twinParams],
  );

  return (
    <div className="space-y-4">
      <GutProblem templateId={templateId} params={params} seed={seed} bonus={bonus} intro={intro} label={label} onResult={onMain} onCommit={onCommit} afterReveal={afterReveal} />
      {main && !twinOn && (
        <div className="flex flex-col gap-3 pop-in">
          <Button variant="truth" className="w-full" onClick={() => {
              setTwinOn(true);
              trackEvent('twin');
            }} data-testid="twin">
            Try a twin
          </Button>
          <p className="-mt-1 text-center text-xs text-dim">Same idea, new numbers{source === 'daily' ? '. Unscored' : ''}.</p>
          {next}
        </div>
      )}
      {twinOn && (
        <div className="space-y-4 border-t border-dashed border-line pt-4">
          <GutProblem
            templateId={templateId}
            params={twinParams}
            seed={`${seed}:twin`}
            label={<span className="text-[10px] uppercase tracking-[0.25em] text-truth">Twin · unscored practice</span>}
            onResult={onTwin}
            afterReveal={(r) =>
              main && Math.abs(r.relErr) < Math.abs(main.relErr) ? (
                <p className="instrument pop-in p-3 text-center text-sm">
                  Your error: <span className="num text-you">{errText(main.relErr, t.answer)}</span> → <span className="num text-truth">{errText(r.relErr, t.answer)}</span>. That's transfer.
                </p>
              ) : (
                <p className="instrument pop-in p-3 text-center text-sm text-dim">Same trap, new numbers. It takes a couple of reps.</p>
              )
            }
          />
          {twin && <div className="flex flex-col gap-3 pop-in">{next}</div>}
        </div>
      )}
    </div>
  );
}
