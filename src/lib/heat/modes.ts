/**
 * One config entry per heat mode. Values and thresholds only.
 * Palettes, contours on the globe, and the legend are later phases.
 */

import { HEAT_MODE_IDS, type HeatModeId } from "./types";

export type ScaleType = "fixed" | "relative";
export type Ramp = "sequential" | "diverging";

export type HeatMode = {
  id: HeatModeId;
  name: string;
  unit: string;
  /** How the cell rate is built. The aggregator is the thing that evaluates it. */
  source: string;
  scale: ScaleType;
  ramp: Ramp;
  fixedMin: number;
  fixedMax: number;
  /** Pivot for a diverging ramp. Null on a sequential ramp. */
  center: number | null;
  contours: readonly number[];
  /** Sequential: value at or under this is empty. Diverging: absolute value at or under this is empty. */
  emptyAtOrBelow: number;
  /** Fewer people than this and a non-zero rate is uncertain, not coloured. */
  minPopulation: number;
  /** Hospital stress is uncertain below this many beds. Null for other modes. */
  minBeds: number | null;
  /**
   * Days the reported series lags the true series.
   * 3 matches the infection-known link. 2 matches the hospital-known link.
   * Coverage and mobility are the responder's own figures, so the lag is 0.
   */
  reportingDelayDays: number;
  /** True minus reported. Hidden unless the view is review. */
  reviewOnly: boolean;
  /** Day window for sums. Null means the lagged single day. */
  windowDays: number | null;
};

/** Below this, a rate is not stable enough to colour. */
export const STABLE_POPULATION = 1000;

/** The infection-known link: what is reported is three days late. */
export const REPORTING_DELAY_DAYS = 3;

/** The hospital-known link: hospital pressure is reported two days late. */
export const HOSPITAL_DELAY_DAYS = 2;

export const INCIDENCE_WINDOW_DAYS = 7;

/** Fixed physical scale unless a mode says otherwise. */
export const HEAT_LAYER = {
  defaultScale: "fixed" as const,
  relativePercentile: 0.98,
  relativeMaxChangePerSec: 0.05,
};

export const HEAT_MODES: Record<HeatModeId, HeatMode> = {
  incidence: {
    id: "incidence",
    name: "Incidence",
    unit: "per 100,000 / 7 days",
    source: "reportedNewCases7 / population * 100000",
    scale: "fixed",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 500,
    center: null,
    contours: [1, 10, 50, 100, 250],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: REPORTING_DELAY_DAYS,
    reviewOnly: false,
    windowDays: INCIDENCE_WINDOW_DAYS,
  },
  prevalence: {
    id: "prevalence",
    name: "Prevalence",
    unit: "share",
    source: "reportedInfected / population",
    scale: "fixed",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 0.2,
    center: null,
    contours: [0.001, 0.005, 0.02, 0.05, 0.1],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: REPORTING_DELAY_DAYS,
    reviewOnly: false,
    windowDays: null,
  },
  growth: {
    id: "growth",
    name: "Growth Rt",
    unit: "ratio",
    source: "reportedNewCases7 / reportedPrevCases7",
    scale: "fixed",
    ramp: "diverging",
    fixedMin: 0,
    fixedMax: 2,
    center: 1,
    contours: [0.5, 0.8, 1, 1.2, 1.5],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: REPORTING_DELAY_DAYS,
    reviewOnly: false,
    windowDays: INCIDENCE_WINDOW_DAYS,
  },
  hospital: {
    id: "hospital",
    name: "Hospital stress",
    unit: "occupancy",
    source: "reportedHospitalised / beds",
    scale: "fixed",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 1.5,
    center: null,
    contours: [0.7, 0.85, 0.95, 1.05, 1.2],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: 20,
    reportingDelayDays: HOSPITAL_DELAY_DAYS,
    reviewOnly: false,
    windowDays: null,
  },
  contact: {
    id: "contact",
    name: "Contact intensity",
    unit: "contacts per person",
    source: "reportedContacts / population",
    scale: "relative",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 40,
    center: null,
    contours: [1, 3, 8, 15, 30],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: REPORTING_DELAY_DAYS,
    reviewOnly: false,
    windowDays: null,
  },
  mobility: {
    id: "mobility",
    name: "Mobility flow",
    unit: "share moving",
    source: "reportedMobility / population",
    scale: "relative",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 1,
    center: null,
    contours: [0.05, 0.1, 0.2, 0.35, 0.5],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: 0,
    reviewOnly: false,
    windowDays: null,
  },
  coverage: {
    id: "coverage",
    name: "Countermeasure coverage",
    unit: "share covered",
    source: "covered / population",
    scale: "fixed",
    ramp: "sequential",
    fixedMin: 0,
    fixedMax: 1,
    center: null,
    contours: [0.2, 0.4, 0.6, 0.8, 0.9],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: 0,
    reviewOnly: false,
    windowDays: null,
  },
  gap: {
    id: "gap",
    name: "Reporting gap",
    unit: "per 100,000 / 7 days",
    source: "(trueNewCases7 - reportedNewCases7) / population * 100000",
    scale: "fixed",
    ramp: "diverging",
    fixedMin: -200,
    fixedMax: 200,
    center: 0,
    contours: [-100, -25, -5, 5, 25, 100],
    emptyAtOrBelow: 0,
    minPopulation: STABLE_POPULATION,
    minBeds: null,
    reportingDelayDays: REPORTING_DELAY_DAYS,
    reviewOnly: true,
    windowDays: INCIDENCE_WINDOW_DAYS,
  },
};

