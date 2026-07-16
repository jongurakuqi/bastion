// Client-side SGP4 propagation from CelesTrak OMM catalog (live satellite motion).

import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  json2satrec,
  propagate,
  type OMMJsonObjectV3,
  type SatRec,
} from "satellite.js";
import type {
  CelesTrakGroup,
  SatelliteCatalogEntry,
  SatelliteKind,
  SatellitePosition,
} from "@/lib/satellites";
import { satelliteGlobeAltitudeExact } from "@/lib/satellite-globe-altitude";

export type { SatelliteCatalogEntry };

export type SatelliteOrbitGlobePath = {
  noradId: number;
  name: string;
  isSelected: boolean;
  points: { lat: number; lng: number; alt: number }[];
};

const recCache = new Map<number, SatRec>();

function satRecFor(entry: SatelliteCatalogEntry): SatRec | null {
  const hit = recCache.get(entry.noradId);
  if (hit) return hit;
  try {
    const rec = json2satrec(entry.omm as unknown as OMMJsonObjectV3);
    recCache.set(entry.noradId, rec);
    return rec;
  } catch {
    return null;
  }
}

export function inferSatelliteKind(name: string, group?: CelesTrakGroup): SatelliteKind {
  const n = name.toUpperCase();
  if (n.includes("ISS") || n.includes("ZARYA") || n.includes("NAUKA")) return "iss";
  if (group === "weather" || n.includes("GOES") || n.includes("NOAA") || n.includes("METEOSAT")) {
    return "weather";
  }
  if (
    group === "resource" ||
    n.includes("LANDSAT") ||
    n.includes("SENTINEL") ||
    n.includes("MODIS") ||
    n.includes("RESOURCESAT")
  ) {
    return "earth";
  }
  if (n.includes("STARLINK") || n.includes("INTELSAT") || n.includes("SES") || n.includes("GSAT")) {
    return "comms";
  }
  if (group === "stations") return "station";
  if (group === "gps-ops" || group === "galileo" || group === "iridium-next") return "comms";
  if (group === "science") return "earth";
  return "comms";
}

function groundTrackHeading(rec: SatRec, when: Date, lat: number, lng: number): number | null {
  const dtSec = 8;
  const t2 = new Date(when.getTime() + dtSec * 1000);
  const pv2 = propagate(rec, t2);
  if (!pv2?.position) return null;
  const gd2 = eciToGeodetic(pv2.position, gstime(t2));
  const lat2 = degreesLat(gd2.latitude);
  const lng2 = degreesLong(gd2.longitude);
  const lat1r = (lat * Math.PI) / 180;
  const lat2r = (lat2 * Math.PI) / 180;
  const dLng = ((lng2 - lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2r);
  const x =
    Math.cos(lat1r) * Math.sin(lat2r) -
    Math.sin(lat1r) * Math.cos(lat2r) * Math.cos(dLng);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export function propagateEntry(
  entry: SatelliteCatalogEntry,
  when: Date = new Date()
): SatellitePosition | null {
  const rec = satRecFor(entry);
  if (!rec) return null;
  const pv = propagate(rec, when);
  if (!pv?.position) return null;
  const gmst = gstime(when);
  const gd = eciToGeodetic(pv.position, gmst);
  const lat = degreesLat(gd.latitude);
  const lng = degreesLong(gd.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  let velocityKmS: number | null = null;
  if (pv.velocity) {
    const { x, y, z } = pv.velocity;
    velocityKmS = Math.sqrt(x * x + y * y + z * z);
  }

  return {
    id: String(entry.noradId),
    name: entry.name,
    noradId: entry.noradId,
    lat,
    lng,
    altKm: gd.height,
    velocityKmS,
    headingDeg: groundTrackHeading(rec, when, lat, lng),
    group: entry.group,
    kind: inferSatelliteKind(entry.name, entry.group),
  };
}

/** One full ground-track cycle at true SGP4 altitude (Earth radii) for hologram paths. */
export function orbitArcFromEntry(
  entry: SatelliteCatalogEntry,
  when: Date = new Date(),
  minutes = 94,
  stepSec = 75,
  selectedNoradId: number | null = null
): SatelliteOrbitGlobePath | null {
  const rec = satRecFor(entry);
  if (!rec) return null;
  const start = when.getTime();
  const points: { lat: number; lng: number; alt: number }[] = [];
  for (let t = 0; t <= minutes * 60; t += stepSec) {
    const at = new Date(start + t * 1000);
    const pv = propagate(rec, at);
    if (!pv?.position) continue;
    const gd = eciToGeodetic(pv.position, gstime(at));
    points.push({
      lat: degreesLat(gd.latitude),
      lng: degreesLong(gd.longitude),
      alt: satelliteGlobeAltitudeExact(gd.height),
    });
  }
  if (points.length < 3) return null;
  return {
    noradId: entry.noradId,
    name: entry.name,
    isSelected: selectedNoradId === entry.noradId,
    points,
  };
}

export function buildOrbitPaths(
  catalog: SatelliteCatalogEntry[],
  when: Date = new Date(),
  selectedNoradId: number | null = null
): SatelliteOrbitGlobePath[] {
  const out: SatelliteOrbitGlobePath[] = [];
  for (const entry of catalog) {
    const arc = orbitArcFromEntry(entry, when, 94, 75, selectedNoradId);
    if (arc) out.push(arc);
  }
  return out;
}

export function propagateCatalog(
  catalog: SatelliteCatalogEntry[],
  when: Date = new Date()
): SatellitePosition[] {
  const out: SatellitePosition[] = [];
  for (const entry of catalog) {
    const pos = propagateEntry(entry, when);
    if (pos) out.push(pos);
  }
  return out;
}

/** Cap satellites rendered on the globe — full catalog still available for search. */
export const GLOBE_SAT_DISPLAY_LIMIT = 48;

/** Full CelesTrak/NORAD catalog — exact SGP4 positions for 3D hologram overlay. */
export function propagateCatalogExact(
  catalog: SatelliteCatalogEntry[],
  when: Date = new Date()
): SatellitePosition[] {
  return propagateCatalog(catalog, when);
}

export function propagateCatalogForGlobe(
  catalog: SatelliteCatalogEntry[],
  when: Date = new Date()
): SatellitePosition[] {
  if (catalog.length <= GLOBE_SAT_DISPLAY_LIMIT) {
    return propagateCatalog(catalog, when);
  }
  const priority = catalog.filter(
    (e) =>
      e.group === "stations" ||
      e.name.toUpperCase().includes("ISS") ||
      e.name.toUpperCase().includes("HUBBLE")
  );
  const seen = new Set(priority.map((e) => e.noradId));
  const rest = catalog.filter((e) => !seen.has(e.noradId));
  const slice = [...priority, ...rest].slice(0, GLOBE_SAT_DISPLAY_LIMIT);
  return propagateCatalog(slice, when);
}

export function clearSatRecCache() {
  recCache.clear();
}
