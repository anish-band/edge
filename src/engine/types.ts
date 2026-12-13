import type { Rng } from './rng';

export const CONCEPTS = [
  'counting',
  'complement',
  'conditional',
  'bayes',
  'expectation',
  'linearity',
  'markov',
  'stopping',
  'distributions',
  'kelly',
  'market',
  'adverse-selection',
] as const;
export type Concept = (typeof CONCEPTS)[number];

/** One line of a derivation. `tex` is KaTeX source. The final step must carry `value`. */
export interface Step {
  text: string;
  tex?: string;
  key?: boolean;
  value?: number;
}

export type Illustration =
  | { kind: 'dice'; count: number; sides?: number; faces?: number[] }
  | { kind: 'coins'; count: number; pattern?: string }
  | { kind: 'cards'; count: number; highlight?: string }
  | { kind: 'urn'; balls: { color: 'red' | 'blue' | 'gold' | 'silver'; n: number }[] }
  | { kind: 'doors'; n: number; open: number }
  | { kind: 'people'; n: number; label?: string }
  | { kind: 'bus'; gaps: number[] }
  | { kind: 'stick'; marks?: number }
  | { kind: 'test'; prevalence: number }
  | { kind: 'walk'; start: number; end: number }
  | { kind: 'boxes'; boxes: string[] }
  | { kind: 'wheel'; red: number; black: number; green: number };

export type AnswerKind = 'prob' | 'ev';

export interface Prompt {
  text: string;
  illustration: Illustration;
  /** Short unit label for EV answers, e.g. "flips" or "$". */
  unit?: string;
}

/**
 * Called by simulate() so the reveal can show individual trials.
 * Every method is optional to call; simulate must behave identically with or without it.
 */
export interface Recorder {
  die(face: number, sides: number): void;
  coin(heads: boolean): void;
  card(card: number): void; // 0..51; rank = card % 13 (0 = ace), suit = floor(card / 13)
  token(label: string): void;
}

/** Trap metadata: the answer gut instinct gives, and the name of the misleading intuition. */
export interface TrapInfo<P> {
  intuitive(params: P): number;
  /** e.g. "Two doors left, so it must be 50/50." */
  fallacy: string;
}

export type JsonParams = Record<string, number | string | boolean | number[]>;

export interface Template<P extends JsonParams = JsonParams> {
  id: string;
  title: string;
  concepts: Concept[];
  isTrap: boolean;
  answer: AnswerKind;
  /** 0 (warm-up) .. 1 (hard) */
  difficulty(params: P): number;
  generate(rng: Rng, targetDifficulty: number): P;
  prompt(params: P): Prompt;
  exact(params: P): number;
  simulate(params: P, rng: Rng, rec?: Recorder): number;
  explain(params: P): Step[];
  insight: string;
  trap?: TrapInfo<P>;
  /**
   * For EV answers whose truth can be <= 0: the standard deviation of a single
   * trial, used to scale absolute error. Omit to score EV in log space.
   */
  evScale?(params: P): number;
  /** Bounds for the EV input (also used by verification as a sanity range). */
  evRange?(params: P): [number, number];
}

// Erase the param type for registries.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTemplate = Template<any>;
