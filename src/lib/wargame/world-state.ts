/**
 * World-state derivation.
 *
 * The Scenario carries persistent declarative state (launchers, launched
 * missiles, impacts).  The `snapshotAt(scenario, t)` function derives the
 * transient render state for a specific sim-time — where each in-flight
 * missile currently is, what its phase is, and which impacts have already
 * occurred by t.
 *
 * Deterministic: same (scenario, t) always yields the same snapshot.
 */

import { MISSILE_TYPES_BY_ID } from "./arsenals";
import {
  bearingAtProgress,
  offsetLatLng,
  groundSpeedKmS,
  greatCircleKm,
  positionAtProgress,
} from "./trajectory";
import type {
  ImpactMark,
  Missile,
  MissilePhase,
  MissileSnapshot,
  Scenario,
  SimTime,
} from "./types";

export type WorldSnapshot = {
  time: SimTime;
  liveMissiles: MissileSnapshot[];
  impacts: ImpactMark[];
};

function phaseFor(missile: Missile, τ: number, type: { boostSec: number; terminalFrac: number }): MissilePhase {
  if (τ <= 0) return "prelaunch";
  if (τ >= 1) return "impacted";
  const boostFrac = Math.min(0.35, type.boostSec / missile.flightTimeSec);
  if (τ < boostFrac) return "boost";
  if (τ > 1 - type.terminalFrac) return "terminal";
  return "coast";
}

/** Convert a live in-flight missile to a render-ready snapshot. */
function toSnapshot(missile: Missile, t: SimTime): MissileSnapshot | null {
  const type = MISSILE_TYPES_BY_ID[missile.typeId];
  if (!type) return null;
  const τ = (t - missile.launchTime) / missile.flightTimeSec;
  if (τ <= 0) {
    return {
      id: missile.id,
      typeId: missile.typeId,
      nation: missile.nation,
      origin: missile.origin,
      target: missile.target,
      position: { ...missile.origin, altKm: 0 },
      headingDeg: bearingAtProgress(missile.origin, missile.target, 0),
      phase: "prelaunch",
      progress: 0,
      speedKmS: 0,
      timeToImpactSec: missile.flightTimeSec,
    };
  }
  if (τ >= 1) return null;
  const pos = positionAtProgress(missile, τ);
  const rangeKm = greatCircleKm(missile.origin, missile.target);
  const speedKmS = groundSpeedKmS(rangeKm, missile.flightTimeSec, τ);
  const heading = bearingAtProgress(missile.origin, missile.target, τ);
  const phase = phaseFor(missile, τ, type);
  const spread =
    phase === "terminal"
      ? missile.mirvOffsets.map((o) => offsetLatLng(missile.target, o.dxKm, o.dyKm))
      : undefined;
  return {
    id: missile.id,
    typeId: missile.typeId,
    nation: missile.nation,
    origin: missile.origin,
    target: missile.target,
    position: pos,
    headingDeg: heading,
    phase,
    progress: τ,
    speedKmS,
    timeToImpactSec: (1 - τ) * missile.flightTimeSec,
    mirvSpread: spread,
  };
}

/** Impact marks that have occurred at or before sim-time t. */
function impactsAt(missile: Missile, t: SimTime): ImpactMark[] {
  const type = MISSILE_TYPES_BY_ID[missile.typeId];
  if (!type) return [];
  const impactTime = missile.launchTime + missile.flightTimeSec;
  if (t < impactTime) return [];
  return missile.mirvOffsets.map((o, i) => ({
    id: `${missile.id}#${i}`,
    position: offsetLatLng(missile.target, o.dxKm, o.dyKm),
    time: impactTime,
    yieldKt: type.yieldKtPerWarhead,
    nation: missile.nation,
    missileTypeId: missile.typeId,
  }));
}

export function snapshotAt(scenario: Scenario, t: SimTime): WorldSnapshot {
  const live: MissileSnapshot[] = [];
  const impacts: ImpactMark[] = [];
  for (const m of scenario.missiles) {
    const snap = toSnapshot(m, t);
    if (snap) live.push(snap);
    else impacts.push(...impactsAt(m, t));
  }
  // Also include any explicit pre-recorded impacts (e.g. seeded scenarios).
  for (const mark of scenario.impacts) {
    if (mark.time <= t) impacts.push(mark);
  }
  return { time: t, liveMissiles: live, impacts };
}

export function emptyScenario(id = "scratch", name = "Blank scenario"): Scenario {
  return {
    id,
    name,
    t0Utc: new Date().toISOString(),
    launchers: [],
    missiles: [],
    impacts: [],
  };
}
