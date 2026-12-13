/** Bet Sizing: bet generation, Kelly maths, bots and scoring. */
import { comb, diceSumDist, fmtNum, fmtPct } from './math';
import { pick, randInt, sampleWithoutReplacement, type Rng } from './rng';
import type { Recorder, Step } from './types';

export interface BetKind {
  id: string;
  /** Plain-language description of the winning event. */
  text: string;
  p: number;
  /** Whether the player must work p out themselves. */
  derived: boolean;
  /** How p is computed, for the why panel. */
  how: string;
  /** One trial of the winning event; used for animation and verification. */
  simulate(rng: Rng, rec?: Recorder): boolean;
}

export interface Bet {
  kind: BetKind;
  /** Net odds: win b per 1 staked. */
  b: number;
  /** Uniform in [0, 1); the bet wins iff u < p. Shared by player and bots. */
  u: number;
}

function die(rng: Rng, rec?: Recorder): number {
  const f = 1 + Math.floor(rng() * 6);
  rec?.die(f, 6);
  return f;
}

/** All the bet events we know how to describe, with exact probabilities. */
export function betKinds(): BetKind[] {
  const kinds: BetKind[] = [];
  for (const p of [0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8]) {
    kinds.push({
      id: `plain-${p}`,
      text: `You win with probability ${fmtPct(p, 0)}`,
      p,
      derived: false,
      how: `Given: p = ${fmtPct(p, 0)}.`,
      simulate: (rng, rec) => {
        const w = rng() < p;
        rec?.token(w ? 'win' : 'lose');
        return w;
      },
    });
  }
  const two = diceSumDist(2);
  for (let k = 5; k <= 11; k++) {
    let p = 0;
    for (let s = k; s <= 12; s++) p += two[s];
    const ways = Math.round(p * 36);
    kinds.push({
      id: `two-dice-${k}`,
      text: `Two dice sum to ${k} or more`,
      p,
      derived: true,
      how: `${ways} of the 36 outcomes sum to ${k}+, so p = ${ways}/36.`,
      simulate: (rng, rec) => die(rng, rec) + die(rng, rec) >= k,
    });
  }
  for (let k = 3; k <= 6; k++) {
    const p = (7 - k) / 6;
    kinds.push({
      id: `one-die-${k}`,
      text: `A die shows ${k} or higher`,
      p,
      derived: true,
      how: `${7 - k} of 6 faces win, so p = ${7 - k}/6.`,
      simulate: (rng, rec) => die(rng, rec) >= k,
    });
  }
  for (const n of [2, 3, 4]) {
    const p = 1 - (5 / 6) ** n;
    kinds.push({
      id: `six-in-${n}`,
      text: `At least one 6 in ${n} rolls`,
      p,
      derived: true,
      how: `1 − (5/6)^${n} = ${fmtNum(p, 3)}.`,
      simulate: (rng, rec) => {
        for (let i = 0; i < n; i++) if (die(rng, rec) === 6) return true;
        return false;
      },
    });
  }
  const cards: [string, string, number, (c: number) => boolean][] = [
    ['heart', 'You draw a heart', 13, (c) => Math.floor(c / 13) === 1],
    ['face', 'You draw a face card (J, Q, K)', 12, (c) => c % 13 >= 10],
    ['red', 'You draw a red card', 26, (c) => Math.floor(c / 13) === 1 || Math.floor(c / 13) === 2],
    ['ace-king', 'You draw an ace or a king', 8, (c) => c % 13 === 0 || c % 13 === 12],
    ['not-spade', 'You draw anything but a spade', 39, (c) => Math.floor(c / 13) !== 0],
  ];
  for (const [id, text, m, test] of cards) {
    kinds.push({
      id: `card-${id}`,
      text,
      p: m / 52,
      derived: true,
      how: `${m} of 52 cards win, so p = ${m}/52.`,
      simulate: (rng, rec) => {
        const c = Math.floor(rng() * 52);
        rec?.card(c);
        return test(c);
      },
    });
  }
  for (const [n, k] of [
    [3, 2],
    [4, 2],
    [4, 3],
    [5, 3],
  ]) {
    let p = 0;
    for (let j = k; j <= n; j++) p += comb(n, j) / 2 ** n;
    kinds.push({
      id: `coins-${k}-of-${n}`,
      text: `At least ${k} heads in ${n} flips`,
      p,
      derived: true,
      how: `Count sequences with ${k}+ heads out of 2^${n} = ${2 ** n}: p = ${fmtNum(p * 2 ** n)}/${2 ** n}.`,
      simulate: (rng, rec) => {
        let h = 0;
        for (let i = 0; i < n; i++) {
          const head = rng() < 0.5;
          rec?.coin(head);
          if (head) h++;
        }
        return h >= k;
      },
    });
  }
  kinds.push({
    id: 'two-cards-pair',
    text: 'Two cards dealt are a pair',
    p: 3 / 51,
    derived: true,
    how: 'Whatever the first card, 3 of the remaining 51 match it: p = 3/51.',
    simulate: (rng, rec) => {
      const [a, b] = sampleWithoutReplacement(rng, 52, 2);
      rec?.card(a);
      rec?.card(b);
      return a % 13 === b % 13;
    },
  });
  return kinds;
}

