import { fmtNum } from '../math';
import { chooseByDifficulty, d01, defineTemplate, range, rollDie } from './util';

/** Two random breaks: P(longest piece < x). x = 1/2 is the triangle question. Also the "break the longer piece" variant. */
export const brokenStick = defineTemplate<{ x: number; variant: string }>({
  id: 'broken-stick',
  title: 'Broken stick',
  concepts: ['distributions', 'complement'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ x, variant }) => d01(variant === 'longer' ? 0.85 : 0.45 + (x === 0.5 ? 0 : 0.15)),
  generate(rng, target) {
    const all = [
      { x: 0.5, variant: 'two' },
      { x: 0.6, variant: 'two' },
      { x: 0.7, variant: 'two' },
      { x: 0.5, variant: 'longer' },
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ x, variant }) => ({
    text:
      variant === 'longer'
        ? `Snap a stick at a random point, then snap the longer piece at a random point. What's the chance the three pieces can form a triangle?`
        : x === 0.5
          ? `Snap a stick at two random points. What's the chance the three pieces can form a triangle?`
          : `Snap a stick at two random points. What's the chance no piece is longer than ${x * 100}% of the stick?`,
    illustration: { kind: 'stick', marks: 2 },
  }),
  exact: ({ x, variant }) => (variant === 'longer' ? 2 * Math.log(2) - 1 : 1 - 3 * (1 - x) ** 2),
  simulate({ x, variant }, rng, rec) {
    let a: number, b: number, c: number;
    if (variant === 'longer') {
      const u = rng();
      const long = Math.max(u, 1 - u);
      const v = rng() * long;
      a = Math.min(u, 1 - u);
      b = v;
      c = long - v;
    } else {
      const u = rng();
      const v = rng();
      const lo = Math.min(u, v);
      const hi = Math.max(u, v);
      a = lo;
      b = hi - lo;
      c = 1 - hi;
    }
    const ok = Math.max(a, b, c) < x;
    rec?.token(ok ? '△' : '✗');
    return ok ? 1 : 0;
  },
  explain({ x, variant }) {
    if (variant === 'longer') {
      const v = 2 * Math.log(2) - 1;
      return [
        { text: `Three pieces make a triangle exactly when none is longer than half the stick.` },
        {
          text: `If the first break is at distance s < 1/2 from the end, the second break must land in a window of width s inside the longer piece (length 1 − s).`,
          tex: `P(\\triangle \\mid s) = \\frac{s}{1-s}`,
          key: true,
        },
        { text: `Average over s.`, tex: `2\\int_0^{1/2} \\frac{s}{1-s}\\,ds = 2\\ln 2 - 1`, value: v },
      ];
    }
    const v = 1 - 3 * (1 - x) ** 2;
    return [
      {
        text: x === 0.5 ? `A triangle needs every piece shorter than half the stick.` : `We need every piece shorter than ${x}.`,
      },
      {
        text: `At most one piece can be too long (two would add up to more than the stick). A given piece exceeds ${x} with probability (1−${x})².`,
        tex: `P(\\text{piece} > ${x}) = (1-${x})^2 = ${fmtNum((1 - x) ** 2, 4)}`,
        key: true,
      },
      { text: `Three pieces, disjoint events, so add and subtract from 1.`, tex: `1 - 3(1-${x})^2`, value: v },
    ];
  },
  insight: 'When "bad" events can\'t overlap, P(none) = 1 − the sum of their probabilities.',
});

