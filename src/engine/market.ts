/** Make a Market: hidden quantities with exact distributions, the bot trader, and scoring. */
import { binomPmf, comb, diceSumDist, fmtNum, pmfMean, pmfVar } from './math';
import { pick, randInt, sampleWithoutReplacement, type Rng } from './rng';
import type { Illustration, Recorder, Step } from './types';

export type Pmf = [number, number][];

export interface Quantity<P = Record<string, number>> {
  id: string;
  title: string;
  difficulty(p: P): number;
  params(rng: Rng): P;
  text(p: P): string;
  illustration(p: P): Illustration;
  pmf(p: P): Pmf;
  sample(p: P, rng: Rng, rec?: Recorder): number;
  /** Short derivation of the mean. */
  explain(p: P): Step[];
}

const die = (rng: Rng) => 1 + Math.floor(rng() * 6);

function distToPmf(dist: number[]): Pmf {
  const out: Pmf = [];
  dist.forEach((p, v) => {
    if (p > 1e-15) out.push([v, p]);
  });
  return out;
}

function defineQ<P extends Record<string, number>>(q: Quantity<P>): Quantity<P> {
  return q;
}

export const QUANTITIES = [
  defineQ<{ n: number }>({
    id: 'dice-sum',
    title: 'Sum of dice',
    difficulty: ({ n }) => 0.1 + 0.1 * (n - 2),
    params: (rng) => ({ n: randInt(rng, 2, 4) }),
    text: ({ n }) => `The sum of ${n} dice.`,
    illustration: ({ n }) => ({ kind: 'dice', count: n }),
    pmf: ({ n }) => distToPmf(diceSumDist(n)),
    sample({ n }, rng, rec) {
      let s = 0;
      for (let i = 0; i < n; i++) {
        const f = die(rng);
        rec?.die(f, 6);
        s += f;
      }
      return s;
    },
    explain: ({ n }) => [{ text: `Each die averages 3.5; means add.`, tex: `${n} \\times 3.5 = ${3.5 * n}`, key: true, value: 3.5 * n }],
  }),
  defineQ<{ k: number }>({
    id: 'aces',
    title: 'Aces in a hand',
    difficulty: ({ k }) => 0.35 + k / 60,
    params: (rng) => ({ k: pick(rng, [5, 7, 10, 13]) }),
    text: ({ k }) => `The number of aces in ${k} cards dealt from a shuffled deck.`,
    illustration: ({ k }) => ({ kind: 'cards', count: Math.min(5, k), highlight: 'ace' }),
    pmf: ({ k }) => [0, 1, 2, 3, 4].map((j) => [j, (comb(4, j) * comb(48, k - j)) / comb(52, k)] as [number, number]).filter(([, p]) => p > 0),
    sample({ k }, rng, rec) {
      let a = 0;
      for (const c of sampleWithoutReplacement(rng, 52, k)) {
        rec?.card(c);
        if (c % 13 === 0) a++;
      }
      return a;
    },
    explain: ({ k }) => [
      { text: `Each card is an ace with chance 4/52 = 1/13, and expectations add even without replacement.`, tex: `${k} \\cdot \\tfrac{1}{13} = ${fmtNum(k / 13, 3)}`, key: true, value: k / 13 },
    ],
  }),
  defineQ<{ n: number }>({
    id: 'max-dice',
    title: 'Highest die',
    difficulty: ({ n }) => 0.4 + 0.08 * n,
    params: (rng) => ({ n: randInt(rng, 2, 4) }),
    text: ({ n }) => `The highest of ${n} dice.`,
    illustration: ({ n }) => ({ kind: 'dice', count: n }),
    pmf: ({ n }) => [1, 2, 3, 4, 5, 6].map((k) => [k, (k / 6) ** n - ((k - 1) / 6) ** n] as [number, number]),
    sample({ n }, rng, rec) {
      let m = 0;
      for (let i = 0; i < n; i++) {
        const f = die(rng);
        rec?.die(f, 6);
        m = Math.max(m, f);
      }
      return m;
    },
    explain({ n }) {
      const e = pmfMean(this.pmf({ n }));
      return [
        { text: `P(max ≤ k) = (k/6)^${n}. Use E = Σ P(max ≥ k).`, tex: `\\sum_{k=1}^{6}\\left(1 - \\left(\\tfrac{k-1}{6}\\right)^{${n}}\\right) = ${fmtNum(e, 3)}`, key: true, value: e },
      ];
    },
  }),
  defineQ<{ r: number }>({
    id: 'sum-revealed',
    title: 'Three dice, one showing',
    difficulty: () => 0.3,
    params: (rng) => ({ r: randInt(rng, 1, 6) }),
    text: ({ r }) => `The sum of 3 dice. One of them has been revealed: it's a ${r}.`,
    illustration: ({ r }) => ({ kind: 'dice', count: 3, faces: [r] }),
    pmf: ({ r }) => distToPmf(diceSumDist(2)).map(([v, p]) => [v + r, p] as [number, number]),
    sample({ r }, rng, rec) {
      rec?.die(r, 6);
      const a = die(rng);
      const b = die(rng);
      rec?.die(a, 6);
      rec?.die(b, 6);
      return r + a + b;
    },
    explain: ({ r }) => [{ text: `The revealed die is fixed; the other two average 7.`, tex: `${r} + 7 = ${r + 7}`, key: true, value: r + 7 }],
  }),
  defineQ<{ n: number; g: number }>({
    id: 'heads-given',
    title: 'Heads, given a hint',
    difficulty: ({ g }) => 0.55 + g * 0.04,
    params: (rng) => ({ n: 10, g: pick(rng, [3, 4, 5, 6]) }),
    text: ({ n, g }) => `The number of heads in ${n} coin flips, given that there were at least ${g}.`,
    illustration: ({ n }) => ({ kind: 'coins', count: Math.min(6, n) }),
    pmf({ n, g }) {
      let z = 0;
      for (let j = g; j <= n; j++) z += binomPmf(n, j, 0.5);
      const out: Pmf = [];
      for (let j = g; j <= n; j++) out.push([j, binomPmf(n, j, 0.5) / z]);
      return out;
    },
    sample({ n, g }, rng, rec) {
      for (;;) {
        let h = 0;
        for (let i = 0; i < n; i++) if (rng() < 0.5) h++;
        if (h < g) continue;
        rec?.token(`${h} heads`);
        return h;
      }
    },
    explain({ n, g }) {
      const e = pmfMean(this.pmf({ n, g }));
      return [
        { text: `Without the hint it's ${n / 2}. The hint cuts off the low tail, nudging the mean up.` },
        { text: `Renormalise the binomial over ${g}..${n} and average.`, tex: `\\frac{\\sum_{j\\ge ${g}} j\\binom{${n}}{j}}{\\sum_{j \\ge ${g}}\\binom{${n}}{j}} = ${fmtNum(e, 3)}`, key: true, value: e },
      ];
    },
  }),
  defineQ<{ n: number }>({
    id: 'distinct',
    title: 'Different faces',
    difficulty: ({ n }) => 0.55 + 0.03 * n,
    params: (rng) => ({ n: pick(rng, [4, 6, 8]) }),
    text: ({ n }) => `The number of different faces that show up in ${n} rolls of a die.`,
    illustration: () => ({ kind: 'dice', count: 4 }),
    pmf({ n }) {
      let dist = [1, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const next = new Array(7).fill(0);
        for (let j = 0; j <= 6; j++) {
          if (!dist[j]) continue;
          next[j] += (dist[j] * j) / 6;
          if (j < 6) next[j + 1] += (dist[j] * (6 - j)) / 6;
        }
        dist = next;
      }
      return distToPmf(dist);
    },
    sample({ n }, rng, rec) {
      let seen = 0;
      for (let i = 0; i < n; i++) {
        const f = die(rng);
        rec?.die(f, 6);
        seen |= 1 << f;
      }
      let c = 0;
      for (let f = 1; f <= 6; f++) if (seen & (1 << f)) c++;
      return c;
    },
    explain: ({ n }) => {
      const e = 6 * (1 - (5 / 6) ** n);
      return [{ text: `Each face is missed with chance (5/6)^${n}; add the six indicators.`, tex: `6\\left(1 - (5/6)^{${n}}\\right) = ${fmtNum(e, 3)}`, key: true, value: e }];
    },
  }),
  defineQ<Record<string, number>>({
    id: 'product',
    title: 'Product of two dice',
    difficulty: () => 0.6,
    params: () => ({}),
    text: () => `The product of two dice.`,
    illustration: () => ({ kind: 'dice', count: 2 }),
    pmf() {
      const m = new Map<number, number>();
      for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) m.set(a * b, (m.get(a * b) ?? 0) + 1 / 36);
      return [...m.entries()].sort((x, y) => x[0] - y[0]);
    },
    sample(_p, rng, rec) {
      const a = die(rng);
      const b = die(rng);
      rec?.die(a, 6);
      rec?.die(b, 6);
      return a * b;
    },
    explain: () => [{ text: `Independent, so means multiply. Note the skew: the mean sits above the median.`, tex: `3.5^2 = 12.25`, key: true, value: 12.25 }],
  }),
  defineQ<{ k: number }>({
    id: 'hearts',
    title: 'Hearts in a hand',
    difficulty: () => 0.35,
    params: (rng) => ({ k: pick(rng, [8, 13]) }),
    text: ({ k }) => `The number of hearts in a ${k}-card hand.`,
    illustration: ({ k }) => ({ kind: 'cards', count: Math.min(5, k), highlight: 'heart' }),
    pmf: ({ k }) => {
      const out: Pmf = [];
      for (let j = 0; j <= k; j++) out.push([j, (comb(13, j) * comb(39, k - j)) / comb(52, k)]);
      return out;
    },
    sample({ k }, rng, rec) {
      let h = 0;
      for (const c of sampleWithoutReplacement(rng, 52, k)) {
        rec?.card(c);
        if (Math.floor(c / 13) === 1) h++;
      }
      return h;
    },
    explain: ({ k }) => [{ text: `A quarter of the deck is hearts; linearity does the rest.`, tex: `${k} \\cdot \\tfrac14 = ${k / 4}`, key: true, value: k / 4 }],
  }),
  defineQ<{ n: number }>({
    id: 'min-dice',
    title: 'Lowest die',
    difficulty: ({ n }) => 0.45 + 0.08 * n,
    params: (rng) => ({ n: randInt(rng, 2, 4) }),
    text: ({ n }) => `The lowest of ${n} dice.`,
    illustration: ({ n }) => ({ kind: 'dice', count: n }),
    pmf: ({ n }) => [1, 2, 3, 4, 5, 6].map((k) => [k, ((7 - k) / 6) ** n - ((6 - k) / 6) ** n] as [number, number]),
    sample({ n }, rng, rec) {
      let m = 7;
      for (let i = 0; i < n; i++) {
        const f = die(rng);
        rec?.die(f, 6);
        m = Math.min(m, f);
      }
      return m;
    },
    explain({ n }) {
      const e = pmfMean(this.pmf({ n }));
      return [{ text: `P(min ≥ k) = ((7−k)/6)^${n}. Sum the tails.`, tex: `\\sum_{k=1}^{6} \\left(\\tfrac{7-k}{6}\\right)^{${n}} = ${fmtNum(e, 3)}`, key: true, value: e }];
    },
  }),
] as Quantity<Record<string, number>>[];