const KINDS = betKinds();
const ODDS = [0.5, 0.8, 1, 1.5, 2, 3, 4, 5, 8, 15];

export function kellyFraction(p: number, b: number): number {
  return Math.max(0, (b * p - (1 - p)) / b);
}

export function betEv(p: number, b: number): number {
  return b * p - (1 - p);
}

/** Expected log growth of bankroll per bet when staking fraction f. */
export function expectedLogGrowth(f: number, p: number, b: number): number {
  if (f <= 0) return 0;
  if (f >= 1) return p > 0 && p < 1 ? -Infinity : Math.log(1 + b);
  return p * Math.log(1 + b * f) + (1 - p) * Math.log(1 - f);
}

/**
 * Build a sequence of bets. Difficulty raises the share of derived probabilities
 * and tightens the edges. Guarantees at least half are +EV and at least one is −EV.
 */
export function generateBets(rng: Rng, count: number, difficulty: number): Bet[] {
  const bets: Bet[] = [];
  const derivedShare = Math.min(0.9, 0.1 + difficulty * 0.9);
  let positives = 0;
  let negatives = 0;
  let guard = 0;
  while (bets.length < count && guard++ < 10_000) {
    const wantDerived = rng() < derivedShare;
    const kind = pick(rng, KINDS.filter((k) => k.derived === wantDerived));
    const b = pick(rng, ODDS);
    const ev = betEv(kind.p, b);
    const f = kellyFraction(kind.p, b);
    if (Math.abs(ev) < 0.03) continue; // too close to call; not a fair test
    if (f > 0.6) continue; // huge edges are unrealistic and boring
    if (ev < -0.5) continue; // obviously terrible
    if (ev > 1) continue; // free money isn't a sizing question
    const remaining = count - bets.length;
    const needPos = Math.ceil(count / 2) - positives;
    const needNeg = 1 - negatives;
    if (ev < 0 && remaining <= needPos) continue;
    if (ev > 0 && remaining <= needNeg && needNeg > 0) continue;
    if (ev < 0 && negatives >= Math.ceil(count / 3)) continue;
    if (ev > 0) positives++;
    else negatives++;
    bets.push({ kind, b, u: rng() });
  }
  return bets;
}

export interface BankrollPath {
  name: string;
  values: number[];
  fractions: number[];
}

export const START_BANKROLL = 1000;

export function runPath(name: string, bets: Bet[], fractions: number[], start = START_BANKROLL): BankrollPath {
  const values = [start];
  let w = start;
  bets.forEach((bet, i) => {
    const f = Math.min(1, Math.max(0, fractions[i] ?? 0));
    const win = bet.u < bet.kind.p;
    w = win ? w * (1 + bet.b * f) : w * (1 - f);
    if (w < 0.01) w = 0;
    values.push(w);
  });
  return { name, values, fractions };
}

