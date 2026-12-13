/** Crowd stats. Phase 8 wires this to the backend; without one, the crowd UI simply hides. */
import type { RoundRecord } from '../store/daily';

export interface CrowdSummary {
  percentile: number | null;
  trapFellPct: number | null;
  trackShare(): void;
}

export function useCrowd(_dateKey: string | null, _rounds: RoundRecord[]): CrowdSummary | null {
  return null;
}
