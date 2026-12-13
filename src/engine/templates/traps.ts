import { binomPmf, fmtNum, fmtPct } from '../math';
import { rollDie, chooseByDifficulty, d01, defineTemplate, range } from './util';

/** Monty Hall with n doors; host knowingly opens m goats; you switch to a random closed door. */
export const montyN = defineTemplate<{ n: number; m: number }>({
  id: 'monty-n',
  title: 'Doors',
  concepts: ['conditional', 'bayes'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, m }) => d01(0.3 + 0.05 * (n - 3) + 0.03 * (n - 2 - m)),
  generate(rng, target) {
    const all = range(3, 8).flatMap((n) => range(1, n - 2).map((m) => ({ n, m })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, m }) => ({
    text: `A prize is behind one of ${n} doors. You pick one. The host, who knows where the prize is, opens ${m} other door${m > 1 ? 's' : ''} with nothing behind ${m > 1 ? 'them' : 'it'}. You switch to ${n - m - 1 > 1 ? 'one of the other closed doors at random' : 'the other closed door'}. Chance you win?`,
    illustration: { kind: 'doors', n, open: m },
  }),
  exact: ({ n, m }) => (n - 1) / n / (n - m - 1),
  simulate({ n, m }, rng, rec) {
    const car = Math.floor(rng() * n);
    // You pick door 0. Host opens m goat doors among 1..n-1.
    const others: number[] = [];
    for (let d = 1; d < n; d++) others.push(d);
    const goats = others.filter((d) => d !== car);
    for (let i = 0; i < m; i++) {
      const j = i + Math.floor(rng() * (goats.length - i));
      [goats[i], goats[j]] = [goats[j], goats[i]];
    }
    const opened = new Set(goats.slice(0, m));
    const closed = others.filter((d) => !opened.has(d));
    const choice = closed[Math.floor(rng() * closed.length)];
    rec?.token(choice === car ? 'prize' : 'goat');
    return choice === car ? 1 : 0;
  },
  explain({ n, m }) {
    const k = n - m - 1;
    const v = (n - 1) / n / k;
    return [
      { text: `The trap: "${n - m} doors left, so each is 1 in ${n - m}." The host's choice wasn't random; he avoided the prize.` },
      { text: `Your first pick is right 1/${n} of the time, and the host's action can't change that.`, tex: `P(\\text{prize elsewhere}) = \\tfrac{${n - 1}}{${n}}` },
      {
        text: `All of that ${n - 1}/${n} now sits on the ${k} closed door${k > 1 ? 's' : ''} you could switch to.`,
        tex: `\\frac{${n - 1}}{${n}} \\cdot \\frac{1}{${k}}`,
        key: true,
        value: v,
      },
    ];
  },
  trap: {
    intuitive: ({ n, m }) => 1 / (n - m),
    fallacy: 'The remaining doors feel equally likely, as if the host opened them at random.',
  },
  insight: 'A host who knows and avoids the prize gives you information. Your original pick keeps its 1/n; the rest flows to the other doors.',
});

