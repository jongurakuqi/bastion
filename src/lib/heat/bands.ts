/**
 * One H3 resolution per altitude band, and the cross-fade between them.
 * Weights are a pure function of altitude. This file does not read or move the camera.
 * The band edges are the camera table in `src/lib/camera/rig.ts`.
 */

import { BANDS, BAND_TOP, MAX_ALT, MIN_ALT, type BandId } from "../camera/rig";

/**
 * H3 resolution for each band. Coarser bands use a lower resolution.
 * Average hex edge (H3): res 1 ~483 km, res 2 ~183 km, res 3 ~69 km,
 * res 5 ~9.9 km, res 7 ~1.4 km, res 9 ~201 m.
 * Street and city are finer than the 0.5 degree population cells, so a dot
 * cell lands in one hex there. Coarser bands merge those cells.
 */
export const BAND_RESOLUTION: Record<BandId, number> = {
  GLOBE: 1,
  CONTINENT: 2,
  COUNTRY: 3,
  REGION: 5,
  CITY: 7,
  STREET: 9,
};

/**
 * Share of a band's log-altitude span, at each end, where the neighbouring
 * resolution still has weight. This is a fraction of altitude, not a duration.
 */
export const CROSS_FADE_FRACTION = 0.25;

export type ResolutionWeight = {
  band: BandId;
  resolution: number;
  weight: number;
};

const TOPS: number[] = BANDS.filter((band) => band !== "GLOBE").map((band) => BAND_TOP[band]);

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function logBlend(altitude: number, lo: number, hi: number): number {
  if (!(hi > lo)) return 1;
  const t = (Math.log(altitude) - Math.log(lo)) / (Math.log(hi) - Math.log(lo));
  return clamp(t, 0, 1);
}

function place(altitude: number): { index: number; u: number } {
  const alt = clamp(altitude, MIN_ALT, MAX_ALT);
  let index = 0;
  while (index < TOPS.length && alt > TOPS[index]!) index += 1;
  const lo = index === 0 ? MIN_ALT : TOPS[index - 1]!;
  const hi = index === BANDS.length - 1 ? MAX_ALT : TOPS[index]!;
  return { index, u: logBlend(alt, lo, hi) };
}

/** Band whose top contains `altitude`, using the same edges as the camera table. */
export function bandForAltitude(altitude: number): BandId {
  return BANDS[place(altitude).index]!;
}

/**
 * Weights for the one or two resolutions a later renderer should mix.
 * They sum to 1. At a band boundary each side is 0.5. Mid-band is a single resolution.
 */
export function crossFadeWeights(altitude: number): ResolutionWeight[] {
  const { index, u } = place(altitude);
  const band = BANDS[index]!;
  const finer = index > 0 ? BANDS[index - 1]! : null;
  const coarser = index < BANDS.length - 1 ? BANDS[index + 1]! : null;
  let primary = 1;
  let other: BandId | null = null;
  let otherWeight = 0;
  if (finer && u < CROSS_FADE_FRACTION) {
    otherWeight = 0.5 * ((CROSS_FADE_FRACTION - u) / CROSS_FADE_FRACTION);
    primary = 1 - otherWeight;
    other = finer;
  } else if (coarser && u > 1 - CROSS_FADE_FRACTION) {
    otherWeight = 0.5 * ((u - (1 - CROSS_FADE_FRACTION)) / CROSS_FADE_FRACTION);
    primary = 1 - otherWeight;
    other = coarser;
  }
  const weights: ResolutionWeight[] = [{ band, resolution: BAND_RESOLUTION[band], weight: primary }];
  if (other && otherWeight > 0) {
    weights.push({ band: other, resolution: BAND_RESOLUTION[other], weight: otherWeight });
  }
  weights.sort((a, b) => a.resolution - b.resolution);
  return weights;
}
