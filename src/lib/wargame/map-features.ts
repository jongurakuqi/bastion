/**
 * GeoJSON builders that turn the wargame's declarative Scenario + WorldSnapshot
 * into MapLibre GeoJSON sources.
 *
 * These functions are pure: given the same inputs, they always produce the
 * same output.  The map component subscribes to the tick loop, computes a
 * snapshot, then calls `setData()` on the four sources — no re-render of
 * React trees, no MapLibre style rebuild.
 */

import { slerpLatLng } from "./trajectory";
import type {
  ImpactMark,
  Launcher,
  Missile,
  MissileSnapshot,
  Scenario,
  SimTime,
} from "./types";

// A minimal, MapLibre-compatible feature type — avoids @types/geojson deps.
type GjPoint<Props> = {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: Props;
};

type GjLine<Props> = {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: Array<[number, number]> };
  properties: Props;
};

type Fc<F> = { type: "FeatureCollection"; features: F[] };

export function launchersToGeoJson(launchers: Launcher[]): Fc<
  GjPoint<{
    id: string;
    nation: string;
    kind: Launcher["kind"];
    name: string;
    note?: string;
    missiles: string[];
  }>
> {
  return {
    type: "FeatureCollection",
    features: launchers.map((l) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [l.position.lng, l.position.lat] },
      properties: {
        id: l.id,
        nation: l.nation,
        kind: l.kind,
        name: l.name,
        note: l.note,
        missiles: l.missiles,
      },
    })),
  };
}

/** Full planned arc for every missile in the scenario, whether flying or not. */
export function trajectoryPlansToGeoJson(missiles: Missile[]): Fc<
  GjLine<{ id: string; nation: string; typeId: string }>
> {
  return {
    type: "FeatureCollection",
    features: missiles.map((m) => ({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: m.path.map((p) => [p.lng, p.lat] as [number, number]),
      },
      properties: { id: m.id, nation: m.nation, typeId: m.typeId },
    })),
  };
}

/**
 * Trail of the travelled portion of each in-flight missile, up to a maximum
 * of `maxTrailSamples` points behind the head.  We slice the missile's
 * pre-computed path from a small window behind the current position for a
 * clean "vapour trail" look without over-drawing.
 */
export function trajectoryTrailsToGeoJson(
  missiles: Missile[],
  liveById: Record<string, MissileSnapshot>,
  maxTrailSamples = 32
): Fc<GjLine<{ id: string; nation: string; typeId: string; phase: string }>> {
  const features: GjLine<{ id: string; nation: string; typeId: string; phase: string }>[] = [];
  for (const m of missiles) {
    const snap = liveById[m.id];
    if (!snap) continue;
    const τ = snap.progress;
    const total = m.path.length;
    const currentIdx = Math.min(total - 1, Math.max(0, Math.floor(τ * (total - 1))));
    const start = Math.max(0, currentIdx - maxTrailSamples);
    const trail: Array<[number, number]> = [];
    for (let i = start; i <= currentIdx; i++) {
      trail.push([m.path[i].lng, m.path[i].lat]);
    }
    // Push the exact current position so the trail meets the head cleanly.
    trail.push([snap.position.lng, snap.position.lat]);
    if (trail.length < 2) continue;
    features.push({
      type: "Feature",
      geometry: { type: "LineString", coordinates: trail },
      properties: {
        id: m.id,
        nation: m.nation,
        typeId: m.typeId,
        phase: snap.phase,
      },
    });
  }
  return { type: "FeatureCollection", features };
}

export function missileHeadsToGeoJson(
  live: MissileSnapshot[]
): Fc<
  GjPoint<{
    id: string;
    nation: string;
    typeId: string;
    phase: string;
    altKm: number;
    speedKmS: number;
    progress: number;
    timeToImpactSec: number;
    headingDeg: number;
  }>
