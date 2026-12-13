import { diceSumDist, fmtNum, harmonic } from '../math';
import { chooseByDifficulty, d01, defineTemplate, range, rollDie } from './util';

/** P(sum of n dice = k) */
export const diceSum = defineTemplate<{ n: number; k: number }>({
  id: 'dice-sum',
  title: 'Exact sum',
  concepts: ['counting', 'distributions'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ n, k }) => {
    const mean = 3.5 * n;
    const half = (6 * n - n) / 2;
    return d01(0.05 + 0.28 * (n - 2) + 0.3 * (Math.abs(k - mean) / half));
  },
  generate(rng, target) {
    const all = [2, 3, 4].flatMap((n) => range(n + 1, 6 * n - 1).map((k) => ({ n, k })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, k }) => ({
    text: `Roll ${n} dice. What's the chance they add up to exactly ${k}?`,
    illustration: { kind: 'dice', count: n },
  }),
  exact: ({ n, k }) => diceSumDist(n)[k],
  simulate({ n, k }, rng, rec) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const f = rollDie(rng);
      rec?.die(f, 6);
      s += f;
    }
    return s === k ? 1 : 0;
  },
  explain({ n, k }) {
    const total = 6 ** n;
    const ways = Math.round(diceSumDist(n)[k] * total);
    return [
      { text: `Every one of the outcomes is equally likely.`, tex: `6^{${n}} = ${total}` },
      {
        text: `Count the outcomes that sum to ${k}. Sums near the middle (${fmtNum(3.5 * n)}) have the most.`,
        tex: `\\#\\{\\text{sum}=${k}\\} = ${ways}`,
        key: true,
      },
      { text: `Divide.`, tex: `\\frac{${ways}}{${total}}`, value: ways / total },
    ];
  },
  insight: 'Count the favourable outcomes, divide by the total. Middle sums have the most ways to happen.',
});

/** P(at least one six in n rolls) — or a double six with two dice. */
export const atLeastOne = defineTemplate<{ n: number; double: boolean }>({
  id: 'at-least-one',
  title: 'At least once',
  concepts: ['complement'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ n, double }) => d01(double ? 0.55 + n / 120 : 0.1 + n / 30),
  generate(rng, target) {
    const all = [
      ...range(2, 10).map((n) => ({ n, double: false })),
      ...[12, 18, 24, 30, 36].map((n) => ({ n, double: true })),
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, double }) => ({
    text: double
      ? `Roll a pair of dice ${n} times. What's the chance of at least one double six?`
      : `Roll a die ${n} times. What's the chance you see at least one 6?`,
    illustration: { kind: 'dice', count: double ? 2 : 1, faces: double ? [6, 6] : [6] },
  }),
  exact: ({ n, double }) => 1 - (double ? 35 / 36 : 5 / 6) ** n,
  simulate({ n, double }, rng, rec) {
    for (let i = 0; i < n; i++) {
      if (double) {
        const a = rollDie(rng);
        const b = rollDie(rng);
        rec?.die(a, 6);
        rec?.die(b, 6);
        if (a === 6 && b === 6) return 1;
      } else {
        const a = rollDie(rng);
        rec?.die(a, 6);
        if (a === 6) return 1;
      }
    }
    return 0;
  },
  explain({ n, double }) {
    const q = double ? '35/36' : '5/6';
    const qv = double ? 35 / 36 : 5 / 6;
    const miss = qv ** n;
    return [
      { text: `"At least one" is hard to count directly. Flip it: what's the chance of *none*?` },
      { text: `One ${double ? 'roll of the pair' : 'roll'} misses with probability ${q}.`, tex: `P(\\text{miss}) = ${double ? '\\tfrac{35}{36}' : '\\tfrac{5}{6}'}` },
      {
        text: `All ${n} miss (independent rolls multiply).`,
        tex: `\\left(${q}\\right)^{${n}} \\approx ${miss.toFixed(4)}`,
        key: true,
      },
      { text: `Subtract from 1.`, tex: `1 - ${miss.toFixed(4)}`, value: 1 - miss },
    ];
  },
  insight: '"At least one" = 1 − P(none). Probabilities of independent misses multiply.',
});

