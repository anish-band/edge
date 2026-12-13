/** Probability formatted for the seven-segment readout. */
export function fmtPctSeg(p: number): string {
  const v = Math.max(0, Math.min(100, p * 100));
  return `${v < 10 ? ' ' : ''}${v.toFixed(1)}%`;
}
