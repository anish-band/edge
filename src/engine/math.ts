/** Exact-math helpers shared by templates. All in double precision. */

export function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
}

export function factorial(n: number): number {
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

export function binomPmf(n: number, k: number, p: number): number {
  if (k < 0 || k > n) return 0;
  return comb(n, k) * p ** k * (1 - p) ** (n - k);
}

/** Distribution of the sum of n fair s-sided dice: index = sum. */
export function diceSumDist(n: number, s = 6): number[] {
  let dist = [1];
  for (let d = 0; d < n; d++) {
    const next = new Array(dist.length + s).fill(0);
    for (let t = 0; t < dist.length; t++) {
      if (!dist[t]) continue;
      for (let f = 1; f <= s; f++) next[t + f] += dist[t] / s;
    }
    dist = next;
  }
  return dist;
}

export function harmonic(n: number): number {
  let h = 0;
  for (let i = 1; i <= n; i++) h += 1 / i;
  return h;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function logit(p: number): number {
  return Math.log(p / (1 - p));
}

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

/** Best rational approximation with denominator <= maxDen (continued fractions). */
export function toFraction(x: number, maxDen = 2000, tol = 1e-9): [number, number] | null {
  if (!Number.isFinite(x)) return null;
  let h0 = 0,
    h1 = 1,
    k0 = 1,
    k1 = 0;
  let v = x;
  for (let i = 0; i < 40; i++) {
    const a = Math.floor(v);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > maxDen) break;
    h0 = h1;
    h1 = h2;
    k0 = k1;
    k1 = k2;
    if (Math.abs(x - h1 / k1) < tol) return [h1, k1];
    const frac = v - a;
    if (frac < 1e-12) break;
    v = 1 / frac;
  }
  return Math.abs(x - h1 / k1) < tol ? [h1, k1] : null;
}

export function fmtPct(p: number, digits = 1): string {
  const v = p * 100;
  if (v > 0 && v < 0.1) return '<0.1%';
  if (v < 100 && v > 99.9) return '>99.9%';
  return `${v.toFixed(digits)}%`;
}

export function fmtNum(x: number, digits = 2): string {
  if (Number.isInteger(x)) return String(x);
  return x.toFixed(digits).replace(/\.?0+$/, '');
}

/** "1/3 ≈ 33.3%" style, or just the percentage. */
export function fmtProbExact(p: number): string {
  const f = toFraction(p, 1000);
  if (f && f[1] > 1 && f[1] <= 1000) return `${f[0]}/${f[1]} ≈ ${fmtPct(p)}`;
  return fmtPct(p);
}

export function texFrac(n: number, d: number): string {
  return `\\tfrac{${n}}{${d}}`;
}

/** Mean of a numeric pmf given as [value, prob] pairs. */
export function pmfMean(pmf: [number, number][]): number {
  return pmf.reduce((s, [v, p]) => s + v * p, 0);
}

export function pmfVar(pmf: [number, number][]): number {
  const m = pmfMean(pmf);
  return pmf.reduce((s, [v, p]) => s + p * (v - m) ** 2, 0);
}
