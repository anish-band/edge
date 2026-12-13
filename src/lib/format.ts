/** Probability formatted for the seven-segment readout. */
export function fmtPctSeg(p: number): string {
  const v = Math.max(0, Math.min(100, p * 100));
  return `${v < 10 ? ' ' : ''}${v.toFixed(1)}%`;
}

export function bandColor(points: number): string {
  return points >= 85 ? 'var(--great)' : points >= 60 ? 'var(--good)' : points >= 35 ? 'var(--meh)' : 'var(--miss)';
}

export function fmtCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}
