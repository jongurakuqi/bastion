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

export type { SatelliteCatalogEntry };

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
  return "comms";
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
    group: entry.group,
    kind: inferSatelliteKind(entry.name, entry.group),
  };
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

export function clearSatRecCache() {
  recCache.clear();
}