/** The host doesn't know; he happens to reveal goats. Now it's genuinely even. */
export const montyIgnorant = defineTemplate<{ n: number; m: number }>({
  id: 'monty-ignorant',
  title: 'Clueless host',
  concepts: ['conditional', 'bayes'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, m }) => d01(0.5 + 0.04 * (n - 3) + 0.02 * m),
  generate(rng, target) {
    const all = range(3, 6).flatMap((n) => range(1, n - 2).map((m) => ({ n, m })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, m }) => ({
    text: `A prize is behind one of ${n} doors. You pick one. The host has no idea where the prize is and opens ${m} of the other doors at random. By luck, ${m > 1 ? 'they are all' : "it's"} empty. You switch to ${n - m - 1 > 1 ? 'one of the other closed doors at random' : 'the other closed door'}. Chance you win?`,
    illustration: { kind: 'doors', n, open: m },
  }),
  exact: ({ n, m }) => 1 / (n - m),
  simulate({ n, m }, rng, rec) {
    for (;;) {
      const car = Math.floor(rng() * n);
      const others: number[] = [];
      for (let d = 1; d < n; d++) others.push(d);
      for (let i = 0; i < m; i++) {
        const j = i + Math.floor(rng() * (others.length - i));
        [others[i], others[j]] = [others[j], others[i]];
      }
      const opened = others.slice(0, m);
      if (opened.includes(car)) continue; // the host revealed the prize: not our situation
      const closed = others.slice(m);
      const choice = closed[Math.floor(rng() * closed.length)];
      rec?.token(choice === car ? 'prize' : 'goat');
      return choice === car ? 1 : 0;
    }
  },
  explain({ n, m }) {
    return [
      { text: `The trap: this looks like the famous version, where switching wins. But the host here was guessing.` },
      {
        text: `A random reveal that happens to miss the prize tells you nothing about *which* closed door has it. It only rules out the opened ones.`,
        key: true,
      },
      { text: `So all ${n - m} closed doors, yours included, are equally likely.`, tex: `\\tfrac{1}{${n - m}}`, value: 1 / (n - m) },
    ];
  },
  trap: {
    intuitive: ({ n, m }) => (n - 1) / n / (n - m - 1),
    fallacy: 'Pattern-matching to the famous puzzle, where the host knows.',
  },
  insight: 'Information depends on *how* it was produced. A host who might have revealed the prize, but didn\'t, gives no edge to switching.',
});

/** Base rates: positive test, rare condition. */
export const baseRate = defineTemplate<{ N: number; sens: number; fpr: number }>({
  id: 'base-rate',
  title: 'Positive test',
  concepts: ['bayes', 'conditional'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ N, fpr }) => d01(0.35 + 0.1 * Math.log10(N / 50) + (fpr < 0.05 ? 0.1 : 0)),
  generate(rng, target) {
    const all = [50, 100, 200, 1000].flatMap((N) =>
      [0.9, 0.95, 0.99].flatMap((sens) => [0.02, 0.05, 0.1].map((fpr) => ({ N, sens, fpr }))),
    );
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ N, sens, fpr }) => ({
    text: `1 in ${N} people carry a gene. A test catches ${fmtPct(sens, 0)} of carriers, but also flags ${fmtPct(fpr, 0)} of non-carriers. You test positive. Chance you're a carrier?`,
    illustration: { kind: 'test', prevalence: 1 / N },
  }),
  exact: ({ N, sens, fpr }) => {
    const pi = 1 / N;
    return (pi * sens) / (pi * sens + (1 - pi) * fpr);
  },
  simulate({ N, sens, fpr }, rng, rec) {
    for (;;) {
      const carrier = rng() < 1 / N;
      const pos = carrier ? rng() < sens : rng() < fpr;
      if (!pos) continue;
      rec?.token(carrier ? 'carrier' : 'false alarm');
      return carrier ? 1 : 0;
    }
  },
  explain({ N, sens, fpr }) {
    const pop = N * 100;
    const carriers = 100;
    const tp = carriers * sens;
    const fp = (pop - carriers) * fpr;
    const v = this.exact({ N, sens, fpr });
    return [
      { text: `The trap: reading "${fmtPct(sens, 0)} accurate" as "${fmtPct(sens, 0)} chance I have it." That ignores how rare carriers are.` },
      { text: `Picture ${pop.toLocaleString()} people: ${carriers} carriers, ${(pop - carriers).toLocaleString()} not.` },
      {
        text: `Positives: ${fmtNum(tp)} true ones, but ${fmtNum(fp)} false alarms from the much bigger group.`,
        tex: `${fmtNum(tp)} \\text{ true} \\;\\text{vs}\\; ${fmtNum(fp)} \\text{ false}`,
        key: true,
      },
      { text: `Share of positives that are real:`, tex: `\\frac{${fmtNum(tp)}}{${fmtNum(tp)} + ${fmtNum(fp)}}`, value: v },
    ];
  },
  trap: {
    intuitive: ({ sens }) => sens,
    fallacy: 'Confusing P(positive | carrier) with P(carrier | positive), and ignoring the base rate.',
  },
  insight: 'When a condition is rare, false alarms from the huge healthy group can outnumber the true positives.',
});

