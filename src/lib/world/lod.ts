/**
 * Dot scale by zoom: how many people one dot stands for.
 * Shared by the legend (UI) and the population layer (renderer) so they can never disagree.
 * Pure functions, no rendering or DOM.
 */

import type { BandId } from "@/lib/camera/rig";
import { PEOPLE_PER_DOT } from "@/lib/camera/rig";

/** People per dot at each level, coarse to fine. The live scale is PEOPLE_PER_DOT on the camera band. */
export const DOT_LEVELS = [1_000_000, 100_000, 10_000, 1_000, 100, 10, 1] as const;

const BAND_LEVEL: Record<BandId, number> = {
  GLOBE: 0,
  CONTINENT: 1,
  COUNTRY: 2,
  REGION: 3,
  CITY: 4,
  STREET: 6,
};

/** Level index for an altitude band. Street is one person per dot. */
export function levelForBand(band: BandId): number {
  return BAND_LEVEL[band];
}

export function peopleForBand(band: BandId): number {
  return PEOPLE_PER_DOT[band];
}

/**
 * Camera zoom (normalised, globe reading below 7.5) above which we move to the next finer level.
 * Anchors from the brief: ~1M at full globe, 10k at country level, 100 at city level, 1 at street.
 */
const STEP_UP = [2.6, 4.3, 6.6, 9.3, 12.2, 14.6] as const;
const HYSTERESIS = 0.22;

/** Index into DOT_LEVELS for a zoom, with hysteresis around `prev` so a hovering wheel never flickers. */
export function dotLevelFor(zoom: number, prev = -1): number {
  if (prev >= 0) {
    const up = STEP_UP[prev];
    const down = prev > 0 ? STEP_UP[prev - 1] : -Infinity;
    if ((up === undefined || zoom <= up + HYSTERESIS) && zoom >= down - HYSTERESIS) return prev;
  }
  let level = 0;
  while (level < STEP_UP.length && zoom > STEP_UP[level]!) level++;
  return level;
}

export function peoplePerDot(level: number): number {
  return DOT_LEVELS[Math.max(0, Math.min(DOT_LEVELS.length - 1, level))]!;
}

export function formatPeople(n: number): string {
  return n.toLocaleString("en-US");
}

export function legendRatio(level: number): string {
  const n = peoplePerDot(level);
  return n === 1 ? "1 dot = 1 person" : `1 dot = ${formatPeople(n)} people`;
}

export function levelName(level: number): string {
  return ["World", "Region", "Country", "Province", "City", "District", "Street"][
    Math.max(0, Math.min(6, level))
  ]!;
}