export function getQuantity(id: string): Quantity<Record<string, number>> {
  const q = QUANTITIES.find((x) => x.id === id);
  if (!q) throw new Error(`Unknown quantity ${id}`);
  return q;
}

export interface MarketRound {
  quantityId: string;
  params: Record<string, number>;
  maxWidth: number;
  /** Noise flow at your quote: 'buy' = they lift your ask, 'sell' = they hit your bid. */
  noise: ('buy' | 'sell')[];
  /** Uniform used to draw the hidden value (inverse-CDF), so the round is fully seeded. */
  u: number;
}

export interface Trade {
  who: 'bot' | 'noise';
  /** From the counterparty's side: 'buy' means they bought from you at your ask. */
  side: 'buy' | 'sell';
  size: number;
  price: number;
}

export interface MarketResult {
  trades: Trade[];
  ev: number;
  sd: number;
  expectedPnl: number;
  baselinePnl: number;
  realizedPnl: number;
  value: number;
  score: number;
  adverselySelected: boolean;
}

export const TICK = 0.25;

export function marketStats(q: Quantity<Record<string, number>>, params: Record<string, number>) {
  const pmf = q.pmf(params);
  return { pmf, ev: pmfMean(pmf), sd: Math.sqrt(pmfVar(pmf)) };
}

