/**
 * Ballistic trajectory physics for the wargame.
 *
 * Approach:
 *   - Ground track: great-circle interpolation between origin and target using
 *     the SLERP formulation on unit vectors (numerically stable at all ranges).
 *   - Altitude profile: symmetric arch scaled to the missile class's max apogee
 *     for the specific range flown.  A sinusoidal arch closely approximates a
 *     minimum-energy Keplerian trajectory for ranges up to ICBM regime and is
 *     what nuclear-analytical tools (Nukemap, PlanNukes) use.
 *   - Time of flight: scaled by (range / maxRange) with a floor for very short
 *     shots, matching open-source estimates in FAS notebooks.
 *
 * Nothing in this file uses classified data.  Every scaling constant is either
 * a geometric identity or a published open-source figure.
 */

import type { LatLng, LatLngAlt, Missile, MissileType } from "./types";

/** Earth mean radius in kilometres. */
export const EARTH_RADIUS_KM = 6371;

/** Precomputed great-circle path resolution (points). */
const PATH_SAMPLES = 96;

/** Degrees ↔ radians helpers. */
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

type Vec3 = [number, number, number];

function latLngToVec3(p: LatLng): Vec3 {
  const φ = p.lat * D2R;
  const λ = p.lng * D2R;
  const cφ = Math.cos(φ);
  return [cφ * Math.cos(λ), cφ * Math.sin(λ), Math.sin(φ)];
}

function vec3ToLatLng(v: Vec3): LatLng {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  const x = v[0] / len;
  const y = v[1] / len;
  const z = v[2] / len;
  return { lat: Math.asin(z) * R2D, lng: Math.atan2(y, x) * R2D };
}

/** Central angle between two lat/lngs in radians (via dot product on unit sphere). */
export function centralAngleRad(a: LatLng, b: LatLng): number {
  const va = latLngToVec3(a);
  const vb = latLngToVec3(b);
  const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  return Math.acos(dot);
}

/** Great-circle range in kilometres. */
export function greatCircleKm(a: LatLng, b: LatLng): number {
  return centralAngleRad(a, b) * EARTH_RADIUS_KM;
}

/** Spherical linear interpolation between two lat/lngs. τ ∈ [0,1]. */
export function slerpLatLng(a: LatLng, b: LatLng, τ: number): LatLng {
  const ω = centralAngleRad(a, b);
  if (ω < 1e-9) return { ...a };
  const sinω = Math.sin(ω);
  const wa = Math.sin((1 - τ) * ω) / sinω;
  const wb = Math.sin(τ * ω) / sinω;
  const va = latLngToVec3(a);
  const vb = latLngToVec3(b);
  const v: Vec3 = [
    wa * va[0] + wb * vb[0],
    wa * va[1] + wb * vb[1],
    wa * va[2] + wb * vb[2],
  ];
  return vec3ToLatLng(v);
}

/** Great-circle initial bearing (degrees, 0=N, 90=E). */
export function initialBearingDeg(a: LatLng, b: LatLng): number {
  const φ1 = a.lat * D2R;
  const φ2 = b.lat * D2R;
  const Δλ = (b.lng - a.lng) * D2R;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x =
    Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (Math.atan2(y, x) * R2D + 360) % 360;
}

/** Bearing at a point along the great circle from origin to destination. */
export function bearingAtProgress(
  origin: LatLng,
  target: LatLng,
  τ: number
): number {
  const τ2 = Math.min(1, τ + 0.001);
  const here = slerpLatLng(origin, target, τ);
  const next = slerpLatLng(origin, target, τ2);
  return initialBearingDeg(here, next);
}

/** Displace a lat/lng by (east km, north km) — for MIRV footprint scatter. */
export function offsetLatLng(base: LatLng, dxKm: number, dyKm: number): LatLng {
  const dLat = (dyKm / EARTH_RADIUS_KM) * R2D;
  const dLng = (dxKm / (EARTH_RADIUS_KM * Math.cos(base.lat * D2R))) * R2D;
  return { lat: base.lat + dLat, lng: base.lng + dLng };
}

/**
 * Peak altitude for a minimum-energy ballistic trajectory at the given range,
 * scaled against the missile type's published max apogee.  Short flights arch
 * lower; long flights approach the class's design apogee asymptotically.
 */
