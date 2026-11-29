/**
 * Baseline curves shown under the globe. Pure functions, no rendering.
 *
 * - `baseline`: fully mixed SEIR, no interventions, RK4 with a fixed step,
 *   seeded with 1 infectious person per 100,000.
 * - `onsetCurve`: daily case onsets after a single common exposure, from a
 *   log-normal incubation distribution.
 */

export const SEED_SHARE = 1e-5;
const STEPS_PER_DAY = 20;

export type BaselineInput = { r0: number; latentDays: number; infectiousDays: number };

export type BaselineResult = {
  /** Share of the population infectious at the start of each day, index = day. */
  infectious: number[];
  horizonDays: number;
  peakDay: number;
  peakShare: number;
  /** Share ever infected by the end of the horizon (1 - S at the end). */
  attackRate: number;
};

type State = [s: number, e: number, i: number, r: number];

function derivative([s, e, i]: State, beta: number, sigma: number, gamma: number): State {
  const infection = beta * s * i;
  return [-infection, infection - sigma * e, sigma * e - gamma * i, gamma * i];
}

function rk4(y: State, h: number, beta: number, sigma: number, gamma: number): State {
  const k1 = derivative(y, beta, sigma, gamma);
  const y2 = y.map((v, n) => v + (h / 2) * k1[n]!) as State;
  const k2 = derivative(y2, beta, sigma, gamma);
  const y3 = y.map((v, n) => v + (h / 2) * k2[n]!) as State;
  const k3 = derivative(y3, beta, sigma, gamma);
  const y4 = y.map((v, n) => v + h * k3[n]!) as State;
  const k4 = derivative(y4, beta, sigma, gamma);
  return y.map((v, n) => v + (h / 6) * (k1[n]! + 2 * k2[n]! + 2 * k3[n]! + k4[n]!)) as State;
}

/** Runs day by day; returns the series up to `maxDays`. The baseline seeds `SEED_SHARE` infectious people. */
export function simulateSeir(
  input: BaselineInput,
  maxDays: number,
  seed: { share: number; into: "E" | "I" } = { share: SEED_SHARE, into: "I" },
): { s: number[]; i: number[] } {
  const sigma = 1 / input.latentDays;
  const gamma = 1 / input.infectiousDays;
  const beta = input.r0 * gamma;
  const h = 1 / STEPS_PER_DAY;
  let y: State = seed.into === "E" ? [1 - seed.share, seed.share, 0, 0] : [1 - seed.share, 0, seed.share, 0];
  const s = [y[0]];
  const i = [y[2]];
  for (let day = 1; day <= maxDays; day++) {
    for (let k = 0; k < STEPS_PER_DAY; k++) y = rk4(y, h, beta, sigma, gamma);
    s.push(y[0]);
    i.push(y[2]);
  }
  return { s, i };
}

const MAX_DAYS = 730;

export function baseline(input: BaselineInput): BaselineResult {
  const run = simulateSeir(input, MAX_DAYS);
  let peakDay = 0;
  for (let d = 1; d < run.i.length; d++) if (run.i[d]! > run.i[peakDay]!) peakDay = d;
  const horizonDays = Math.min(MAX_DAYS, Math.max(60, Math.ceil((peakDay * 2) / 30) * 30));
  return {
    infectious: run.i.slice(0, horizonDays + 1),
    horizonDays,
    peakDay,
    peakShare: run.i[peakDay]!,
    attackRate: 1 - run.s[horizonDays]!,
  };
}

/** Solves z = 1 - exp(-R0 z) for the positive root (0 when R0 <= 1). */
export function finalSize(r0: number): number {
  if (r0 <= 1) return 0;
  let z = 0.9;
  for (let n = 0; n < 200; n++) {
    const f = z - 1 + Math.exp(-r0 * z);
    const df = 1 - r0 * Math.exp(-r0 * z);
    const next = z - f / df;
    if (Math.abs(next - z) < 1e-14) return next;
    z = next;
  }
  return z;
}

/** Abramowitz and Stegun 7.1.26, absolute error below 1.5e-7. */
export function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
  return sign * (1 - poly * Math.exp(-ax * ax));
}

export function lognormalCdf(x: number, median: number, dispersion: number): number {
  if (x <= 0) return 0;
  const mu = Math.log(median);
  const sigma = Math.log(dispersion);
  return 0.5 * (1 + erf((Math.log(x) - mu) / (sigma * Math.SQRT2)));
}

export type OnsetInput = { medianDays: number; dispersion: number; cases: number };

export type OnsetResult = {
  /** Expected onsets during day d (from d to d + 1 after exposure), index = day. */
  onsets: number[];
  /** The same curve as a share of all cases; sums to the covered probability mass. */
  share: number[];
  horizonDays: number;
  peakDay: number;
  peakOnsets: number;
  /** Probability mass inside the horizon. */
  covered: number;
};

export function onsetCurve(input: OnsetInput, horizonDays?: number): OnsetResult {
  const { medianDays, dispersion, cases } = input;
  let horizon = horizonDays ?? 0;
  if (!horizonDays) {
    while (lognormalCdf(horizon, medianDays, dispersion) < 0.99 && horizon < 365) horizon++;
  }
  const share: number[] = [];
  for (let d = 0; d < horizon; d++) {
    share.push(lognormalCdf(d + 1, medianDays, dispersion) - lognormalCdf(d, medianDays, dispersion));
  }
  let peakDay = 0;
  for (let d = 1; d < share.length; d++) if (share[d]! > share[peakDay]!) peakDay = d;
  return {
    onsets: share.map((p) => p * cases),
    share,
    horizonDays: horizon,
    peakDay,
    peakOnsets: share[peakDay]! * cases,
    covered: share.reduce((a, b) => a + b, 0),
  };
}