/** E[max of n dice] */
export const maxOfDice = defineTemplate<{ n: number; sides: number }>({
  id: 'max-of-dice',
  title: 'Highest roll',
  concepts: ['expectation', 'distributions'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ n, sides }) => d01(0.15 + 0.12 * (n - 2) + (sides === 6 ? 0 : 0.15)),
  generate(rng, target) {
    const all = [6, 8, 12].flatMap((sides) => range(2, 5).map((n) => ({ n, sides })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, sides }) => ({
    text: `Roll ${n} ${sides}-sided dice and keep the highest. What's its average value?`,
    illustration: { kind: 'dice', count: n, sides },
  }),
  evRange: ({ sides }) => [1, sides],
  exact({ n, sides }) {
    let e = 0;
    for (let k = 1; k <= sides; k++) e += 1 - ((k - 1) / sides) ** n;
    return e;
  },
  simulate({ n, sides }, rng, rec) {
    let m = 0;
    for (let i = 0; i < n; i++) {
      const f = rollDie(rng, sides);
      rec?.die(f, sides);
      if (f > m) m = f;
    }
    return m;
  },
  explain({ n, sides }) {
    const e = this.exact({ n, sides });
    return [
      { text: `The max is below k only if *every* die is below k.`, tex: `P(\\max < k) = \\left(\\tfrac{k-1}{${sides}}\\right)^{${n}}` },
      {
        text: `For a whole-number variable, the mean is the sum of tail probabilities.`,
        tex: `E[\\max] = \\sum_{k=1}^{${sides}} P(\\max \\ge k)`,
        key: true,
      },
      {
        text: `Add up the ${sides} terms.`,
        tex: `\\sum_{k=1}^{${sides}} \\left(1 - \\left(\\tfrac{k-1}{${sides}}\\right)^{${n}}\\right) \\approx ${e.toFixed(3)}`,
        value: e,
      },
    ];
  },
  insight: 'For counts, E[X] = Σ P(X ≥ k). And "max < k" means every single draw is < k.',
});

function rerollValues(sides: number, r: number): number[] {
  // v[j] = value of the game with j rerolls still available, *before* rolling.
  const v = [(sides + 1) / 2];
  for (let j = 1; j <= r; j++) {
    const prev = v[j - 1];
    let s = 0;
    for (let f = 1; f <= sides; f++) s += Math.max(f, prev);
    v.push(s / sides);
  }
  return v;
}

/** Optimal stopping: roll, optionally reroll up to r times, keep the last. */
export const reroll = defineTemplate<{ sides: number; r: number }>({
  id: 'reroll',
  title: 'Reroll or keep',
  concepts: ['stopping', 'expectation'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ sides, r }) => d01(0.3 + 0.12 * (r - 1) + (sides === 6 ? 0 : 0.15)),
  generate(rng, target) {
    const all = [6, 10, 20].flatMap((sides) => range(1, 3).map((r) => ({ sides, r })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ sides, r }) => ({
    text: `You're paid the face of a ${sides}-sided die. After any roll you may reroll, up to ${r} reroll${r > 1 ? 's' : ''} total, but you must keep the last roll. Playing perfectly, what's the game worth?`,
    illustration: { kind: 'dice', count: 1, sides },
    unit: '$',
  }),
  evRange: ({ sides }) => [1, sides],
  exact: ({ sides, r }) => rerollValues(sides, r)[r],
  simulate({ sides, r }, rng, rec) {
    const v = rerollValues(sides, r);
    for (let left = r; ; left--) {
      const f = rollDie(rng, sides);
      rec?.die(f, sides);
      if (left === 0 || f >= v[left - 1]) return f;
    }
  },
  explain({ sides, r }) {
    const v = rerollValues(sides, r);
    const steps = [
      { text: `Work backwards. With no rerolls left, a roll is worth its average.`, tex: `V_0 = ${fmtNum(v[0], 3)}` },
    ] as { text: string; tex?: string; key?: boolean; value?: number }[];
    for (let j = 1; j <= r; j++) {
      steps.push({
        text: `With ${j} reroll${j > 1 ? 's' : ''} left, keep any roll that beats ${fmtNum(v[j - 1], 3)}; otherwise reroll.`,
        tex: `V_${j} = E[\\max(X, V_${j - 1})] = ${fmtNum(v[j], 4)}`,
        key: j === 1,
      });
    }
    steps[steps.length - 1].value = v[r];
    return steps;
  },
  insight: 'Optimal stopping: keep a result exactly when it beats the value of continuing. Solve from the last decision backwards.',
});