/** The family of "at least one boy" puzzles. */
export const boyGirl = defineTemplate<{ n: number; info: string }>({
  id: 'boy-girl',
  title: 'Siblings',
  concepts: ['conditional', 'counting'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, info }) => d01(({ atleast: 0.35, eldest: 0.3, tuesday: 0.85 } as Record<string, number>)[info] + 0.1 * (n - 2)),
  generate(rng, target) {
    const all = [
      { n: 2, info: 'atleast' },
      { n: 3, info: 'atleast' },
      { n: 2, info: 'eldest' },
      { n: 3, info: 'eldest' },
      { n: 2, info: 'tuesday' },
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, info }) => {
    const who = n === 2 ? 'two children' : `${n} children`;
    const all = n === 2 ? 'both are boys' : `all ${n} are boys`;
    const fact =
      info === 'atleast'
        ? 'at least one of them is a boy'
        : info === 'eldest'
          ? 'the eldest is a boy'
          : 'at least one of them is a boy born on a Tuesday';
    return {
      text: `A family has ${who}. You learn that ${fact}. What's the chance ${all}?`,
      illustration: { kind: 'people', n },
    };
  },
  exact: ({ n, info }) => (info === 'atleast' ? 1 / (2 ** n - 1) : info === 'eldest' ? 1 / 2 ** (n - 1) : 13 / 27),
  simulate({ n, info }, rng, rec) {
    for (;;) {
      let boys = 0;
      let tueBoy = false;
      let eldestBoy = false;
      for (let i = 0; i < n; i++) {
        const boy = rng() < 0.5;
        const day = Math.floor(rng() * 7);
        if (boy) boys++;
        if (boy && day === 2) tueBoy = true;
        if (i === 0) eldestBoy = boy;
      }
      const ok = info === 'atleast' ? boys >= 1 : info === 'eldest' ? eldestBoy : tueBoy;
      if (!ok) continue;
      rec?.token(boys === n ? 'all boys' : 'not all');
      return boys === n ? 1 : 0;
    }
  },
  explain({ n, info }) {
    const total = 2 ** n;
    if (info === 'atleast') {
      return [
        { text: `The trap: "the others are 50/50 each." But "at least one boy" doesn't tell you *which* child.` },
        { text: `List the ${total} equally likely birth orders. Only the all-girl one is ruled out.`, tex: `${total} - 1 = ${total - 1}`, key: true },
        { text: `Exactly one of those is all boys.`, tex: `\\tfrac{1}{${total - 1}}`, value: 1 / (total - 1) },
      ];
    }
    if (info === 'eldest') {
      return [
        { text: `Careful: the famous version says "at least one". Here you know *which* child is a boy.` },
        { text: n === 2 ? `So the eldest is settled, and the other child is an independent coin flip.` : `So the eldest is settled, and the other ${n - 1} are independent coin flips.`, key: true },
        { text: `All of them boys:`, tex: `\\left(\\tfrac12\\right)^{${n - 1}}`, value: 1 / 2 ** (n - 1) },
      ];
    }
    return [
      { text: `The trap: a weekday can't possibly matter. But it changes which families match the description.` },
      { text: `Each child is one of 14 equally likely (sex, day) types. Families with at least one Tuesday boy:`, tex: `14^2 - 13^2 = 27` },
      {
        text: `Two boys, at least one born Tuesday: 7² − 6² = 13. The more specific detail almost pins down one child, so the answer creeps toward 1/2.`,
        tex: `\\tfrac{13}{27}`,
        key: true,
        value: 13 / 27,
      },
    ];
  },
  trap: {
    intuitive: ({ n, info }) => (info === 'atleast' ? 1 / 2 ** (n - 1) : info === 'eldest' ? 1 / (2 ** n - 1) : 1 / 3),
    fallacy: 'Treating "at least one" like "this one", or vice versa.',
  },
  insight: 'Vague facts ("at least one") and specific facts ("the eldest") rule out different sets of families. Count what\'s left.',
});

const birthdayScratch = new Int32Array(10001);
let birthdayStamp = 0;