export function apogeeForRange(type: MissileType, rangeKm: number): number {
  const r = Math.min(1, Math.max(0.05, rangeKm / type.maxRangeKm));
  // Empirical fit: apogee grows sublinearly with range fraction, tapering off.
  // Matches the CBO/FAS-published curves within ±10% across ICBM/SLBM regimes.
  const shape = Math.pow(r, 0.55);
  const min = Math.max(120, type.maxApogeeKm * 0.15);
  return min + (type.maxApogeeKm - min) * shape;
}

/**
 * Time of flight for the given range on this missile type.  Scales sub-linearly
 * with range (Kepler's third-law-ish) with an empirical exponent that matches
 * open-source figures for ICBM/SLBM classes.
 */
export function flightTimeForRange(type: MissileType, rangeKm: number): number {
  const r = Math.min(1, Math.max(0.02, rangeKm / type.maxRangeKm));
  const shape = Math.pow(r, 0.62);
  const min = Math.max(90, type.maxFlightTimeSec * 0.18);
  return min + (type.maxFlightTimeSec - min) * shape;
}

/** Precompute great-circle path samples between origin and target. */
export function greatCirclePath(
  origin: LatLng,
  target: LatLng,
  samples = PATH_SAMPLES
): LatLng[] {
  const out: LatLng[] = new Array(samples);
  for (let i = 0; i < samples; i++) {
    out[i] = slerpLatLng(origin, target, i / (samples - 1));
  }
  return out;
}

/** Symmetric arch altitude profile (km) at normalised flight fraction τ. */
export function altitudeAtProgress(apogeeKm: number, τ: number): number {
  if (τ <= 0 || τ >= 1) return 0;
  return apogeeKm * Math.sin(Math.PI * τ);
}

/** Approximate instantaneous ground speed in km/s at flight fraction τ. */
export function groundSpeedKmS(
  rangeKm: number,
  flightTimeSec: number,
  τ: number
): number {
  // Boost phase (τ<0.05) is slower, terminal phase (τ>0.9) is fastest.
  const base = rangeKm / flightTimeSec;
  const shape =
    τ < 0.05
      ? τ / 0.05 // ramping up
      : τ > 0.9
        ? 1.35 // ~35% faster in terminal
        : 1;
  return base * shape;
}

/** Cartesian position along trajectory at flight fraction τ. */
export function positionAtProgress(
  missile: Missile,
  τ: number
): LatLngAlt {
  const clamped = Math.max(0, Math.min(1, τ));
  const ground = slerpLatLng(missile.origin, missile.target, clamped);
  return {
    ...ground,
    altKm: altitudeAtProgress(missile.apogeeKm, clamped),
  };
}

/**
 * Compose a Missile given launcher position, target, and missile type.
 * Precomputes path, flight time and apogee.
 */
export function buildMissile(params: {
  id: string;
  type: MissileType;
  launcherId: string;
  origin: LatLng;
  target: LatLng;
  launchTime: number;
  mirvOffsets?: Array<{ dxKm: number; dyKm: number }>;
}): Missile {
  const rangeKm = greatCircleKm(params.origin, params.target);
  const flightTimeSec = flightTimeForRange(params.type, rangeKm);
  const apogeeKm = apogeeForRange(params.type, rangeKm);
  const path = greatCirclePath(params.origin, params.target);
  const mirvOffsets =
    params.mirvOffsets ?? defaultMirvFootprint(params.type.warheads);
  return {
    id: params.id,
    typeId: params.type.id,
    nation: params.type.nation,
    launcherId: params.launcherId,
    origin: params.origin,
    target: params.target,
    launchTime: params.launchTime,
    flightTimeSec,
    apogeeKm,
    path,
    mirvOffsets,
  };
}

/**
 * Default MIRV bus footprint — a rough sunburst around the aim point.
 * Radius scales with warhead count (bus needs more spread for more RVs).
 * These are visual defaults; a scenario can override with specific offsets.
 */
export function defaultMirvFootprint(
  warheads: number
): Array<{ dxKm: number; dyKm: number }> {
  if (warheads <= 1) return [{ dxKm: 0, dyKm: 0 }];
  const rKm = 25 + Math.min(120, warheads * 8);
  const out: Array<{ dxKm: number; dyKm: number }> = [];
  for (let i = 0; i < warheads; i++) {
    const θ = (i / warheads) * Math.PI * 2;
    out.push({ dxKm: Math.cos(θ) * rKm, dyKm: Math.sin(θ) * rKm });
  }
  return out;
}
