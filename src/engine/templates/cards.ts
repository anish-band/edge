import { comb, factorial, fmtNum } from '../math';
import { sampleWithoutReplacement } from '../rng';
import { chooseByDifficulty, d01, defineTemplate, range } from './util';

const TARGETS: Record<string, { m: number; name: string; plural: string; test: (c: number) => boolean }> = {
  ace: { m: 4, name: 'ace', plural: 'aces', test: (c) => c % 13 === 0 },
  heart: { m: 13, name: 'heart', plural: 'hearts', test: (c) => Math.floor(c / 13) === 1 },
  face: { m: 12, name: 'face card (J, Q, K)', plural: 'face cards', test: (c) => c % 13 >= 10 },
  queenSpades: { m: 1, name: 'queen of spades', plural: 'queen of spades', test: (c) => c === 11 },
};

/** P(at least one target card among k drawn). */
export const atLeastOneCard = defineTemplate<{ k: number; target: string }>({
  id: 'card-at-least-one',
  title: 'Find one',
  concepts: ['complement', 'counting'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ k, target }) => d01((target === 'ace' ? 0.3 : 0.15) + 0.04 * k),
  generate(rng, target) {
    const all = ['ace', 'heart', 'face'].flatMap((t) => range(2, 8).map((k) => ({ k, target: t })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ k, target }) => ({
    text: `Deal ${k} cards from a shuffled deck. What's the chance at least one is ${TARGETS[target].name === 'ace' ? 'an ace' : `a ${TARGETS[target].name}`}?`,
    illustration: { kind: 'cards', count: Math.min(k, 5), highlight: target },
  }),
  exact: ({ k, target }) => 1 - comb(52 - TARGETS[target].m, k) / comb(52, k),
  simulate({ k, target }, rng, rec) {
    const hand = sampleWithoutReplacement(rng, 52, k);
    let hit = 0;
    for (const c of hand) {
      rec?.card(c);
      if (TARGETS[target].test(c)) hit = 1;
    }
    return hit;
  },
  explain({ k, target }) {
    const { m, plural } = TARGETS[target];
    const none = comb(52 - m, k) / comb(52, k);
    return [
      { text: `Easier to count hands with *no* ${plural}: all ${k} cards come from the other ${52 - m}.` },
      {
        text: `P(none) as a ratio of hand counts:`,
        tex: `\\frac{\\binom{${52 - m}}{${k}}}{\\binom{52}{${k}}} \\approx ${none.toFixed(4)}`,
        key: true,
      },
      { text: `Complement.`, tex: `1 - ${none.toFixed(4)}`, value: 1 - none },
    ];
  },
  insight: 'Without replacement, "none of them" is a ratio of binomial coefficients. Then take the complement.',
});

/** E[position of first target card] = (52+1)/(m+1). */
export const firstCard = defineTemplate<{ target: string }>({
  id: 'first-card-position',
  title: 'Where is the first',
  concepts: ['linearity', 'expectation'],
  isTrap: false,
  answer: 'ev',
  difficulty: ({ target }) => ({ ace: 0.55, heart: 0.45, face: 0.5, queenSpades: 0.25 })[target] ?? 0.5,
  generate(rng, target) {
    return chooseByDifficulty(rng, Object.keys(TARGETS).map((t) => ({ target: t })), this.difficulty, target);
  },
  prompt: ({ target }) => ({
    text: `Turn over cards from a shuffled deck one at a time. On average, at which position does the first ${TARGETS[target].name} appear?`,
    illustration: { kind: 'cards', count: 5, highlight: target },
    unit: 'th card',
  }),
  evRange: () => [1, 52],
  exact: ({ target }) => 53 / (TARGETS[target].m + 1),
  simulate({ target }, rng, rec) {
    const deck = sampleWithoutReplacement(rng, 52, 52);
    for (let i = 0; i < 52; i++) {
      rec?.card(deck[i]);
      if (TARGETS[target].test(deck[i])) return i + 1;
    }
    return 53;
  },
  explain({ target }) {
    const { m, plural } = TARGETS[target];
    const others = 52 - m;
    return [
      {
        text: `The ${m} ${m === 1 ? 'target card splits' : `${plural} split`} the other ${others} cards into ${m + 1} gaps, and by symmetry each gap is equally big on average.`,
        tex: `\\frac{${others}}{${m + 1}} = ${fmtNum(others / (m + 1), 3)} \\text{ cards per gap}`,
        key: true,
      },
      {
        text: `The first one comes right after the first gap.`,
        tex: `1 + \\frac{${others}}{${m + 1}} = \\frac{53}{${m + 1}}`,
        value: 53 / (m + 1),
      },
    ];
  },
  insight: 'Symmetry: m special cards cut the rest of the deck into m+1 gaps that are equal on average.',
});