/** Birthday-style collisions. */
export const birthday = defineTemplate<{ n: number; d: number }>({
  id: 'birthday',
  title: 'Shared birthday',
  concepts: ['complement', 'counting'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, d }) => d01(0.3 + (d === 365 ? 0 : 0.2) + 0.004 * n * (365 / d) ** 0.3),
  generate(rng, target) {
    const all = [
      ...[15, 23, 30, 40, 50].map((n) => ({ n, d: 365 })),
      ...[40, 80, 120].map((n) => ({ n, d: 10000 })),
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, d }) => ({
    text:
      d === 365
        ? `${n} people are in a room. What's the chance at least two of them share a birthday? (Ignore leap years.)`
        : `${n} people each pick a random 4-digit PIN (0000–9999). What's the chance at least two pick the same one?`,
    illustration: { kind: 'people', n },
  }),
  exact({ n, d }) {
    let none = 1;
    for (let i = 0; i < n; i++) none *= (d - i) / d;
    return 1 - none;
  },
  simulate({ n, d }, rng, rec) {
    birthdayStamp++;
    for (let i = 0; i < n; i++) {
      const b = Math.floor(rng() * d);
      if (birthdayScratch[b] === birthdayStamp) {
        rec?.token('match');
        return 1;
      }
      birthdayScratch[b] = birthdayStamp;
    }
    rec?.token('no match');
    return 0;
  },
  explain({ n, d }) {
    let none = 1;
    for (let i = 0; i < n; i++) none *= (d - i) / d;
    const pairs = (n * (n - 1)) / 2;
    return [
      { text: `The trap: thinking about *your* chance of a match (about ${n}/${d}). The question is about *any* pair.` },
      { text: `There are ${pairs.toLocaleString()} pairs of people, and each pair is a chance to collide.`, tex: `\\binom{${n}}{2} = ${pairs}`, key: true },
      {
        text: `P(all different): each new person must avoid everyone before them.`,
        tex: `\\prod_{i=0}^{${n - 1}} \\frac{${d} - i}{${d}} \\approx ${none.toFixed(4)}`,
      },
      { text: `Complement.`, tex: `1 - ${none.toFixed(4)}`, value: 1 - none },
    ];
  },
  trap: {
    intuitive: ({ n, d }) => n / d,
    fallacy: 'Thinking about one person\'s chance of a match instead of every pair.',
  },
  insight: 'Collisions scale with the number of pairs, about n²/2, not with n. They show up much sooner than it feels like they should.',
});

/** Inspection paradox: buses with uneven gaps. */
export const busWait = defineTemplate<{ gaps: number[] }>({
  id: 'bus-wait',
  title: 'Waiting for the bus',
  concepts: ['expectation', 'conditional'],
  isTrap: true,
  answer: 'ev',
  difficulty: ({ gaps }) => d01(0.4 + 0.1 * (gaps.length - 2) + (Math.max(...gaps) / Math.min(...gaps) > 4 ? 0.15 : 0)),
  generate(rng, target) {
    const all = [[5, 15], [2, 18], [4, 16], [10, 20], [2, 4, 24], [5, 5, 20], [3, 9, 18]].map((gaps) => ({ gaps }));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ gaps }) => {
    const total = gaps.reduce((a, b) => a + b, 0);
    const mean = total / gaps.length;
    return {
      text: `A bus line averages one bus every ${fmtNum(mean)} minutes, but the gaps repeat in a cycle: ${gaps.join(', ')} minutes. You arrive at a random moment. How long do you wait, on average?`,
      illustration: { kind: 'bus', gaps },
      unit: 'min',
    };
  },
  evRange: ({ gaps }) => [0, Math.max(...gaps)],
  exact: ({ gaps }) => gaps.reduce((s, g) => s + g * g, 0) / (2 * gaps.reduce((a, b) => a + b, 0)),
  simulate({ gaps }, rng, rec) {
    const total = gaps.reduce((a, b) => a + b, 0);
    let t = rng() * total;
    for (const g of gaps) {
      if (t < g) {
        rec?.token(`${g}-min gap`);
        return g - t;
      }
      t -= g;
    }
    return 0;
  },
  explain({ gaps }) {
    const total = gaps.reduce((a, b) => a + b, 0);
    const sq = gaps.reduce((s, g) => s + g * g, 0);
    const v = sq / (2 * total);
    return [
      { text: `The trap: "average gap ${fmtNum(total / gaps.length)}, so I wait half that." But you're more likely to land in a long gap.` },
      {
        text: `You land in a gap with probability proportional to its length, then wait half of it on average.`,
        tex: `\\sum_g \\frac{g}{${total}} \\cdot \\frac{g}{2}`,
        key: true,
      },
      { text: `Add it up.`, tex: `\\frac{${gaps.map((g) => `${g}^2`).join(' + ')}}{2 \\cdot ${total}} = ${fmtNum(v, 3)}`, value: v },
    ];
  },
  trap: {
    intuitive: ({ gaps }) => gaps.reduce((a, b) => a + b, 0) / gaps.length / 2,
    fallacy: 'Assuming you land in an average gap, when long gaps catch more arrivals.',
  },
  insight: 'Inspection paradox: picking a random moment favours long intervals, so the gap you land in is longer than average.',
});

