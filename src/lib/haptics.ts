/** Light haptics where supported. Silent no-op elsewhere. */
export function buzz(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern);
  } catch {
    // ignore
  }
}
