import { binomPmf, comb, fmtNum } from '../math';
import type { Step } from '../types';
import { chooseByDifficulty, d01, defineTemplate, range } from './util';

/** P(exactly k heads in n) or P(at least k heads in n). */
export const kHeads = defineTemplate<{ n: number; k: number; atLeast: boolean }>({
  id: 'k-heads',
  title: 'Heads count',
  concepts: ['counting', 'distributions'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ n, k, atLeast }) =>
    d01(0.1 + 0.04 * (n - 4) + 0.25 * Math.abs(k - n / 2) / (n / 2) + (atLeast ? 0.15 : 0)),
  generate(rng, target) {
    const all = range(4, 12).flatMap((n) =>
      range(1, n - 1).flatMap((k) => [
        { n, k, atLeast: false },
        { n, k, atLeast: true },
      ]),
    );
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, k, atLeast }) => ({
    text: `Flip a fair coin ${n} times. What's the chance of ${atLeast ? 'at least' : 'exactly'} ${k} heads?`,
    illustration: { kind: 'coins', count: Math.min(n, 6) },
  }),
  exact({ n, k, atLeast }) {
    if (!atLeast) return binomPmf(n, k, 0.5);
    let s = 0;
    for (let j = k; j <= n; j++) s += binomPmf(n, j, 0.5);
    return s;
  },
  simulate({ n, k, atLeast }, rng, rec) {
    let h = 0;
    for (let i = 0; i < n; i++) {
      const head = rng() < 0.5;
      rec?.coin(head);
      if (head) h++;
    }
    return (atLeast ? h >= k : h === k) ? 1 : 0;
  },
  explain({ n, k, atLeast }) {
    const total = 2 ** n;
    if (!atLeast) {
      const ways = comb(n, k);
      return [
        { text: `All sequences of ${n} flips are equally likely.`, tex: `2^{${n}} = ${total}` },
        { text: `Choose which ${k} flips are heads.`, tex: `\\binom{${n}}{${k}} = ${ways}`, key: true },
        { text: `Divide.`, tex: `\\frac{${ways}}{${total}}`, value: ways / total },
      ];
    }
    let ways = 0;
    for (let j = k; j <= n; j++) ways += comb(n, j);
    return [
      { text: `All sequences of ${n} flips are equally likely.`, tex: `2^{${n}} = ${total}` },
      {
        text: `Add up the ways to get ${k}, ${k + 1}, … ${n} heads.`,
        tex: `\\sum_{j=${k}}^{${n}} \\binom{${n}}{j} = ${ways}`,
        key: true,
      },
      { text: `Divide.`, tex: `\\frac{${ways}}{${total}}`, value: ways / total },
    ];
  },
  insight: 'Exactly-k-of-n counts are binomial coefficients: choose the positions, divide by 2ⁿ.',
});

/** P(a run of at least k heads somewhere in n flips). DP on current run length. */
function runProb(n: number, k: number): number {
  // state[j] = P(no run yet, current trailing run = j)
  let state = new Array(k).fill(0);
  state[0] = 1;
  for (let i = 0; i < n; i++) {
    const next = new Array(k).fill(0);
    for (let j = 0; j < k; j++) {
      next[0] += state[j] * 0.5;
      if (j + 1 < k) next[j + 1] += state[j] * 0.5;
    }
    state = next;
  }
  return 1 - state.reduce((a, b) => a + b, 0);
}

function runSim(n: number, k: number, rng: () => number, rec?: { coin(h: boolean): void }): number {
  let run = 0;
  for (let i = 0; i < n; i++) {
    const h = rng() < 0.5;
    rec?.coin(h);
    run = h ? run + 1 : 0;
    if (run >= k) return 1;
  }
  return 0;
}

function runExplain(n: number, k: number): Step[] {
  const p = runProb(n, k);
  return [
    { text: `Track one number as you flip: the length of the current streak of heads (0 to ${k - 1}).` },
    {
      text: `Each flip either extends the streak (heads) or resets it to 0 (tails). Reaching ${k} means you're done.`,
      tex: `j \\to j+1 \\text{ or } 0, \\text{ each } \\tfrac12`,
      key: true,
    },
    {
      text: `Run that chain for ${n} flips and take the chance of never having hit ${k}.`,
      tex: `P(\\text{no run}) \\approx ${(1 - p).toFixed(4)}`,
    },
    { text: `So a run shows up with probability`, tex: `1 - ${(1 - p).toFixed(4)}`, value: p },
  ];
}

