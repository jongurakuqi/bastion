// VesselFinder AIS API — LiveData (custom area subscription).

import {
  distanceKm,
  type ZoneVesselSnapshot,
  type VesselFleetSnapshot,
  type VesselKind,
  type VesselPosition,
} from "@/lib/marinetraffic";
import { inferShipCategory } from "@/lib/ship-categories";
import { cleanAisText, flagFromMmsi } from "@/lib/ship-flag";

const VF_BASE = "https://api.vesselfinder.com/livedata";
const CACHE = { next: { revalidate: 300 } } as const;
const LIVE_TTL_MS = 15_000;

type LiveCacheEntry = { at: number; rows: VfRow[] };
const liveDataCache = new Map<string, LiveCacheEntry>();

type VfAis = {
  MMSI?: number | string;
  LATITUDE?: number | string;
  LONGITUDE?: number | string;
  COURSE?: number | string;
  SPEED?: number | string;
  HEADING?: number | string;
  NAVSTAT?: number | string;
  NAME?: string;
  TYPE?: number | string;
  DESTINATION?: string;
  CALLSIGN?: string;
};

type VfRow = {
  AIS?: VfAis;
  MASTERDATA?: { TYPE?: string; FLAG?: string };
};

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

function parseHeading(raw: unknown): number | null {
  const n = num(raw);
  if (n === null || n === 511) return null;
  return n;
}

function kindFromVf(ais: VfAis, masterType?: string): VesselKind {
  const typeCode = num(ais.TYPE);
  const name = str(ais.NAME).toLowerCase();
  const master = (masterType ?? "").toLowerCase();
  const t = `${master} ${name}`;

  if (typeCode === 80 || typeCode === 89 || t.includes("tanker") || t.includes("crude")) return "tanker";
  if (t.includes("lng") || t.includes("gas carrier")) return "lng";
  if (t.includes("container")) return "container";
  if (typeCode === 70 || t.includes("cargo") || t.includes("bulk")) return "cargo";
  return "other";
}

function isAnchored(speedKn: number | null, navstat: string): boolean {
  if (navstat === "1" || navstat === "5") return true;
  return speedKn !== null && speedKn < 0.5;
}

function userKeyForZone(id: string): string | null {
  const envKey = `VESSELFINDER_KEY_${id.toUpperCase().replace(/-/g, "_")}`;
  const specific = process.env[envKey]?.trim();
  if (specific) return specific;
  return process.env.VESSELFINDER_USERKEY?.trim() ?? null;
}

export function vesselfinderConfigured(): boolean {
  if (process.env.VESSELFINDER_USERKEY?.trim()) return true;
  return Object.keys(process.env).some((k) => k.startsWith("VESSELFINDER_KEY_") && process.env[k]?.trim());
}

export function vesselfinderKeyFor(id: string): boolean {
  return Boolean(userKeyForZone(id));
}

async function fetchLiveData(userkey: string): Promise<VfRow[]> {
  const hit = liveDataCache.get(userkey);
  if (hit && Date.now() - hit.at < LIVE_TTL_MS) return hit.rows;

  const interval = process.env.VESSELFINDER_INTERVAL ?? "60";
  const url = `${VF_BASE}?userkey=${encodeURIComponent(userkey)}&format=json&interval=${interval}`;

  const res = await fetch(url, {
    ...CACHE,
    signal: AbortSignal.timeout(25000),
    headers: { Accept: "application/json" },
  });

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`VesselFinder ${res.status}: ${text.slice(0, 120)}`);
  }

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error("VesselFinder: invalid JSON response");
  }

  if (!Array.isArray(json)) {
    if (json && typeof json === "object" && "error" in json) {
      throw new Error(`VesselFinder: ${String((json as { error: unknown }).error)}`);
    }
    liveDataCache.set(userkey, { at: Date.now(), rows: [] });
    return [];
  }

  const rows = json as VfRow[];
  liveDataCache.set(userkey, { at: Date.now(), rows });
  return rows;
}

function zoneSnapFromRows(
  rows: VfRow[],
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm: number
): ZoneVesselSnapshot {
  const vessels: VesselPosition[] = [];
  for (const row of rows) {
    const v = normalizeVfRow(row, lat, lng, zoneId, radiusKm);
    if (v) vessels.push(v);
  }
  return summarize(zoneId, vessels);
}

