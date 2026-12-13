/** Shape of GET /stats, shared by client and server. */
export interface Stats {
  count: number;
  histogram: { lo: number; hi: number; counts: number[] };
  median: number;
  truth: number | null;
  /** % of answers within 5 points (probabilities) or 5% (values) of the truth. */
  withinPct: number | null;
  /** Trap rounds: % of answers near the intuitive wrong answer. */
  fellPct: number | null;
  /** Share of players this device beat on this round (or overall for round 5). */
  percentile: number | null;
  you: number;
}