/** E[max] / E[min] / E[range] of n uniforms on [0, L]. */
export const uniformExtremes = defineTemplate<{ n: number; which: string }>({
  id: 'uniform-extremes',
  title: 'Random numbers',
  concepts: ['expectation', 'distributions'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ n, which }) => d01(({ max: 0.3, min: 0.35, range: 0.55 } as Record<string, number>)[which] + 0.03 * n),
  generate(rng, target) {
    const all = ['max', 'min', 'range'].flatMap((which) => range(2, 9).map((n) => ({ n, which })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, which }) => ({
    text: `Pick ${n} random numbers, uniformly between 0 and 100. What's the average ${which === 'max' ? 'largest one' : which === 'min' ? 'smallest one' : 'gap between the largest and smallest'}?`,
    illustration: { kind: 'stick', marks: n },
  }),
  evRange: () => [0, 100],
  exact: ({ n, which }) => (which === 'max' ? (100 * n) / (n + 1) : which === 'min' ? 100 / (n + 1) : (100 * (n - 1)) / (n + 1)),
  simulate({ n, which }, rng, rec) {
    let lo = 1;
    let hi = 0;
    for (let i = 0; i < n; i++) {
      const u = rng();
      if (u < lo) lo = u;
      if (u > hi) hi = u;
    }
    const v = 100 * (which === 'max' ? hi : which === 'min' ? lo : hi - lo);
    rec?.token(fmtNum(v, 1));
    return v;
  },
  explain({ n, which }) {
    const v = this.exact({ n, which });
    return [
      { text: `${n} random points cut [0, 100] into ${n + 1} pieces, and by symmetry each piece has the same average length.`, tex: `\\frac{100}{${n + 1}} \\approx ${fmtNum(100 / (n + 1), 3)}`, key: true },
      {
        text:
          which === 'max'
            ? `The largest point sits one piece short of 100.`
            : which === 'min'
              ? `The smallest point is the first piece.`
              : `Max − min spans all pieces except the two at the ends.`,
        tex: which === 'max' ? `100 \\cdot \\tfrac{${n}}{${n + 1}}` : which === 'min' ? `\\tfrac{100}{${n + 1}}` : `100 \\cdot \\tfrac{${n - 1}}{${n + 1}}`,
        value: v,
      },
    ];
  },
  insight: 'n uniform points split an interval into n+1 gaps that are equal on average.',
});

/** Symmetric random walk: expected steps to exit (0, N) from i is i(N−i). */
export const walkDuration = defineTemplate<{ i: number; N: number }>({
  id: 'walk-duration',
  title: 'Drunkard\'s walk',
  concepts: ['markov', 'expectation'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ i, N }) => d01(0.45 + 0.015 * N + (i === N / 2 ? -0.05 : 0.05)),
  generate(rng, target) {
    const all = [4, 6, 8, 10, 12].flatMap((N) => range(1, N - 1).map((i) => ({ i, N })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ i, N }) => ({
    text: `A token sits on square ${i} of a track numbered 0 to ${N}. Each turn a coin moves it one square left or right. On average, how many turns until it reaches either end?`,
    illustration: { kind: 'walk', start: i, end: N },
    unit: 'turns',
  }),
  evRange: ({ N }) => [1, N * N],
  exact: ({ i, N }) => i * (N - i),
  simulate({ i, N }, rng, rec) {
    let x = i;
    let t = 0;
    while (x > 0 && x < N) {
      const h = rng() < 0.5;
      rec?.coin(h);
      x += h ? 1 : -1;
      t++;
    }
    return t;
  },
  explain({ i, N }) {
    return [
      { text: `Let E_x be the expected turns from square x. One turn later you're at x±1.`, tex: `E_x = 1 + \\tfrac12 E_{x-1} + \\tfrac12 E_{x+1},\\; E_0 = E_{${N}} = 0` },
      { text: `The solution is a parabola that vanishes at both ends.`, tex: `E_x = x(${N} - x)`, key: true },
      { text: `At x = ${i}:`, tex: `${i} \\cdot ${N - i} = ${i * (N - i)}`, value: i * (N - i) },
    ];
  },
  insight: 'A fair random walk covers distance d in about d² steps: wandering is slow.',
});

/** Fair price of "max face pays and rerolls". */
export const explodingDie = defineTemplate<{ sides: number }>({
  id: 'exploding-die',
  title: 'Roll again',
  concepts: ['expectation', 'markov'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ sides }) => d01(0.3 + 0.03 * sides),
  generate(rng, target) {
    return chooseByDifficulty(rng, [4, 6, 8, 10, 12].map((sides) => ({ sides })), this.difficulty, target);
  },
  prompt: ({ sides }) => ({
    text: `Roll a ${sides}-sided die and win its face in dollars. If you roll a ${sides}, you also roll again and add, and so on. What's a fair price to play?`,
    illustration: { kind: 'dice', count: 1, sides, faces: [sides] },
    unit: '$',
  }),
  evRange: ({ sides }) => [1, sides * 2],
  exact: ({ sides }) => ((sides + 1) / 2) * (sides / (sides - 1)),
  simulate({ sides }, rng, rec) {
    let total = 0;
    for (;;) {
      const f = rollDie(rng, sides);
      rec?.die(f, sides);
      total += f;
      if (f !== sides) return total;
    }
  },
  explain({ sides }) {
    const mu = (sides + 1) / 2;
    const v = mu * (sides / (sides - 1));
    return [
      { text: `Call the game's value V. One roll is worth ${fmtNum(mu)} on average, and with chance 1/${sides} you get to play the whole game again.`, tex: `V = ${fmtNum(mu)} + \\tfrac{1}{${sides}} V`, key: true },
      { text: `Solve for V.`, tex: `V = ${fmtNum(mu)} \\cdot \\tfrac{${sides}}{${sides - 1}} \\approx ${fmtNum(v, 3)}`, value: v },
    ];
  },
  insight: 'When a game can restart itself, write its value in terms of itself and solve.',
});

