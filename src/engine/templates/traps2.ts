import { fmtNum } from '../math';
import { chooseByDifficulty, d01, defineTemplate } from './util';

/** Conway's correlation: sum of 2^k over k where the last k of a equal the first k of b. */
function corr(a: string, b: string): number {
  let s = 0;
  for (let k = 1; k <= Math.min(a.length, b.length); k++) if (a.slice(a.length - k) === b.slice(0, k)) s += 2 ** k;
  return s;
}

/** P(pattern a appears before pattern b) in fair coin flips (Conway's formula). */
export function firstProb(a: string, b: string): number {
  const oddsA = corr(b, b) - corr(b, a);
  const oddsB = corr(a, a) - corr(a, b);
  return oddsA / (oddsA + oddsB);
}

const PAIRS: [string, string][] = [
  ['HH', 'TH'],
  ['TT', 'HT'],
  ['HHT', 'THH'],
  ['HHT', 'HTH'],
  ['TTH', 'HTT'],
  ['HTH', 'HHT'],
  ['HHH', 'THH'],
];

/** Trap: Penney's game. Equally likely patterns are not equally likely to come first. */
export const firstPattern = defineTemplate<{ a: string; b: string }>({
  id: 'first-pattern',
  title: 'Which comes first',
  concepts: ['markov', 'conditional'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ a }) => d01(0.3 + 0.2 * (a.length - 2)),
  generate(rng, target) {
    return chooseByDifficulty(rng, PAIRS.map(([a, b]) => ({ a, b })), this.difficulty, target);
  },
  prompt: ({ a, b }) => ({
    text: `Flip a fair coin until either ${a} or ${b} shows up (consecutive flips). Both are equally likely at any given spot. What's the chance ${a} shows up first?`,
    illustration: { kind: 'coins', count: a.length, pattern: a },
  }),
  exact: ({ a, b }) => firstProb(a, b),
  simulate({ a, b }, rng, rec) {
    let w = '';
    for (;;) {
      const h = rng() < 0.5;
      rec?.coin(h);
      w = (w + (h ? 'H' : 'T')).slice(-Math.max(a.length, b.length));
      if (w.endsWith(a)) return 1;
      if (w.endsWith(b)) return 0;
    }
  },
  explain({ a, b }) {
    const p = firstProb(a, b);
    const steps = [
      { text: `The trap: same length, same chance per spot, so it must be 50/50. But the race isn't about one spot; it's about which pattern the other one tends to lead into.` },
    ] as { text: string; tex?: string; key?: boolean; value?: number }[];
    if (a.length === 2 && a[0] === a[1]) {
      steps.push({
        text: `${a} can only win if the first two flips are ${a}. The moment a ${b[0]} appears, the next ${a[1]} completes ${b} before ${a} can.`,
        tex: `P = \\left(\\tfrac12\\right)^2`,
        key: true,
        value: p,
      });
      return steps;
    }
    steps.push({
      text: `Conway's trick: score each ordered pair of patterns by adding 2^k whenever the end of one matches the start of the other (k letters).`,
      tex: `\\text{odds}(${a} \\text{ first}) = (${b}{:}${b} - ${b}{:}${a}) : (${a}{:}${a} - ${a}{:}${b})`,
      key: true,
    });
    const oa = corr(b, b) - corr(b, a);
    const ob = corr(a, a) - corr(a, b);
    steps.push({ text: `Here that's ${oa} : ${ob}.`, tex: `\\frac{${oa}}{${oa} + ${ob}} = ${fmtNum(p, 4)}`, value: p });
    return steps;
  },
  trap: {
    intuitive: () => 0.5,
    fallacy: 'Equally likely patterns feel like they must be equally likely to come first.',
  },
  insight: 'In a race between patterns, what matters is how the end of one sets up the start of the other.',
});

const DUELS: { a: number[]; b: number[] }[] = [
  { a: [4, 4, 4, 4, 0, 0], b: [3, 3, 3, 3, 3, 3] },
  { a: [3, 3, 3, 3, 3, 3], b: [6, 6, 2, 2, 2, 2] },
  { a: [2, 2, 2, 2, 6, 6], b: [1, 1, 5, 5, 5, 5] },
  { a: [1, 5, 5, 5, 5, 5], b: [0, 0, 6, 6, 6, 6] },
];

function duelProb(a: number[], b: number[]): number {
  let w = 0;
  for (const x of a) for (const y of b) if (x > y) w++;
  return w / 36;
}

/** Trap: higher average doesn't mean wins more often. */
export const diceDuel = defineTemplate<{ a: number[]; b: number[] }>({
  id: 'dice-duel',
  title: 'Dice duel',
  concepts: ['counting', 'expectation'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ a }) => d01(0.35 + (new Set(a).size > 2 ? 0.15 : 0)),
  generate(rng, target) {
    return chooseByDifficulty(rng, DUELS, this.difficulty, target);
  },
  prompt: ({ a, b }) => ({
    text: `Die A has faces ${a.join(', ')}. Die B has faces ${b.join(', ')}, a higher average. Roll both. What's the chance A shows the bigger number?`,
    illustration: { kind: 'dice', count: 2, sides: 6 },
  }),
  exact: ({ a, b }) => duelProb(a, b),
  simulate({ a, b }, rng, rec) {
    const x = a[Math.floor(rng() * 6)];
    const y = b[Math.floor(rng() * 6)];
    rec?.token(`${x} vs ${y}`);
    return x > y ? 1 : 0;
  },
  explain({ a, b }) {
    const wins = Math.round(duelProb(a, b) * 36);
    const ma = a.reduce((s, x) => s + x, 0) / 6;
    const mb = b.reduce((s, x) => s + x, 0) / 6;
    return [
      { text: `The trap: B averages ${fmtNum(mb, 2)} vs A's ${fmtNum(ma, 2)}, so B should win more. But averages count *how much* you win by; this question only counts *how often*.` },
      { text: `List all 36 face pairs and count the ones where A is bigger.`, tex: `\\#\\{A > B\\} = ${wins}`, key: true },
      { text: `So:`, tex: `\\tfrac{${wins}}{36}`, value: wins / 36 },
    ];
  },
  trap: {
    intuitive: ({ a, b }) => 1 - duelProb(a, b),
    fallacy: 'Assuming the die with the bigger average wins more often.',
  },
  insight: 'Expected value measures size; win probability measures frequency. They can point in opposite directions.',
});
