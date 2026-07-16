// CelesTrak GP (TLE) data → live satellite positions + orbit arcs.
// Docs: https://celestrak.org/NORAD/documentation/gp-data-formats.php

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

export type SatelliteKind = "iss" | "weather" | "earth" | "comms" | "station";

export type SatellitePosition = {
  id: string;
  name: string;
  noradId: number;
  lat: number;
  lng: number;
  altKm: number;
  velocityKmS: number | null;
  /** Ground-track heading (degrees) for mesh orientation along orbit. */
  headingDeg?: number | null;
  group?: CelesTrakGroup;
  kind?: SatelliteKind;
};

export type SatelliteCatalogEntry = {
  noradId: number;
  name: string;
  group: CelesTrakGroup;
  omm: Record<string, string | number>;
};

export type OrbitPath = {
  id: string;
  name: string;
  noradId: number;
  points: { lat: number; lng: number; alt: number }[];
};

export type SatelliteSnapshot = {
  satellites: SatellitePosition[];
  orbits: OrbitPath[];
  catalog: SatelliteCatalogEntry[];
  group: string;
  count: number;
  source: "CelesTrak";
  generatedAt: string;
};

type OmmRecord = Record<string, string | number>;

const CELESTRAK_GROUPS = [
  "stations",
  "weather",
  "resource",
  "gps-ops",
  "galileo",
  "iridium-next",
  "science",
] as const;
export type CelesTrakGroup = (typeof CELESTRAK_GROUPS)[number];

export const CELESTRAK_GROUP_LABELS: Record<CelesTrakGroup, string> = {
  stations: "Space Stations",
  weather: "Weather & EO",
  resource: "Earth Resources",
  "gps-ops": "GPS · GNSS",
  galileo: "Galileo",
  "iridium-next": "Iridium NEXT",
  science: "Science",
};