/** Bertrand's box, generalised. */
export const bertrandBox = defineTemplate<{ a: number; b: number; c: number }>({
  id: 'bertrand-box',
  title: 'Coin boxes',
  concepts: ['bayes', 'conditional'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ a, b, c }) => d01(0.35 + 0.05 * (a + b + c - 3)),
  generate(rng, target) {
    const all = [
      { a: 1, b: 1, c: 1 },
      { a: 1, b: 0, c: 1 },
      { a: 1, b: 2, c: 2 },
      { a: 2, b: 1, c: 2 },
      { a: 1, b: 1, c: 3 },
      { a: 2, b: 2, c: 3 },
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ a, b, c }) => {
    const parts = [
      a ? `${a} with two gold coins` : '',
      b ? `${b} with two silver coins` : '',
      c ? `${c} with one of each` : '',
    ].filter(Boolean);
    return {
      text: `There are ${a + b + c} boxes: ${parts.join(', ')}. Pick a box at random and pull out a random coin. It's gold. What's the chance the other coin in that box is gold too?`,
      illustration: {
        kind: 'boxes',
        boxes: [...Array(a).fill('GG'), ...Array(b).fill('SS'), ...Array(c).fill('GS')],
      },
    };
  },
  exact: ({ a, c }) => (2 * a) / (2 * a + c),
  simulate({ a, b, c }, rng, rec) {
    const n = a + b + c;
    for (;;) {
      const box = Math.floor(rng() * n);
      const kind = box < a ? 'GG' : box < a + b ? 'SS' : 'GS';
      const first = rng() < 0.5 ? 0 : 1;
      const drawn = kind[first];
      if (drawn !== 'G') continue;
      const other = kind[1 - first];
      rec?.token(kind);
      return other === 'G' ? 1 : 0;
    }
  },
  explain({ a, c }) {
    return [
      { text: `The trap: "it's one of the boxes with a gold coin, so it's ${a}/${a + c}." But boxes aren't what you drew; coins are.` },
      {
        text: `Count gold coins instead. Gold-gold boxes hold ${2 * a} of them, mixed boxes hold ${c}. Each gold coin was equally likely to be the one you drew.`,
        tex: `${2 * a} \\text{ vs } ${c}`,
        key: true,
      },
      { text: `So the chance you're in a gold-gold box:`, tex: `\\frac{${2 * a}}{${2 * a + c}}`, value: (2 * a) / (2 * a + c) },
    ];
  },
  trap: {
    intuitive: ({ a, c }) => a / (a + c),
    fallacy: 'Counting boxes instead of the coins you could have drawn.',
  },
  insight: 'Condition on what you actually observed. A box with two gold coins is twice as likely to produce a gold draw.',
});

