// VesselFinder AIS API — LiveData (custom area subscription).
// Docs: https://api.vesselfinder.com/docs/livedata.html
// Each LiveData subscription defines one rectangular area; use VESSELFINDER_USERKEY
// or per-chokepoint VESSELFINDER_KEY_<ID> (e.g. VESSELFINDER_KEY_HORMUZ).

import type { ChokepointId } from "@/lib/chokepoints";
import {
  bboxForRadiusKm,
  distanceKm,
  type ChokepointVesselSnapshot,
  type VesselFleetSnapshot,
  type VesselKind,
  type VesselPosition,
} from "@/lib/marinetraffic";

const VF_BASE = "https://api.vesselfinder.com/livedata";
const CACHE = { next: { revalidate: 300 } } as const;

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

function userKeyForChokepoint(id: ChokepointId): string | null {
  const envKey = `VESSELFINDER_KEY_${id.toUpperCase().replace(/-/g, "_")}`;
  const specific = process.env[envKey]?.trim();
  if (specific) return specific;
  return process.env.VESSELFINDER_USERKEY?.trim() ?? null;
}

export function vesselfinderConfigured(): boolean {
  if (process.env.VESSELFINDER_USERKEY?.trim()) return true;
  const ids: ChokepointId[] = ["hormuz", "malacca", "suez", "panama", "bab"];
  return ids.some((id) => Boolean(userKeyForChokepoint(id)));
}

export function vesselfinderKeyFor(id: ChokepointId): boolean {
  return Boolean(userKeyForChokepoint(id));
}

async function fetchLiveData(userkey: string): Promise<VfRow[]> {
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
    return [];
  }

  return json as VfRow[];
}

function normalizeVfRow(
  row: VfRow,
  centerLat: number,
  centerLng: number,
  chokepointId: ChokepointId,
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

  return {
    id: mmsi || `${lat.toFixed(4)}-${lng.toFixed(4)}`,
    mmsi: mmsi || str(ais.NAME) || "?",
    name: str(ais.NAME) || `MMSI ${mmsi || "?"}`,
    lat,
    lng,
    speedKn,
    heading: parseHeading(ais.HEADING),
    course: num(ais.COURSE),
    typeName: masterType || `AIS type ${str(ais.TYPE) || "?"}`,
    kind: kindFromVf(ais, masterType),
    flag: str(row.MASTERDATA?.FLAG) || null,
    destination: str(ais.DESTINATION) || null,
    chokepointId,
    distanceKm: Math.round(dist * 10) / 10,
    anchored: isAnchored(speedKn, navstat),
  };
}

function summarize(
  chokepointId: ChokepointId,
  vessels: VesselPosition[],
  error?: string
): ChokepointVesselSnapshot {
  const anchored = vessels.filter((v) => v.anchored);
  const tankers = vessels.filter((v) => v.kind === "tanker" || v.kind === "lng");
  const speeds = vessels.map((v) => v.speedKn).filter((s): s is number => s !== null);
  const avgSpeedKn =
    speeds.length > 0
      ? Math.round((speeds.reduce((a, b) => a + b, 0) / speeds.length) * 10) / 10
      : null;

  return {
    chokepointId,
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

export async function getVesselsNearChokepointVf(
  chokepointId: ChokepointId,
  lat: number,
  lng: number,
  radiusKm = 50
): Promise<ChokepointVesselSnapshot> {
  const userkey = userKeyForChokepoint(chokepointId);
  if (!userkey) {
    return summarize(chokepointId, [], "VESSELFINDER_USERKEY not configured for this chokepoint");
  }

  try {
    const rows = await fetchLiveData(userkey);
    const box = bboxForRadiusKm(lat, lng, radiusKm);
    const vessels: VesselPosition[] = [];

    for (const row of rows) {
      const v = normalizeVfRow(row, lat, lng, chokepointId, radiusKm);
      if (v) vessels.push(v);
    }

    // If area subscription is larger than 50 km, rows outside radius are already filtered.
    void box;

    return summarize(chokepointId, vessels);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return summarize(chokepointId, [], msg);
  }
}

export async function getFleetNearChokepointsVf(
  defs: { id: ChokepointId; lat: number; lng: number }[],
  radiusKm = 50
): Promise<VesselFleetSnapshot> {
  if (!vesselfinderConfigured()) {
    return {
      byChokepoint: {} as Record<ChokepointId, ChokepointVesselSnapshot>,
      all: [],
      available: false,
      reason: "VESSELFINDER_USERKEY not configured",
      provider: null,
      generatedAt: new Date().toISOString(),
    };
  }

  const snapshots = await Promise.all(
    defs.map((d) => getVesselsNearChokepointVf(d.id, d.lat, d.lng, radiusKm))
  );

  const byChokepoint = {} as Record<ChokepointId, ChokepointVesselSnapshot>;
  const seen = new Set<string>();
  const all: VesselPosition[] = [];

  for (const s of snapshots) {
    byChokepoint[s.chokepointId] = s;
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
    byChokepoint,
    all,
    available: hasData && configured.length > 0,
    reason: hasData ? undefined : snapshots.find((s) => s.error)?.error,
    provider: hasData ? "VesselFinder" : null,
    generatedAt: new Date().toISOString(),
  };
}