/** Sum of `windowDays` ending `delayDays` before the last entry. Null when the series is too short. */
export function sumWindow(
  series: readonly number[] | undefined,
  delayDays: number,
  windowDays: number,
): number | null {
  if (!series || windowDays <= 0 || delayDays < 0) return null;
  const end = series.length - delayDays;
  const start = end - windowDays;
  if (start < 0 || end > series.length) return null;
  let sum = 0;
  for (let i = start; i < end; i++) sum += series[i]!;
  return sum;
}

/** Single day, `delayDays` before the last entry. Null when the series is too short. */
export function latestLagged(series: readonly number[] | undefined, delayDays: number): number | null {
  if (!series || delayDays < 0) return null;
  const index = series.length - 1 - delayDays;
  if (index < 0 || index >= series.length) return null;
  return series[index]!;
}

/**
 * Nearest-rank percentile. `p` is 0 to 1. Empty input returns 0.
 * The relative scale uses p = 0.98.
 */
export function percentile(values: readonly number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1));
  return sorted[rank]!;
}

/**
 * Move the previous ceiling toward `target` by at most 5 percent per second.
 * The first sample (no previous ceiling) adopts the target.
 */
export function stepRelativeScale(previous: number | null, target: number, dtSec: number): number {
  if (!Number.isFinite(target)) return previous ?? 0;
  if (previous == null || !(previous > 0)) return target;
  if (!(dtSec > 0)) return previous;
  const cap = Math.pow(1 + HEAT_LAYER.relativeMaxChangePerSec, dtSec);
  const ratio = target / previous;
  const clamped = Math.min(cap, Math.max(1 / cap, ratio));
  return previous * clamped;
}

export type ResolvedScale = {
  scale: ScaleType;
  min: number;
  max: number;
  center: number | null;
};

/** Colour domain for a mode. Fixed is the default. Pass `override` when the operator flips the scale. */
export function resolveScale(
  mode: HeatMode,
  coloured: readonly number[],
  previous: number | null,
  dtSec: number,
  override?: ScaleType,
): ResolvedScale {
  const scale = override ?? mode.scale;
  if (scale === "fixed") {
    return { scale, min: mode.fixedMin, max: mode.fixedMax, center: mode.center };
  }
  if (scale === "relative") {
    const target = percentile(coloured, HEAT_LAYER.relativePercentile);
    const max = stepRelativeScale(previous, target, dtSec);
    return { scale, min: mode.fixedMin, max, center: mode.center };
  }
  const exhaustive: never = scale;
  throw new Error(`scale ${String(exhaustive)}`);
}

export function modeList(): HeatMode[] {
  return HEAT_MODE_IDS.map((id) => HEAT_MODES[id]);
}