export function botFractions(bets: Bet[]): Record<'kelly' | 'half' | 'allin', number[]> {
  return {
    kelly: bets.map((b) => kellyFraction(b.kind.p, b.b)),
    half: bets.map((b) => kellyFraction(b.kind.p, b.b) / 2),
    allin: bets.map((b) => (betEv(b.kind.p, b.b) > 0 ? 1 : 0)),
  };
}

/**
 * Score = expected log-growth of your stakes as a share of Kelly's, 0..100.
 * Expected (not realised) growth, so the score rewards decisions, not luck.
 * Half-Kelly scores ~75; betting twice Kelly scores ~0.
 */
export function scoreBets(bets: Bet[], fractions: number[]): number {
  let gPlayer = 0;
  let gKelly = 0;
  bets.forEach((bet, i) => {
    const { p } = bet.kind;
    gPlayer += expectedLogGrowth(fractions[i] ?? 0, p, bet.b);
    gKelly += expectedLogGrowth(kellyFraction(p, bet.b), p, bet.b);
  });
  if (!(gKelly > 0)) return 0;
  if (!Number.isFinite(gPlayer)) return 0;
  return Math.round(100 * Math.max(0, Math.min(1, gPlayer / gKelly)));
}

export function oddsLabel(b: number): string {
  if (Number.isInteger(b)) return `${b}:1`;
  // e.g. 1.5 -> 3:2, 0.5 -> 1:2, 0.8 -> 4:5
  for (let d = 2; d <= 10; d++) if (Number.isInteger(Math.round(b * d * 1e9) / 1e9)) return `${Math.round(b * d)}:${d}`;
  return `${fmtNum(b)}:1`;
}

export function explainBet(bet: Bet, f: number): Step[] {
  const { p } = bet.kind;
  const q = 1 - p;
  const ev = betEv(p, bet.b);
  const k = kellyFraction(p, bet.b);
  const steps: Step[] = [{ text: bet.kind.how }];
  steps.push({
    text: `Expected profit per $1 staked:`,
    tex: `${fmtNum(bet.b)} \\cdot ${fmtNum(p, 3)} - ${fmtNum(q, 3)} = ${fmtNum(ev, 3)}`,
    key: ev <= 0,
  });
  if (ev <= 0) {
    steps.push({
      text: f > 0 ? `Negative EV: every dollar on this bet loses money on average. The right stake is 0.` : `Negative EV, so you correctly passed.`,
      value: 0,
    });
  } else {
    steps.push({
      text: `Kelly stakes edge ÷ odds: the fraction that maximises long-run growth.`,
      tex: `f^* = \\frac{bp - q}{b} = \\frac{${fmtNum(ev, 3)}}{${fmtNum(bet.b)}} = ${fmtPct(k).replace('%', '\\%')}`,
      key: true,
      value: k,
    });
  }
  return steps;
}

export type BetTok = { k: 'die'; face: number } | { k: 'coin'; h: boolean } | { k: 'card'; c: number } | { k: 'tok'; label: string };

/** A picture of the bet resolving that agrees with the seeded outcome (rejection-sampled). */
export function betVisual(bet: Bet, seed: string, rngFactory: (s: string) => Rng): BetTok[] {
  const win = bet.u < bet.kind.p;
  const rng = rngFactory(seed);
  for (let i = 0; i < 500; i++) {
    const toks: BetTok[] = [];
    const rec: Recorder = {
      die: (face) => toks.push({ k: 'die', face }),
      coin: (h) => toks.push({ k: 'coin', h }),
      card: (c) => toks.push({ k: 'card', c }),
      token: (label) => toks.push({ k: 'tok', label }),
    };
    if (bet.kind.simulate(rng, rec) === win) return toks;
  }
  return [{ k: 'tok', label: win ? 'win' : 'lose' }];
}

/** Random bet stream for Practice sessions. */
export function practiceBetCount(rng: Rng): number {
  return randInt(rng, 10, 12);
}
