/**
 * Population accounting. Dots are a view of people: splitting and merging
 * moves the same counts, and a country drawn at any band stays within 2%
 * of its population. No rendering in here.
 */

export const BUCKETS = ["neutral", "light", "serious", "recovered", "dead"] as const;
export type Bucket = (typeof BUCKETS)[number];
export type Buckets = Record<Bucket, number>;

export function emptyBuckets(): Buckets {
  return { neutral: 0, light: 0, serious: 0, recovered: 0, dead: 0 };
}

export function bucketTotal(b: Buckets): number {
  return b.neutral + b.light + b.serious + b.recovered + b.dead;
}

/** People in `src` become integer shares of `weights`. The totals match exactly. */
export function splitBuckets(src: Buckets, weights: number[]): Buckets[] {
  const w = weights.map((x) => (x > 0 ? x : 0));
  const sum = w.reduce((a, b) => a + b, 0) || 1;
  const out = w.map(() => emptyBuckets());
  for (const key of BUCKETS) {
    const raw = w.map((x) => (src[key] * x) / sum);
    const base = raw.map((v) => Math.floor(v));
    const left = src[key] - base.reduce((a, b) => a + b, 0);
    const order = raw
      .map((v, i) => ({ i, f: v - Math.floor(v) }))
      .sort((a, b) => b.f - a.f);
    for (let i = 0; i < out.length; i++) out[i]![key] = base[i]!;
    for (let r = 0; r < left; r++) out[order[r % order.length]!.i]![key] += 1;
  }
  return out;
}

export function mergeBuckets(parts: Buckets[]): Buckets {
  const out = emptyBuckets();
  for (const p of parts) for (const key of BUCKETS) out[key] += p[key];
  return out;
}

/**
 * Hand `dots` out across cells in proportion to population, largest remainder,
 * so the sum of the result is exactly `dots`.
 */
export function allocateDots(pops: number[], dots: number): number[] {
  const out = pops.map(() => 0);
  if (dots <= 0 || pops.length === 0) return out;
  const total = pops.reduce((a, b) => a + b, 0);
  if (total <= 0) return out;
  const raw = pops.map((p) => (dots * p) / total);
  const base = raw.map((v) => Math.floor(v));
  const left = dots - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, f: v - Math.floor(v) }))
    .sort((a, b) => b.f - a.f);
  for (let i = 0; i < out.length; i++) out[i] = base[i]!;
  for (let r = 0; r < left; r++) out[order[r % order.length]!.i]! += 1;
  return out;
}

/** Dots that represent `people` at `n` people per dot, then the people those dots stand for. */
export function represent(people: number, n: number): { dots: number; represented: number } {
  if (!(n > 0) || !(people > 0)) return { dots: 0, represented: 0 };
  if (n <= 1) {
    const dots = Math.round(people);
    return { dots, represented: dots };
  }
  const dots = Math.round(people / n);
  return { dots, represented: dots * n };
}