export function generateMarket(rng: Rng, difficulty: number, quantityId?: string): MarketRound {
  const q = quantityId ? getQuantity(quantityId) : pick(rng, QUANTITIES);
  const params = q.params(rng);
  const { sd } = marketStats(q, params);
  const raw = sd * (1.4 - 0.9 * Math.max(0, Math.min(1, difficulty)));
  const maxWidth = Math.max(0.5, Math.round(raw / TICK) * TICK);
  const n = randInt(rng, 0, 2);
  const noise = Array.from({ length: n }, () => (rng() < 0.5 ? 'buy' : 'sell') as 'buy' | 'sell');
  return { quantityId: q.id, params, maxWidth, noise, u: rng() };
}

export function drawValue(round: MarketRound): number {
  const { pmf } = marketStats(getQuantity(round.quantityId), round.params);
  let c = 0;
  for (const [v, p] of pmf) {
    c += p;
    if (round.u < c) return v;
  }
  return pmf[pmf.length - 1][0];
}

/** The bot knows the EV and trades against any quote that excludes it. */
export function botTrades(round: MarketRound, bid: number, ask: number): Trade[] {
  const { ev, sd } = marketStats(getQuantity(round.quantityId), round.params);
  const trades: Trade[] = [];
  const size = (m: number) => Math.max(1, Math.min(10, Math.round((6 * m) / sd)));
  if (ev > ask + 1e-9) trades.push({ who: 'bot', side: 'buy', size: size(ev - ask), price: ask });
  else if (ev < bid - 1e-9) trades.push({ who: 'bot', side: 'sell', size: size(bid - ev), price: bid });
  for (const side of round.noise) trades.push({ who: 'noise', side, size: 1, price: side === 'buy' ? ask : bid });
  return trades;
}

/** Your P&L from a trade if the quantity settles at x. */
export function tradePnl(t: Trade, x: number): number {
  return t.side === 'buy' ? t.size * (t.price - x) : t.size * (x - t.price);
}

export function evaluateQuote(round: MarketRound, bid: number, ask: number): MarketResult {
  const { ev, sd } = marketStats(getQuantity(round.quantityId), round.params);
  const trades = botTrades(round, bid, ask);
  const value = drawValue(round);
  const expectedPnl = trades.reduce((s, t) => s + tradePnl(t, ev), 0);
  const baselinePnl = (round.noise.length * (ask - bid)) / 2;
  const realizedPnl = trades.reduce((s, t) => s + tradePnl(t, value), 0);
  const shortfall = Math.max(0, baselinePnl - expectedPnl);
  // Penalty scale 2σ: off by 0.25σ ≈ 78 points, 0.5σ ≈ 47, 1σ ≈ 5.
  const score = Math.round(100 * Math.exp(-shortfall / (2 * sd)));
  return {
    trades,
    ev,
    sd,
    expectedPnl,
    baselinePnl,
    realizedPnl,
    value,
    score,
    adverselySelected: trades.some((t) => t.who === 'bot'),
  };
}