export const runOfHeads = defineTemplate<{ n: number; k: number }>({
  id: 'run-of-heads',
  title: 'Streak',
  concepts: ['markov', 'complement'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ n, k }) => d01(0.25 + 0.02 * n + 0.08 * (k - 2)),
  generate(rng, target) {
    const all = range(5, 16).flatMap((n) => range(2, 4).map((k) => ({ n, k })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, k }) => ({
    text: `Flip a fair coin ${n} times. What's the chance you get ${k} or more heads in a row somewhere?`,
    illustration: { kind: 'coins', count: Math.min(n, 6), pattern: 'H'.repeat(k) },
  }),
  exact: ({ n, k }) => runProb(n, k),
  simulate: ({ n, k }, rng, rec) => runSim(n, k, rng, rec),
  explain: ({ n, k }) => runExplain(n, k),
  insight: 'Streak questions become a small Markov chain: the only state you need is the current run length.',
});

/** Trap: long streaks are far more common than people expect. */
export const streaksTrap = defineTemplate<{ n: number; k: number }>({
  id: 'streaks-trap',
  title: 'Hot hand',
  concepts: ['markov', 'complement'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, k }) => d01(0.3 + n / 400 + 0.06 * (k - 4)),
  generate(rng, target) {
    const all = [30, 50, 80, 100].flatMap((n) => range(5, 7).map((k) => ({ n, k })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, k }) => ({
    text: `A fair coin is flipped ${n} times. What's the chance that somewhere in there it lands heads ${k} times in a row?`,
    illustration: { kind: 'coins', count: 6, pattern: 'H'.repeat(Math.min(k, 6)) },
  }),
  exact: ({ n, k }) => runProb(n, k),
  simulate: ({ n, k }, rng, rec) => runSim(n, k, rng, rec),
  explain({ n, k }) {
    const steps = runExplain(n, k);
    steps.unshift({
      text: `The trap: treating the ${n} flips as ${Math.floor(n / k)} separate blocks of ${k}. Streaks can start at *any* of ~${n - k + 1} positions, and they overlap.`,
    });
    return steps;
  },
  trap: {
    intuitive: ({ n, k }) => 1 - (1 - 0.5 ** k) ** Math.floor(n / k),
    fallacy: 'Counting only non-overlapping blocks, so long streaks feel rare.',
  },
  insight: 'Long streaks in random data are normal. There are many more places for a streak to start than it feels like.',
});

/** Gambler's ruin: start with i, quit at N or 0. */
export const gamblersRuin = defineTemplate<{ i: number; N: number; game: string }>({
  id: 'gamblers-ruin',
  title: 'Ruin',
  concepts: ['markov', 'conditional'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ i, N, game }) => d01((game === 'fair' ? 0.15 : 0.55) + 0.01 * N + (i === N / 2 ? -0.05 : 0)),
  generate(rng, target) {
    const all = ['fair', 'roulette'].flatMap((game) =>
      [6, 10, 20].flatMap((N) => range(1, N - 1).map((i) => ({ i, N, game }))),
    );
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ i, N, game }) => ({
    text:
      game === 'fair'
        ? `You have $${i} and bet $1 at a time on fair coin flips. You stop when you reach $${N} or go broke. What's the chance you reach $${N}?`
        : `You have $${i} and bet $1 at a time on red in roulette (18 of 38 slots win). You stop at $${N} or broke. What's the chance you reach $${N}?`,
    illustration: { kind: 'walk', start: i, end: N },
  }),
  exact({ i, N, game }) {
    if (game === 'fair') return i / N;
    const p = 18 / 38;
    const r = (1 - p) / p;
    return (1 - r ** i) / (1 - r ** N);
  },
  simulate({ i, N, game }, rng, rec) {
    const p = game === 'fair' ? 0.5 : 18 / 38;
    let x = i;
    while (x > 0 && x < N) {
      const w = rng() < p;
      rec?.coin(w);
      x += w ? 1 : -1;
    }
    return x === N ? 1 : 0;
  },
  explain({ i, N, game }) {
    if (game === 'fair') {
      return [
        { text: `A fair game keeps your expected bankroll constant, no matter when you stop.` },
        { text: `At the end you hold $${N} with probability p, else $0.`, tex: `p\\cdot ${N} + (1-p)\\cdot 0 = ${i}`, key: true },
        { text: `Solve for p.`, tex: `p = \\tfrac{${i}}{${N}}`, value: i / N },
      ];
    }
    const p = 18 / 38;
    const r = (1 - p) / p;
    const v = (1 - r ** i) / (1 - r ** N);
    return [
      { text: `Let P_x be the chance of reaching $${N} from $x. One step later you're at x+1 or x−1.`, tex: `P_x = \\tfrac{18}{38}P_{x+1} + \\tfrac{20}{38}P_{x-1}` },
      {
        text: `The solution of that recurrence uses the odds ratio r = q/p = 10/9.`,
        tex: `P_x = \\frac{1 - r^{x}}{1 - r^{${N}}}`,
        key: true,
      },
      { text: `Plug in x = ${i}.`, tex: `\\frac{1 - (10/9)^{${i}}}{1 - (10/9)^{${N}}} \\approx ${fmtNum(v, 4)}`, value: v },
    ];
  },
  insight: 'In a fair game, P(win) = start / target. A small house edge compounds: the further the target, the worse it gets.',
});