/** P(at least two of k cards share a rank). */
export const pairInHand = defineTemplate<{ k: number }>({
  id: 'pair-in-hand',
  title: 'Any pair',
  concepts: ['counting', 'complement'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ k }) => d01(0.2 + 0.1 * (k - 2)),
  generate(rng, target) {
    return chooseByDifficulty(rng, range(3, 7).map((k) => ({ k })), this.difficulty, target);
  },
  prompt: ({ k }) => ({
    text: `Deal ${k} cards. What's the chance at least two of them share a rank (a pair or better)?`,
    illustration: { kind: 'cards', count: Math.min(k, 5) },
  }),
  exact: ({ k }) => 1 - (comb(13, k) * 4 ** k) / comb(52, k),
  simulate({ k }, rng, rec) {
    const hand = sampleWithoutReplacement(rng, 52, k);
    let seen = 0;
    for (const c of hand) {
      rec?.card(c);
      const bit = 1 << c % 13;
      if (seen & bit) return 1;
      seen |= bit;
    }
    return 0;
  },
  explain({ k }) {
    const distinct = (comb(13, k) * 4 ** k) / comb(52, k);
    return [
      { text: `Count the hands where every rank is different: choose ${k} ranks, then a suit for each.`, tex: `\\binom{13}{${k}} \\cdot 4^{${k}}` },
      {
        text: `As a fraction of all hands:`,
        tex: `\\frac{\\binom{13}{${k}} 4^{${k}}}{\\binom{52}{${k}}} \\approx ${distinct.toFixed(4)}`,
        key: true,
      },
      { text: `Anything else has a repeated rank.`, tex: `1 - ${distinct.toFixed(4)}`, value: 1 - distinct },
    ];
  },
  insight: 'Collisions arrive fast: count the all-different outcomes and take the complement.',
});

/** Derangements: nobody gets their own item back. */
export const derangement = defineTemplate<{ n: number; skin: string }>({
  id: 'derangement',
  title: 'Nobody matches',
  concepts: ['counting', 'complement'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ n }) => d01(0.25 + 0.06 * n),
  generate(rng, target) {
    const all = range(3, 9).flatMap((n) => ['hats', 'gifts'].map((skin) => ({ n, skin })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, skin }) => ({
    text:
      skin === 'hats'
        ? `${n} people check their coats; the attendant hands them back at random. What's the chance nobody gets their own coat?`
        : `${n} friends each put their name in a hat and draw one at random for a gift swap. What's the chance nobody draws themselves?`,
    illustration: { kind: 'people', n },
  }),
  exact({ n }) {
    let s = 0;
    for (let j = 0; j <= n; j++) s += (-1) ** j / factorial(j);
    return s;
  },
  simulate({ n }, rng, rec) {
    const perm = sampleWithoutReplacement(rng, n, n);
    let ok = 1;
    for (let i = 0; i < n; i++) {
      rec?.token(perm[i] === i ? '✗' : '✓');
      if (perm[i] === i) ok = 0;
    }
    return ok;
  },
  explain({ n }) {
    let s = 0;
    for (let j = 0; j <= n; j++) s += (-1) ** j / factorial(j);
    return [
      { text: `Inclusion–exclusion: subtract arrangements where some person matches, add back double-counts, and so on.` },
      {
        text: `Each term is ±1/j!, so the answer is a partial series for 1/e.`,
        tex: `\\sum_{j=0}^{${n}} \\frac{(-1)^j}{j!}`,
        key: true,
      },
      {
        text: `It barely moves with n: about 36.8% from 4 people up.`,
        tex: `\\approx ${s.toFixed(4)} \\;(1/e \\approx 0.3679)`,
        value: s,
      },
    ];
  },
  insight: 'P(no one matches) ≈ 1/e ≈ 37%, almost regardless of how many people there are.',
});