/** Gambler's fallacy at the roulette wheel. */
export const gamblersFallacy = defineTemplate<{ k: number; zeros: number }>({
  id: 'gamblers-fallacy',
  title: 'Due for black',
  concepts: ['conditional'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ k, zeros }) => d01(0.25 + 0.04 * k + (zeros === 2 ? 0.05 : 0)),
  generate(rng, target) {
    const all = range(3, 6).flatMap((k) => [1, 2].map((zeros) => ({ k, zeros })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ k, zeros }) => ({
    text: `A fair roulette wheel has 18 red, 18 black and ${zeros} green slot${zeros > 1 ? 's' : ''}. It just landed on red ${k} times in a row. What's the chance the next spin is black?`,
    illustration: { kind: 'wheel', red: 18, black: 18, green: zeros },
  }),
  exact: ({ zeros }) => 18 / (36 + zeros),
  simulate({ k, zeros }, rng, rec) {
    const n = 36 + zeros;
    let streak = 0;
    for (;;) {
      const s = Math.floor(rng() * n);
      if (streak >= k) {
        rec?.token(s < 18 ? 'black' : 'not black');
        return s < 18 ? 1 : 0;
      }
      streak = s >= 18 && s < 36 ? streak + 1 : 0;
    }
  },
  explain({ k, zeros }) {
    const n = 36 + zeros;
    return [
      { text: `The trap: ${k + 1} reds in a row is rare, so black feels "due". But the wheel has no memory.` },
      { text: `The ${k} reds already happened. They don't change the wheel.`, key: true },
      { text: `Black is just its share of the slots.`, tex: `\\tfrac{18}{${n}}`, value: 18 / n },
    ];
  },
  trap: {
    intuitive: ({ k, zeros }) => 1 - (18 / (36 + zeros)) ** (k + 1),
    fallacy: 'A long streak feels like it must end, as if the wheel remembered.',
  },
  insight: 'Independent events have no memory. A rare streak tells you nothing about the next spin.',
});

/** Small samples swing more: the hospital problem. */
export const hospital = defineTemplate<{ small: number; big: number }>({
  id: 'hospital',
  title: 'Small hospital',
  concepts: ['distributions'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ small }) => d01(0.4 + (20 - small) * 0.02),
  generate(rng, target) {
    const all = [10, 15, 20].flatMap((small) => [50, 100].map((big) => ({ small, big })));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt({ small, big }) {
    const bigP = tailAbove(big, 0.6);
    return {
      text: `At a hospital with ${big} births a day, about ${fmtPct(bigP, 1)} of days have more than 60% boys. At a small hospital with ${small} births a day, what fraction of days have more than 60% boys?`,
      illustration: { kind: 'people', n: small, label: 'births' },
    };
  },
  exact: ({ small }) => tailAbove(small, 0.6),
  simulate({ small }, rng, rec) {
    let boys = 0;
    for (let i = 0; i < small; i++) if (rng() < 0.5) boys++;
    rec?.token(`${boys}/${small} boys`);
    return boys > 0.6 * small ? 1 : 0;
  },
  explain({ small }) {
    const k = Math.floor(0.6 * small) + 1;
    const v = tailAbove(small, 0.6);
    return [
      { text: `The trap: "60% is 60%, hospital size doesn't matter." But small samples wander further from 50%.` },
      { text: `More than 60% of ${small} means at least ${k} boys.`, tex: `X \\sim \\text{Bin}(${small}, \\tfrac12),\\; X \\ge ${k}`, key: true },
      { text: `Add up the binomial tail.`, tex: `\\sum_{j=${k}}^{${small}} \\binom{${small}}{j} 2^{-${small}} \\approx ${v.toFixed(4)}`, value: v },
    ];
  },
  trap: {
    intuitive: ({ big }) => tailAbove(big, 0.6),
    fallacy: 'Ignoring sample size: a percentage feels the same regardless of how many births it\'s based on.',
  },
  insight: 'Spread shrinks like 1/√n. Small samples produce extreme percentages far more often.',
});

function tailAbove(n: number, frac: number): number {
  let s = 0;
  for (let j = Math.floor(frac * n) + 1; j <= n; j++) s += binomPmf(n, j, 0.5);
  return s;
}