/** Conway's formula: E[flips until pattern] = Σ 2^k over k where prefix_k == suffix_k. */
function patternWait(pat: string): number {
  let e = 0;
  for (let k = 1; k <= pat.length; k++) if (pat.slice(0, k) === pat.slice(pat.length - k)) e += 2 ** k;
  return e;
}

/** Trap: HH takes longer than HT. */
export const patternTrap = defineTemplate<{ pattern: string }>({
  id: 'pattern-wait',
  title: 'Waiting for a pattern',
  concepts: ['markov', 'expectation'],
  isTrap: true,
  answer: 'ev',
  difficulty: ({ pattern }) => d01(0.2 + 0.15 * (pattern.length - 2) + (pattern.length === 3 && pattern[0] !== pattern[1] ? 0.1 : 0)),
  generate(rng, target) {
    const all = ['HH', 'TT', 'HHH', 'HTH', 'THT', 'HHHH', 'HTHT'].map((pattern) => ({ pattern }));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ pattern }) => {
    const plain = pattern.length === 2 ? (pattern[0] === 'H' ? 'HT' : 'TH') : pattern.length === 3 ? 'HTT' : 'HHHT';
    return {
      text: `Flipping a fair coin, it takes ${patternWait(plain)} flips on average to see ${plain}. How many flips, on average, until you see ${pattern}?`,
      illustration: { kind: 'coins', count: pattern.length, pattern },
      unit: 'flips',
    };
  },
  evRange: ({ pattern }) => [pattern.length, 2 ** (pattern.length + 2)],
  exact: ({ pattern }) => patternWait(pattern),
  simulate({ pattern }, rng, rec) {
    const L = pattern.length;
    let target = 0;
    for (const c of pattern) target = (target << 1) | (c === 'H' ? 1 : 0);
    const mask = (1 << L) - 1;
    let window = 0;
    let t = 0;
    for (;;) {
      const h = rng() < 0.5;
      rec?.coin(h);
      t++;
      window = ((window << 1) | (h ? 1 : 0)) & mask;
      if (t >= L && window === target) return t;
    }
  },
  explain({ pattern }) {
    const terms: string[] = [];
    for (let k = 1; k <= pattern.length; k++)
      if (pattern.slice(0, k) === pattern.slice(pattern.length - k)) terms.push(`2^{${k}}`);
    const e = patternWait(pattern);
    return [
      {
        text: `The trap: every ${pattern.length}-flip pattern is equally likely at any given spot, so it feels like they should take equally long.`,
      },
      {
        text: `${pattern} overlaps with itself, so its appearances can share flips and clump together. Same long-run frequency, but bunched up, means longer gaps between bunches, including the wait for the first one.`,
        key: true,
      },
      {
        text: `Conway's rule: add 2^k for every k where the first k flips of the pattern equal the last k.`,
        tex: `E = ${terms.join(' + ')} = ${e}`,
        value: e,
      },
    ];
  },
  trap: {
    intuitive: ({ pattern }) => 2 ** pattern.length,
    fallacy: 'Same length, same probability per spot, so surely the same wait.',
  },
  insight: 'Patterns that overlap themselves (HH, HTH) take longer to show up: their appearances clump together.',
});