function normalizeVfRow(
  row: VfRow,
  centerLat: number,
  centerLng: number,
  zoneId: string,
  maxRadiusKm: number
): VesselPosition | null {
  const ais = row.AIS;
  if (!ais) return null;

  const lat = num(ais.LATITUDE);
  const lng = num(ais.LONGITUDE);
  if (lat === null || lng === null) return null;

  const dist = distanceKm(centerLat, centerLng, lat, lng);
  if (dist > maxRadiusKm) return null;

  const mmsi = str(ais.MMSI);
  const speedKn = num(ais.SPEED);
  const navstat = str(ais.NAVSTAT);
  const masterType = str(row.MASTERDATA?.TYPE);
  const kind = kindFromVf(ais, masterType);
  const typeName = masterType || `AIS type ${str(ais.TYPE) || "?"}`;
  const aisTypeCode = num(ais.TYPE);
  const callSign = cleanAisText(str(ais.CALLSIGN));
  const destination = cleanAisText(str(ais.DESTINATION));

  return {
    id: mmsi || `${lat.toFixed(4)}-${lng.toFixed(4)}`,
    mmsi: mmsi || str(ais.NAME) || "?",
    name: str(ais.NAME) || `MMSI ${mmsi || "?"}`,
    lat,
    lng,
    speedKn,
    heading: parseHeading(ais.HEADING),
    course: num(ais.COURSE),
    typeName,
    kind,
    category: inferShipCategory(typeName, aisTypeCode, kind),
    flag: cleanAisText(str(row.MASTERDATA?.FLAG)) ?? flagFromMmsi(mmsi),
    destination,
    callSign,
    aisTypeCode,
    zoneId,
    distanceKm: Math.round(dist * 10) / 10,
    anchored: isAnchored(speedKn, navstat),
  };
}

function summarize(
  zoneId: string,
  vessels: VesselPosition[],
  error?: string
): ZoneVesselSnapshot {
  const anchored = vessels.filter((v) => v.anchored);
  const tankers = vessels.filter((v) => v.kind === "tanker" || v.kind === "lng");
  const speeds = vessels.map((v) => v.speedKn).filter((s): s is number => s !== null);
  const avgSpeedKn =
    speeds.length > 0
      ? Math.round((speeds.reduce((a, b) => a + b, 0) / speeds.length) * 10) / 10
      : null;

  return {
    zoneId,
    vessels,
    count: vessels.length,
    anchoredCount: anchored.length,
    avgSpeedKn,
    tankerCount: tankers.length,
    available: !error,
    source: error ? "unavailable" : "VesselFinder",
    generatedAt: new Date().toISOString(),
    error,
  };
}

export async function getVesselsNearZoneVf(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm = 50
): Promise<ZoneVesselSnapshot> {
  const userkey = userKeyForZone(zoneId);
  if (!userkey) {
    return summarize(zoneId, [], "Live tracking key not configured for this zone");
  }

  try {
    const rows = await fetchLiveData(userkey);
    const vessels: VesselPosition[] = [];

    for (const row of rows) {
      const v = normalizeVfRow(row, lat, lng, zoneId, radiusKm);
      if (v) vessels.push(v);
    }

    return summarize(zoneId, vessels);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return summarize(zoneId, [], msg);
  }
}

export const getVesselsNearChokepointVf = getVesselsNearZoneVf;

export async function getFleetNearZonesVf(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm = 50
): Promise<VesselFleetSnapshot> {
  if (!vesselfinderConfigured()) {
    return {
      byZone: {},
      all: [],
      available: false,
      reason: "Set VESSELFINDER_USERKEY in .env.local (one LiveData key)",
      provider: null,
      generatedAt: new Date().toISOString(),
    };
  }

  const globalKey = process.env.VESSELFINDER_USERKEY?.trim();
  let snapshots: ZoneVesselSnapshot[];

  if (globalKey) {
    try {
      const rows = await fetchLiveData(globalKey);
      snapshots = defs.map((d) => zoneSnapFromRows(rows, d.id, d.lat, d.lng, radiusKm));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      snapshots = defs.map((d) => summarize(d.id, [], msg));
    }
  } else {
    snapshots = await Promise.all(
      defs.map((d) => getVesselsNearZoneVf(d.id, d.lat, d.lng, radiusKm))
    );
  }

  const byZone: Record<string, ZoneVesselSnapshot> = {};
  const seen = new Set<string>();
  const all: VesselPosition[] = [];

  for (const s of snapshots) {
    byZone[s.zoneId] = s;
    for (const v of s.vessels) {
      const key = v.mmsi || v.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(v);
    }
  }

  const configured = snapshots.filter((s) => !s.error?.includes("not configured"));
  const hasData = snapshots.some((s) => s.available);

  return {
    byZone,
    all,
    available: hasData && configured.length > 0,
    reason: hasData ? undefined : snapshots.find((s) => s.error)?.error,
    provider: hasData ? "VesselFinder" : null,
    generatedAt: new Date().toISOString(),
  };
}

export const getFleetNearChokepointsVf = getFleetNearZonesVf;
