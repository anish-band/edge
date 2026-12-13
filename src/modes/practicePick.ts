/** Practice problem selection: adaptive difficulty from per-concept Elo. */
import { generateBets, practiceBetCount, type Bet } from '../engine/bets';
import { BASE_RATING, targetDifficulty, weakest, type Rating } from '../engine/elo';
import { generateMarket, type MarketRound } from '../engine/market';
import { rngFrom } from '../engine/rng';
import { TEMPLATES } from '../engine/templates';
import { CONCEPTS, type Concept, type JsonParams } from '../engine/types';

export type PracticeMode = 'mixed' | 'weak' | 'gut' | 'bet' | 'market';

export type PracticeProblem =
  | { kind: 'gut'; templateId: string; params: JsonParams; concept?: Concept }
  | { kind: 'bet'; bets: Bet[] }
  | { kind: 'market'; round: MarketRound };

type Ratings = Partial<Record<Concept, Rating>>;

function ratingOf(ratings: Ratings, concepts: Concept[]): number {
  return concepts.reduce((s, c) => s + (ratings[c]?.r ?? BASE_RATING), 0) / concepts.length;
}

function pickGut(seed: string, ratings: Ratings, concept: Concept | undefined, recent: string[]): PracticeProblem {
  const rng = rngFrom('practice-gut', seed);
  let pool = TEMPLATES.filter((t) => !concept || t.concepts.includes(concept));
  if (pool.length === 0) pool = TEMPLATES;
  const fresh = pool.filter((t) => !recent.includes(t.id));
  const choices = fresh.length ? fresh : pool;
  const t = choices[Math.floor(rng() * choices.length)];
  const d = targetDifficulty(ratingOf(ratings, concept ? [concept] : t.concepts));
  return { kind: 'gut', templateId: t.id, params: t.generate(rng, d), concept };
}

export function pickProblem(mode: PracticeMode, seed: string, ratings: Ratings, recent: string[], concept?: Concept): PracticeProblem {
  const rng = rngFrom('practice-pick', seed);
  if (mode === 'weak') {
    const c = weakest(ratings, [...CONCEPTS]);
    if (c === 'kelly') mode = 'bet';
    else if (c === 'market' || c === 'adverse-selection') mode = 'market';
    else return pickGut(seed, ratings, c, recent);
  }
  if (mode === 'mixed') {
    const r = rng();
    mode = r < 0.7 ? 'gut' : r < 0.85 ? 'bet' : 'market';
  }
  if (mode === 'bet') {
    const r2 = rngFrom('practice-bets', seed);
    return { kind: 'bet', bets: generateBets(r2, practiceBetCount(r2), targetDifficulty(ratingOf(ratings, ['kelly']))) };
  }
  if (mode === 'market') {
    return { kind: 'market', round: generateMarket(rngFrom('practice-market', seed), targetDifficulty(ratingOf(ratings, ['market']))) };
  }
  return pickGut(seed, ratings, concept, recent);
}