async function fetchGroup(group: CelesTrakGroup): Promise<OmmRecord[]> {
  const url = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=JSON`;
  const res = await fetch(url, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`CelesTrak ${group} ${res.status}`);
  return (await res.json()) as OmmRecord[];
}

function satRecOf(omm: OmmRecord): SatRec | null {
  try {
    return json2satrec(omm as unknown as OMMJsonObjectV3);
  } catch {
    return null;
  }
}

function positionAt(rec: SatRec, name: string, when: Date): SatellitePosition | null {
  const pv = propagate(rec, when);
  if (!pv?.position) return null;
  const gmst = gstime(when);
  const gd = eciToGeodetic(pv.position, gmst);
  const lat = degreesLat(gd.latitude);
  const lng = degreesLong(gd.longitude);
  const altKm = gd.height;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  let velocityKmS: number | null = null;
  if (pv.velocity) {
    const { x, y, z } = pv.velocity;
    velocityKmS = Math.sqrt(x * x + y * y + z * z);
  }

  return {
    id: String(rec.satnum),
    name,
    noradId: Number(rec.satnum),
    lat,
    lng,
    altKm,
    velocityKmS,
  };
}

function orbitArc(
  rec: SatRec,
  name: string,
  noradId: number,
  minutes = 94,
  stepSec = 45
): OrbitPath | null {
  const start = Date.now();
  const points: { lat: number; lng: number; alt: number }[] = [];
  for (let t = 0; t <= minutes * 60; t += stepSec) {
    const when = new Date(start + t * 1000);
    const pv = propagate(rec, when);
    if (!pv?.position) continue;
    const gmst = gstime(when);
    const gd = eciToGeodetic(pv.position, gmst);
    points.push({
      lat: degreesLat(gd.latitude),
      lng: degreesLong(gd.longitude),
      alt: Math.max(0.015, gd.height / 6371),
    });
  }
  if (points.length < 3) return null;
  return { id: String(noradId), name, noradId, points };
}

async function loadGroupRecords(
  group: CelesTrakGroup
): Promise<{ rec: SatRec; name: string; norad: number; omm: OmmRecord }[]> {
  const rows = await fetchGroup(group);
  const seen = new Set<number>();
  const out: { rec: SatRec; name: string; norad: number; omm: OmmRecord }[] = [];

  for (const omm of rows) {
    const norad = Number(omm.NORAD_CAT_ID);
    if (!norad || seen.has(norad)) continue;
    const rec = satRecOf(omm);
    if (!rec) continue;
    seen.add(norad);
    const name = String(omm.OBJECT_NAME || `NORAD ${norad}`);
    out.push({ rec, name, norad, omm });
  }

  out.sort((a, b) => {
    const aIss = a.name.includes("ISS") ? 0 : 1;
    const bIss = b.name.includes("ISS") ? 0 : 1;
    return aIss - bIss || a.name.localeCompare(b.name);
  });

  return out;
}

export async function getAllSatellites(): Promise<SatelliteSnapshot> {
  const settled = await Promise.allSettled(CELESTRAK_GROUPS.map(loadGroupRecords));
  const seen = new Set<number>();
  const records: { rec: SatRec; name: string; norad: number; omm: OmmRecord; group: CelesTrakGroup }[] = [];

  for (let i = 0; i < CELESTRAK_GROUPS.length; i++) {
    const group = CELESTRAK_GROUPS[i];
    const batch = settled[i];
    if (batch.status !== "fulfilled") continue;
    for (const row of batch.value) {
      if (seen.has(row.norad)) continue;
      seen.add(row.norad);
      records.push({ ...row, group });
    }
  }

  records.sort((a, b) => {
    const aIss = a.name.includes("ISS") ? 0 : 1;
    const bIss = b.name.includes("ISS") ? 0 : 1;
    return aIss - bIss || a.name.localeCompare(b.name);
  });

  const now = new Date();
  const satellites: SatellitePosition[] = [];
  for (const { rec, name, norad, group } of records) {
    const pos = positionAt(rec, name, now);
    if (pos) {
      pos.group = group;
      satellites.push(pos);
    }
  }

  const catalog: SatelliteCatalogEntry[] = records.map(({ name, norad, omm, group }) => ({
    noradId: norad,
    name,
    group,
    omm,
  }));

  return {
    satellites,
    orbits: [],
    catalog,
    group: "all",
    count: satellites.length,
    source: "CelesTrak",
    generatedAt: new Date().toISOString(),
  };
}

export async function findSatelliteByNorad(
  noradId: number
): Promise<{ satellite: SatellitePosition; group: CelesTrakGroup } | null> {
  for (const group of CELESTRAK_GROUPS) {
    const records = await loadGroupRecords(group);
    const match = records.find((r) => r.norad === noradId);
    if (!match) continue;
    const satellite = positionAt(match.rec, match.name, new Date());
    if (!satellite) continue;
    satellite.group = group;
    return { satellite, group };
  }
  return null;
}

export async function getSatellites(
  group: CelesTrakGroup = "stations",
  maxOrbits = 0
): Promise<SatelliteSnapshot> {
  const records = await loadGroupRecords(group);
  const now = new Date();
  const satellites: SatellitePosition[] = [];

  for (const { rec, name, norad } of records) {
    const pos = positionAt(rec, name, now);
    if (pos) {
      pos.group = group;
      satellites.push(pos);
    }
  }

  const orbits: OrbitPath[] = [];
  const orbitLimit = maxOrbits > 0 ? Math.min(maxOrbits, records.length) : 0;
  for (const { rec, name, norad } of records.slice(0, orbitLimit)) {
    const arc = orbitArc(rec, name, norad);
    if (arc) orbits.push(arc);
  }

  const catalog: SatelliteCatalogEntry[] = records.map(({ name, norad, omm }) => ({
    noradId: norad,
    name,
    group,
    omm,
  }));

  return {
    satellites,
    orbits,
    catalog,
    group,
    count: satellites.length,
    source: "CelesTrak",
    generatedAt: new Date().toISOString(),
  };
}

export async function getSatelliteOrbit(
  group: CelesTrakGroup,
  noradId: number
): Promise<{ satellite: SatellitePosition; orbit: OrbitPath } | null> {
  const records = await loadGroupRecords(group);
  const match = records.find((r) => r.norad === noradId);
  if (!match) return null;

  const now = new Date();
  const satellite = positionAt(match.rec, match.name, now);
  const orbit = orbitArc(match.rec, match.name, noradId, 94, 30);
  if (!satellite || !orbit) return null;

  satellite.group = group;
  return { satellite, orbit };
}

export { CELESTRAK_GROUPS };