> {
  return {
    type: "FeatureCollection",
    features: live.map((s) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [s.position.lng, s.position.lat] },
      properties: {
        id: s.id,
        nation: s.nation,
        typeId: s.typeId,
        phase: s.phase,
        altKm: s.position.altKm,
        speedKmS: s.speedKmS,
        progress: s.progress,
        timeToImpactSec: s.timeToImpactSec,
        headingDeg: s.headingDeg,
      },
    })),
  };
}

export function mirvSpreadToGeoJson(
  live: MissileSnapshot[]
): Fc<GjPoint<{ parentId: string; nation: string }>> {
  const features: GjPoint<{ parentId: string; nation: string }>[] = [];
  for (const s of live) {
    if (!s.mirvSpread) continue;
    for (const p of s.mirvSpread) {
      features.push({
        type: "Feature",
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
        properties: { parentId: s.id, nation: s.nation },
      });
    }
  }
  return { type: "FeatureCollection", features };
}

/**
 * Impact "burst" features — each impact within the last N seconds gets a
 * feature with an `age` property (seconds since impact) so the paint spec
 * can drive an expanding-ring animation.  Older impacts drop out of this
 * source but remain in the persistent impact-mark source.
 */
export function impactBurstsToGeoJson(
  impacts: ImpactMark[],
  now: SimTime,
  windowSec = 8
): Fc<
  GjPoint<{
    id: string;
    nation: string;
    yieldKt: number;
    typeId: string;
    age: number;
  }>
> {
  const features: GjPoint<{
    id: string;
    nation: string;
    yieldKt: number;
    typeId: string;
    age: number;
  }>[] = [];
  for (const m of impacts) {
    const age = now - m.time;
    if (age < 0 || age > windowSec) continue;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [m.position.lng, m.position.lat] },
      properties: {
        id: m.id,
        nation: m.nation,
        yieldKt: m.yieldKt,
        typeId: m.missileTypeId,
        age,
      },
    });
  }
  return { type: "FeatureCollection", features };
}

export function impactMarksToGeoJson(
  impacts: ImpactMark[]
): Fc<GjPoint<{ id: string; nation: string; yieldKt: number }>> {
  return {
    type: "FeatureCollection",
    features: impacts.map((m) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [m.position.lng, m.position.lat] },
      properties: { id: m.id, nation: m.nation, yieldKt: m.yieldKt },
    })),
  };
}

/**
 * Bezier-like arc for a *planned* trajectory when the user is currently
 * dragging a target — provides live feedback before committing the launch.
 * Uses SLERP so it reads correctly at any range on the globe.
 */
export function previewArcGeoJson(
  origin: { lat: number; lng: number },
  target: { lat: number; lng: number },
  samples = 64
): Fc<GjLine<{ preview: true }>> {
  const coords: Array<[number, number]> = [];
  for (let i = 0; i < samples; i++) {
    const p = slerpLatLng(origin, target, i / (samples - 1));
    coords.push([p.lng, p.lat]);
  }
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "LineString", coordinates: coords },
        properties: { preview: true },
      },
    ],
  };
}

/**
 * Convenience: build all four "live" GeoJSON sources at once given a scenario
 * and its latest snapshot.  Called from the render tick.
 */
export function buildLiveSources(
  scenario: Scenario,
  snapshot: {
    time: SimTime;
    liveMissiles: MissileSnapshot[];
    impacts: ImpactMark[];
  }
) {
  const liveById: Record<string, MissileSnapshot> = {};
  for (const s of snapshot.liveMissiles) liveById[s.id] = s;
  return {
    plans: trajectoryPlansToGeoJson(scenario.missiles),
    trails: trajectoryTrailsToGeoJson(scenario.missiles, liveById),
    heads: missileHeadsToGeoJson(snapshot.liveMissiles),
    mirv: mirvSpreadToGeoJson(snapshot.liveMissiles),
    bursts: impactBurstsToGeoJson(snapshot.impacts, snapshot.time),
    marks: impactMarksToGeoJson(snapshot.impacts),
  };
}
