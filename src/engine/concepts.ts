import type { Concept } from './types';

export interface ConceptInfo {
  id: Concept;
  title: string;
  /** One plain-language paragraph. */
  insight: string;
}

export const CONCEPT_INFO: Record<Concept, ConceptInfo> = {
  counting: {
    id: 'counting',
    title: 'Count the ways',
    insight:
      'When every outcome is equally likely, probability is just counting: favourable outcomes over all outcomes. The trick is choosing a way of listing outcomes that really is equally likely. Two dice give 36 ordered pairs, not 21 unordered ones.',
  },
  complement: {
    id: 'complement',
    title: 'Complement trick',
    insight:
      '"At least one" is messy to count directly because it hides many overlapping cases. Its opposite, "none at all", is usually one clean product. Compute that and subtract from 1.',
  },
  conditional: {
    id: 'conditional',
    title: 'Conditioning',
    insight:
      'New information shrinks the world of possibilities. To condition, cross out every outcome the information rules out and renormalise what is left. The subtle part is noticing exactly which outcomes a piece of information rules out, and how it was produced.',
  },
  bayes: {
    id: 'bayes',
    title: 'Base rates',
    insight:
      'How likely a test result is given the truth is not how likely the truth is given the result. Start from how common the thing is (the base rate), then weigh the evidence. Rare conditions mean even good tests produce mostly false alarms.',
  },
  expectation: {
    id: 'expectation',
    title: 'Expected value',
    insight:
      'The expected value is the long-run average: each outcome weighted by its probability. It is what a game is worth if you could play it forever, and the fair price to pay for one play.',
  },
  linearity: {
    id: 'linearity',
    title: 'Linearity of expectation',
    insight:
      'The average of a sum is the sum of the averages, always, even when the pieces depend on each other. Break a messy count into simple 0/1 indicators and add up their probabilities.',
  },
  markov: {
    id: 'markov',
    title: 'States and chains',
    insight:
      'Many waiting-time and streak problems only need you to remember a little: the current streak, the current bankroll. Name those states, write how one step moves between them, and the problem becomes a small system you can solve.',
  },
  stopping: {
    id: 'stopping',
    title: 'Optimal stopping',
    insight:
      'When you can stop or continue, stop exactly when what you have beats the value of carrying on. Work backwards from the last decision, where the answer is obvious.',
  },
  distributions: {
    id: 'distributions',
    title: 'Shape of chance',
    insight:
      'An average hides the spread. Sums pile up in the middle, small samples swing wildly, and extremes behave differently from the centre. Picture the whole histogram, not just one number.',
  },
  kelly: {
    id: 'kelly',
    title: 'Kelly sizing',
    insight:
      'A positive edge tells you to bet; it does not tell you how much. Kelly stakes edge ÷ odds, the fraction that grows your bankroll fastest over time. Bet more than that and you grow slower, and at twice Kelly you stop growing at all.',
  },
  market: {
    id: 'market',
    title: 'Making markets',
    insight:
      'A two-sided quote is a bet on where the true value lies. Centre it on the expected value; the width is your fee for being wrong. Tighter quotes trade more but leave less room for error.',
  },
  'adverse-selection': {
    id: 'adverse-selection',
    title: 'Adverse selection',
    insight:
      'The people most eager to trade with you are often the ones who know more. If your quote gets hit, ask why. Being filled is evidence that you were mispriced.',
  },
};