/** Capped doubling game (St. Petersburg). */
export const cappedDoubling = defineTemplate<{ m: number }>({
  id: 'capped-doubling',
  title: 'Double or stop',
  concepts: ['expectation'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ m }) => d01(0.4 + 0.02 * m),
  generate(rng, target) {
    return chooseByDifficulty(rng, [5, 10, 15, 20].map((m) => ({ m })), this.difficulty, target);
  },
  prompt: ({ m }) => ({
    text: `A pot starts at $1. Flip a coin: heads doubles the pot, tails ends the game and you take the pot. The pot is capped at $${(2 ** m).toLocaleString()}. What's a fair price to play?`,
    illustration: { kind: 'coins', count: 3, pattern: 'HHT' },
    unit: '$',
  }),
  evRange: ({ m }) => [1, 2 ** m],
  exact: ({ m }) => m / 2 + 1,
  simulate({ m }, rng, rec) {
    let pot = 1;
    for (;;) {
      const h = rng() < 0.5;
      rec?.coin(h);
      if (!h) return Math.min(pot, 2 ** m);
      pot *= 2;
    }
  },
  explain({ m }) {
    return [
      { text: `You get $2^k if the game ends after k heads, which has probability 1/2^(k+1). Each uncapped outcome adds exactly 1/2 to the value.`, tex: `\\frac{1}{2^{k+1}} \\cdot 2^k = \\tfrac12` },
      { text: `The first ${m} outcomes (k = 0..${m - 1}) are uncapped.`, tex: `${m} \\cdot \\tfrac12 = ${m / 2}`, key: true },
      { text: `Everything after pays the cap, which happens with probability 1/2^${m}, so it adds exactly $1.`, tex: `${m / 2} + 2^{${m}}\\cdot 2^{-${m}} = ${m / 2 + 1}`, value: m / 2 + 1 },
    ];
  },
  insight: 'Huge payouts with tiny probabilities add surprisingly little. Each doubling of the cap adds only 50¢.',
});

/** E[product of dice]: independence. */
export const productDice = defineTemplate<{ n: number; sides: number }>({
  id: 'product-dice',
  title: 'Multiply',
  concepts: ['expectation', 'linearity'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ n, sides }) => d01(0.15 + 0.2 * (n - 2) + (sides === 6 ? 0 : 0.1)),
  generate(rng, target) {
    const all = [4, 6, 8].flatMap((sides) => [2, 3].map((n) => ({ n, sides })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, sides }) => ({
    text: `Roll ${n} ${sides}-sided dice and multiply the faces. What's the average product?`,
    illustration: { kind: 'dice', count: n, sides },
  }),
  evRange: ({ n, sides }) => [1, sides ** n],
  exact: ({ n, sides }) => ((sides + 1) / 2) ** n,
  simulate({ n, sides }, rng, rec) {
    let p = 1;
    for (let i = 0; i < n; i++) {
      const f = rollDie(rng, sides);
      rec?.die(f, sides);
      p *= f;
    }
    return p;
  },
  explain({ n, sides }) {
    const mu = (sides + 1) / 2;
    return [
      { text: `One die averages ${fmtNum(mu)}.` },
      { text: `For independent variables, the mean of a product is the product of the means.`, tex: `E[XY] = E[X]\\,E[Y]`, key: true },
      { text: `So:`, tex: `${fmtNum(mu)}^{${n}} = ${fmtNum(mu ** n, 4)}`, value: mu ** n },
    ];
  },
  insight: 'Independence lets expectations multiply: E[XY] = E[X]·E[Y].',
});