/** Inspection paradox, class-size edition. */
export const classSize = defineTemplate<{ sizes: number[] }>({
  id: 'class-size',
  title: 'Class size',
  concepts: ['expectation', 'conditional'],
  isTrap: true,
  answer: 'ev',
  difficulty: ({ sizes }) => d01(0.4 + 0.08 * (sizes.length - 2)),
  generate(rng, target) {
    const all = [[10, 50], [20, 80], [10, 10, 70], [15, 25, 110], [5, 15, 40], [30, 30, 30, 150]].map((sizes) => ({ sizes }));
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ sizes }) => ({
    text: `A school has ${sizes.length} classes with ${sizes.join(', ')} students. Pick a random *student* and ask how big their class is. What's the average answer?`,
    illustration: { kind: 'people', n: Math.min(12, sizes.length * 3), label: 'students' },
    unit: 'students',
  }),
  evRange: ({ sizes }) => [Math.min(...sizes), Math.max(...sizes)],
  exact: ({ sizes }) => sizes.reduce((s, x) => s + x * x, 0) / sizes.reduce((a, b) => a + b, 0),
  simulate({ sizes }, rng, rec) {
    const total = sizes.reduce((a, b) => a + b, 0);
    let t = Math.floor(rng() * total);
    for (const s of sizes) {
      if (t < s) {
        rec?.token(`class of ${s}`);
        return s;
      }
      t -= s;
    }
    return 0;
  },
  explain({ sizes }) {
    const total = sizes.reduce((a, b) => a + b, 0);
    const v = this.exact({ sizes });
    return [
      { text: `The trap: averaging the classes (${fmtNum(total / sizes.length)}). Students aren't spread evenly over classes; big classes have more of them.` },
      { text: `A class of size s is reported by s students.`, tex: `\\sum_s \\frac{s}{${total}} \\cdot s`, key: true },
      { text: `Which comes to:`, tex: `\\frac{${sizes.map((s) => `${s}^2`).join(' + ')}}{${total}} \\approx ${fmtNum(v, 3)}`, value: v },
    ];
  },
  trap: {
    intuitive: ({ sizes }) => sizes.reduce((a, b) => a + b, 0) / sizes.length,
    fallacy: 'Averaging over classes when the sample is over students.',
  },
  insight: 'Sampling people instead of groups overweights big groups. Most students are in crowded classes.',
});

/** Adding probabilities: the de Méré mistake. */
export const addingProbs = defineTemplate<{ n: number; double: boolean }>({
  id: 'adding-probs',
  title: 'Just add them up?',
  concepts: ['complement'],
  isTrap: true,
  answer: 'prob',
  difficulty: ({ n, double }) => d01((double ? 0.55 : 0.25) + n * (double ? 0.005 : 0.05)),
  generate(rng, target) {
    const all = [
      ...[3, 4, 5].map((n) => ({ n, double: false })),
      ...[18, 24, 30].map((n) => ({ n, double: true })),
    ];
    return chooseByDifficulty(rng, all, this.difficulty, target);
  },
  prompt: ({ n, double }) => ({
    text: double
      ? `A double six has a 1 in 36 chance per roll of two dice. Roll the pair ${n} times. What's the chance you get at least one double six?`
      : `A six has a 1 in 6 chance per roll. Roll a die ${n} times. What's the chance of at least one six?`,
    illustration: { kind: 'dice', count: double ? 2 : 1, faces: double ? [6, 6] : [6] },
  }),
  exact: ({ n, double }) => 1 - (1 - (double ? 1 / 36 : 1 / 6)) ** n,
  simulate({ n, double }, rng, rec) {
    for (let i = 0; i < n; i++) {
      const a = rollDie(rng);
      rec?.die(a, 6);
      if (double) {
        const b = rollDie(rng);
        rec?.die(b, 6);
        if (a === 6 && b === 6) return 1;
      } else if (a === 6) return 1;
    }
    return 0;
  },
  explain({ n, double }) {
    const q = double ? 1 / 36 : 1 / 6;
    const miss = (1 - q) ** n;
    const den = double ? 36 : 6;
    return [
      { text: `The trap: ${n} chances of 1/${den} each makes ${n}/${den}. Adding double-counts the runs with more than one hit (and would pass 100% eventually).` },
      { text: `Count misses instead: every roll has to miss.`, tex: `\\left(\\tfrac{${den - 1}}{${den}}\\right)^{${n}} \\approx ${miss.toFixed(4)}`, key: true },
      { text: `Complement.`, tex: `1 - ${miss.toFixed(4)}`, value: 1 - miss },
    ];
  },
  trap: {
    intuitive: ({ n, double }) => Math.min(0.99, n / (double ? 36 : 6)),
    fallacy: 'Adding the per-try chances, which counts overlapping successes twice.',
  },
  insight: 'Chances of "at least once" don\'t add. Multiply the misses and subtract from 1.',
});
