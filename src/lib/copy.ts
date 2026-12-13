/** Microcopy. Dry, short, never condescending. */
import { fmtNum, fmtPct } from '../engine/math';
import type { AnswerKind } from '../engine/types';

export function fmtAnswer(v: number, kind: AnswerKind, unit?: string): string {
  if (kind === 'prob') return fmtPct(v);
  const n = Math.abs(v) >= 100 ? fmtNum(v, 1) : fmtNum(v, 2);
  if (unit === '$') return `$${n}`;
  return unit ? `${n} ${unit}` : n;
}

function pickLine(lines: string[], seed: number): string {
  return lines[Math.abs(Math.floor(seed)) % lines.length];
}

export function verdict(points: number, guess: string, seed: number, fell = false): string {
  if (fell) {
    return pickLine(
      [
        `Your gut said ${guess}. So does almost everyone's. That's what makes it a trap.`,
        'You walked straight into it. In good company, though.',
        `${guess} is the answer the puzzle was built to pull out of you.`,
      ],
      seed,
    );
  }
  if (points >= 95) return pickLine(['Dead on. Suspiciously good.', 'Bullseye. The simulation had nothing to add.', 'Basically exact. Show-off.'], seed);
  if (points >= 85) return pickLine(['Sharp. Your gut has been studying.', 'Very close. The dice approve.', 'That is a calibrated gut.'], seed);
  if (points >= 60) return pickLine(['In the neighbourhood. Wrong house.', 'Close enough to argue about.', 'Decent. The truth was a little further along.'], seed);
  if (points >= 35) return pickLine([`Your gut said ${guess}. The dice disagree.`, 'Some edge. Not much.', 'Right direction, wrong distance.'], seed);
  return pickLine([`Your gut said ${guess}. Reality had other plans.`, 'The simulation would like a word.', 'Bold. Incorrect, but bold.'], seed);
}

export function trapLine(fellPct: number): string {
  return `${Math.round(fellPct)}% of players walked into this one.`;
}

export const INTRO_LINE = 'Slide to your gut answer. Then watch reality play out.';