/** Coupon collector: rolls until every face has appeared. */
export const allFaces = defineTemplate<{ n: number; skin: string }>({
  id: 'coupon',
  title: 'Collect them all',
  concepts: ['linearity', 'expectation', 'markov'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ n }) => d01(0.1 + (n - 3) * 0.08),
  generate(rng, target) {
    const all = [
      ...[4, 6, 8].map((n) => ({ n, skin: 'die' })),
      ...[3, 5, 7, 10].map((n) => ({ n, skin: 'toy' })),
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, skin }) => ({
    text:
      skin === 'die'
        ? `Keep rolling a ${n}-sided die until every face has shown up at least once. How many rolls does that take on average?`
        : `Each cereal box holds one of ${n} toys, all equally likely. How many boxes do you expect to open to get the full set?`,
    illustration: skin === 'die' ? { kind: 'dice', count: 1, sides: n } : { kind: 'people', n, label: 'toys' },
    unit: skin === 'die' ? 'rolls' : 'boxes',
  }),
  evRange: ({ n }) => [n, n * 10],
  exact: ({ n }) => n * harmonic(n),
  simulate({ n, skin }, rng, rec) {
    let seen = 0;
    let have = 0;
    let t = 0;
    while (have < n) {
      const f = Math.floor(rng() * n);
      if (skin === 'die') rec?.die(f + 1, n);
      else rec?.token(`#${f + 1}`);
      t++;
      if (!(seen & (1 << f))) {
        seen |= 1 << f;
        have++;
      }
    }
    return t;
  },
  explain({ n }) {
    const e = n * harmonic(n);
    return [
      { text: `Split the wait into stages: stage i is waiting for something new when you already have i.` },
      {
        text: `Each try is new with chance (n−i)/n, so that stage takes n/(n−i) tries on average.`,
        tex: `E[T_i] = \\frac{${n}}{${n} - i}`,
      },
      {
        text: `Linearity: add the stages. The last one alone takes ${n} tries.`,
        tex: `\\sum_{i=0}^{${n - 1}} \\frac{${n}}{${n}-i} = ${n}\\left(1 + \\tfrac12 + \\dots + \\tfrac1{${n}}\\right)`,
        key: true,
      },
      { text: `Which comes to:`, tex: `\\approx ${e.toFixed(3)}`, value: e },
    ];
  },
  insight: 'Break a long wait into stages and add their means. The final missing item costs the most.',
});

/** E[distinct faces in n rolls] via indicators. */
export const distinctFaces = defineTemplate<{ n: number; sides: number }>({
  id: 'distinct-faces',
  title: 'How many different',
  concepts: ['linearity', 'expectation'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ n, sides }) => d01(0.35 + 0.04 * n + (sides === 6 ? 0 : 0.1)),
  generate(rng, target) {
    const all = [6, 10, 20].flatMap((sides) => range(3, 10).map((n) => ({ n, sides })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, sides }) => ({
    text: `Roll a ${sides}-sided die ${n} times. On average, how many different faces show up?`,
    illustration: { kind: 'dice', count: Math.min(n, 4), sides },
    unit: 'faces',
  }),
  evRange: ({ n, sides }) => [1, Math.min(n, sides)],
  exact: ({ n, sides }) => sides * (1 - (1 - 1 / sides) ** n),
  simulate({ n, sides }, rng, rec) {
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      const f = rollDie(rng, sides);
      rec?.die(f, sides);
      seen.add(f);
    }
    return seen.size;
  },
  explain({ n, sides }) {
    const miss = (1 - 1 / sides) ** n;
    return [
      { text: `Give each face an indicator: 1 if it ever appears. The count is the sum of the indicators.` },
      {
        text: `A particular face never appears with probability`,
        tex: `\\left(1 - \\tfrac1{${sides}}\\right)^{${n}} \\approx ${miss.toFixed(4)}`,
      },
      {
        text: `Linearity of expectation doesn't care that the indicators are dependent.`,
        tex: `E = ${sides}\\left(1 - ${miss.toFixed(4)}\\right)`,
        key: true,
        value: sides * (1 - miss),
      },
    ];
  },
  insight: 'Write a count as a sum of 0/1 indicators; its mean is the sum of their probabilities, dependence or not.',
});
