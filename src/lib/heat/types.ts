/**
 * Glass heat field, phase 1. Counts and mode values only.
 * Nothing here chooses a colour, draws a hex, or moves the camera.
 */

import type { BandId } from "../camera/rig";

/** Dot colour buckets. The same five the population layer stores. */
export const DOT_BUCKETS = ["neutral", "light", "serious", "recovered", "dead"] as const;
export type DotBucket = (typeof DOT_BUCKETS)[number];

/**
 * One population-grid cell: the record a dot stands for.
 * Daily series are oldest first. The last entry is the current day.
 * A missing series means that quantity has not been reported, not that it is zero.
 */
export type DotCell = {
  lng: number;
  lat: number;
  population: number;
  neutral: number;
  light: number;
  serious: number;
  recovered: number;
  dead: number;
  /** True new cases per day. Incidence uses a 7-day sum. */
  newCasesByDay?: readonly number[];
  /** True currently-infected count per day (light + serious). */
  infectedByDay?: readonly number[];
  /** People in hospital that day. */
  hospitalisedByDay?: readonly number[];
  beds?: number;
  /** Contact events that day. */
  contactsByDay?: readonly number[];
  /** People who moved that day. */
  mobilityByDay?: readonly number[];
  /** People covered by a countermeasure. The responder's own figure, not a delayed report. */
  covered?: number;
};

export type HeatView = "reported" | "review";

export type CellMode = {
  /** Null when the cell is empty, uncertain, or suppressed. The renderer leaves it uncoloured. */
  value: number | null;
  /** Too few people (or beds) for a stable rate. Hatch later, do not colour. */
  uncertain: boolean;
  /** Zero, below the mode threshold, or no measurement. Stays empty. */
  empty: boolean;
  /** Hidden because this mode is review-only and the view is the reported one. */
  suppressed: boolean;
};

export type HeatCell = {
  id: string;
  areaM2: number;
  population: number;
  /** light + serious. People currently infected. */
  infected: number;
  /** light + serious + recovered + dead. The sim's illness total. */
  illness: number;
  neutral: number;
  light: number;
  serious: number;
  recovered: number;
  dead: number;
  /** People per square metre. sum(density * area) recovers the count. */
  populationDensity: number;
  infectionDensity: number;
  illnessDensity: number;
  /** True new cases over the last 7 days, when every sample in the cell had a window. */
  newCases7: number;
  newCasesDensity: number;
  modes: Record<HeatModeId, CellMode>;
};

export type HeatBandResult = {
  band: BandId;
  resolution: number;
  ms: number;
  cells: HeatCell[];
};

export type HeatGrid = {
  seed: number;
  view: HeatView;
  bands: Record<BandId, HeatBandResult>;
  /** People skipped because the coordinate could not be placed. */
  droppedPopulation: number;
  droppedIllness: number;
};

export const HEAT_MODE_IDS = [
  "incidence",
  "prevalence",
  "growth",
  "hospital",
  "contact",
  "mobility",
  "coverage",
  "gap",
] as const;

export type HeatModeId = (typeof HEAT_MODE_IDS)[number];