/** Urn: P(all k drawn are red), without replacement. */
export const urnAllRed = defineTemplate<{ r: number; b: number; k: number }>({
  id: 'urn-all-red',
  title: 'All red',
  concepts: ['counting', 'conditional'],
  isTrap: false,
  answer: 'prob',
  difficulty: ({ r, b, k }) => d01(0.1 + 0.15 * (k - 2) + 0.02 * (r + b)),
  generate(rng, target) {
    const all = range(3, 8).flatMap((r) =>
      range(2, 6).flatMap((b) => range(2, Math.min(4, r)).map((k) => ({ r, b, k }))),
    );
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ r, b, k }) => ({
    text: `A bag holds ${r} red and ${b} blue marbles. Pull out ${k} without looking (no putting back). What's the chance they're all red?`,
    illustration: {
      kind: 'urn',
      balls: [
        { color: 'red', n: r },
        { color: 'blue', n: b },
      ],
    },
  }),
  exact: ({ r, b, k }) => comb(r, k) / comb(r + b, k),
  simulate({ r, b, k }, rng, rec) {
    const draw = sampleWithoutReplacement(rng, r + b, k);
    let ok = 1;
    for (const d of draw) {
      rec?.token(d < r ? 'red' : 'blue');
      if (d >= r) ok = 0;
    }
    return ok;
  },
  explain({ r, b, k }) {
    const factors: string[] = [];
    let p = 1;
    for (let i = 0; i < k; i++) {
      factors.push(`\\tfrac{${r - i}}{${r + b - i}}`);
      p *= (r - i) / (r + b - i);
    }
    return [
      { text: `Draw one at a time. Each red you take leaves one fewer red *and* one fewer marble.` },
      { text: `Multiply the conditional chances.`, tex: factors.join(' \\cdot '), key: true },
      { text: `Which is:`, tex: `\\approx ${p.toFixed(4)}`, value: p },
    ];
  },
  insight: 'Without replacement, chain the conditional probabilities: each draw changes the bag for the next.',
});

function twoAcesExact(info: string, k: number): number {
  const total = comb(52, k);
  const noAce = comb(48, k);
  const exactlyOne = 4 * comb(48, k - 1);
  if (info === 'any') return (total - noAce - exactlyOne) / (total - noAce);
  // Given the ace of spades: the other k-1 cards come from 51, which hold 3 aces.
  return 1 - comb(48, k - 1) / comb(51, k - 1);
}

/** Trap: two aces given "an ace" vs given "the ace of spades". */
export const twoAces = defineTemplate<{ info: string; k: number }>({
  id: 'two-aces',
  title: 'Which ace?',
  concepts: ['conditional', 'bayes'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ info, k }) => d01((info === 'any' ? 0.45 : 0.55) + (k - 2) * 0.1),
  generate(rng, target) {
    const all = ['any', 'spade'].flatMap((info) => [2, 3].map((k) => ({ info, k })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ info, k }) => ({
    text:
      info === 'any'
        ? `You're dealt ${k} cards. A friend peeks and says "you have at least one ace." What's the chance you have ${k === 2 ? 'two' : 'at least two'} aces?`
        : `You're dealt ${k} cards. A friend peeks and says "you have the ace of spades." What's the chance you have ${k === 2 ? 'two' : 'at least two'} aces?`,
    illustration: { kind: 'cards', count: k, highlight: 'ace' },
  }),
  exact: ({ info, k }) => twoAcesExact(info, k),
  simulate({ info, k }, rng, rec) {
    for (;;) {
      const hand = sampleWithoutReplacement(rng, 52, k);
      let aces = 0;
      let spade = false;
      for (const c of hand) {
        if (c % 13 === 0) aces++;
        if (c === 0) spade = true;
      }
      const cond = info === 'any' ? aces >= 1 : spade;
      if (!cond) continue;
      for (const c of hand) rec?.card(c);
      return aces >= 2 ? 1 : 0;
    }
  },
  explain({ info, k }) {
    const v = twoAcesExact(info, k);
    if (info === 'any') {
      const total = comb(52, k);
      const noAce = comb(48, k);
      const atLeastTwo = total - noAce - 4 * comb(48, k - 1);
      return [
        { text: `The trap: "an ace" and "the ace of spades" sound like the same news. They aren't.` },
        {
          text: `"At least one ace" rules out only hands with no ace; that leaves lots of one-ace hands in play.`,
          tex: `\\binom{52}{${k}} - \\binom{48}{${k}} = ${total - noAce} \\text{ hands}`,
          key: true,
        },
        { text: `Of those, the ones with ${k === 2 ? 'two' : '2+'} aces:`, tex: `\\frac{${atLeastTwo}}{${total - noAce}}`, value: v },
      ];
    }
    return [
      { text: `The trap: "the ace of spades" feels like the same news as "an ace". It's more specific, and that matters.` },
      {
        text: `Fix the A♠. The other ${k - 1} card${k > 2 ? 's are' : ' is'} random from the remaining 51, which still has 3 aces.`,
        tex: `1 - \\frac{\\binom{48}{${k - 1}}}{\\binom{51}{${k - 1}}}`,
        key: true,
      },
      { text: `Which is:`, tex: `\\approx ${v.toFixed(4)}`, value: v },
    ];
  },
  trap: {
    intuitive: ({ info, k }) => twoAcesExact(info === 'any' ? 'spade' : 'any', k),
    fallacy: '"An ace" and "the ace of spades" feel like the same information.',
  },
  insight: 'Specific information ("this ace") conditions differently from vague information ("some ace"). Count the hands each one leaves.',
});

