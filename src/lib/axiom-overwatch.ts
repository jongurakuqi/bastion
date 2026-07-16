/**
 * Axiom Overwatch — public REST AIS snapshot (no API key for viewport queries).
 * Used when AISStream's free websocket has weak regional coverage (e.g. Hormuz).
 * Docs: https://docs.axiomancer.io/overwatch/api/vessels
 */

import {
  bboxForRadiusKm,
  distanceKm,
  summarizeVessels,
  type VesselFleetSnapshot,
  type VesselKind,
  type VesselPosition,
  type ZoneVesselSnapshot,
} from "@/lib/marinetraffic";
import {
  inferShipCategory,
  type ShipCategory,
} from "@/lib/ship-categories";
import { cleanAisText, flagFromMmsi } from "@/lib/ship-flag";

const AXIOM_BASE = "https://axiomoverwatch.io/api/v1/positions/latest";
const USER_AGENT = "StellarMaritimeConsole/1.0";
/** Prefer positions seen within this window for "live" feel. */
const FRESH_MS = 72 * 60 * 60 * 1000;
/** Hard cap per zone for map performance. */
const MAX_PER_ZONE = 280;
/** Global overview cap — dense Axiom packing without crushing the client. */
const MAX_GLOBAL_OVERVIEW = 12_000;
/** Global snapshot memory TTL. */
const GLOBAL_TTL_MS = 4 * 60 * 1000;

type AxiomFeature = {
  geometry?: { type?: string; coordinates?: [number, number] };
  properties?: {
    imo?: string | null;
    name?: string | null;
    vessel_type?: string | null;
    flag?: string | null;
    speed?: number | null;
    course?: number | null;
    draft?: number | null;
    destination?: string | null;
    nav_status?: string | null;
    timestamp?: string | null;
    last_seen?: string | null;
    mmsi?: string | number | null;
  };
};

type AxiomCollection = {
  type?: string;
  features?: AxiomFeature[];
  error?: string;
};

type GlobalCache = {
  axiomGlobalAt?: number;
  axiomGlobalFeatures?: AxiomFeature[];
  axiomGlobalPromise?: Promise<AxiomFeature[]>;
};

const g = globalThis as unknown as GlobalCache;

function kindFromType(raw: string | null | undefined): VesselKind {
  const t = (raw ?? "").toLowerCase();
  if (t.includes("lng") || t.includes("lpg") || t.includes("gas")) return "lng";
  if (t.includes("container")) return "container";
  if (t.includes("tanker") || t.includes("crude") || t.includes("product") || t.includes("chemical")) {
    return "tanker";
  }
  if (t.includes("cargo") || t.includes("bulk") || t.includes("general")) return "cargo";
  return "other";
}

function categoryFromType(raw: string | null | undefined): ShipCategory {
  const t = (raw ?? "").toLowerCase();
  const kind = kindFromType(t);
  return inferShipCategory(t || "Vessel", null, kind);
}

function parseSeenMs(props: AxiomFeature["properties"]): number {
  const raw = props?.last_seen || props?.timestamp;
  if (!raw) return 0;
  const t = Date.parse(raw);
  return Number.isFinite(t) ? t : 0;
}

function featureToVessel(
  f: AxiomFeature,
  zoneId: string,
  centerLat: number,
  centerLng: number
): VesselPosition | null {
  const coords = f.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const dist = distanceKm(centerLat, centerLng, lat, lng);
  const props = f.properties ?? {};
  const typeRaw = props.vessel_type ?? "Vessel";
  const kind = kindFromType(typeRaw);
  const category = categoryFromType(typeRaw);
  const speedKn =
    props.speed != null && Number.isFinite(Number(props.speed)) ? Number(props.speed) : null;
  const course =
    props.course != null && Number.isFinite(Number(props.course)) ? Number(props.course) : null;
  const imo = props.imo ? String(props.imo) : null;
  const mmsi = props.mmsi != null ? String(props.mmsi) : imo ?? `${lat.toFixed(4)}_${lng.toFixed(4)}`;
  const name = cleanAisText(props.name ?? null) || (imo ? `IMO ${imo}` : `Vessel ${mmsi}`);
  const nav = (props.nav_status ?? "").toLowerCase();
  const anchored =
    nav.includes("moored") ||
    nav.includes("anchor") ||
    (speedKn != null && speedKn < 0.5);

  return {
    id: mmsi,
    mmsi,
    name,
    lat,
    lng,
    speedKn,
    heading: course,
    course,
    typeName: typeRaw.replace(/_/g, " "),
    kind,
    category,
    flag: cleanAisText(props.flag ?? null) ?? flagFromMmsi(mmsi),
    destination: cleanAisText(props.destination ?? null),
    callSign: null,
    aisTypeCode: null,
    zoneId,
    distanceKm: Math.round(dist * 10) / 10,
    anchored,
  };
}

async function fetchAxiomViewport(
  south: number,
  west: number,
  north: number,
  east: number
): Promise<AxiomFeature[]> {
  const q = new URLSearchParams({
    south: String(south),
    west: String(west),
    north: String(north),
    east: String(east),
  });
  const res = await fetch(`${AXIOM_BASE}?${q}`, {
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
    // Edge-friendly; Axiom already CDN-caches ~5 min
    next: { revalidate: 180 },
  });
  if (!res.ok) {
    throw new Error(`Axiom Overwatch HTTP ${res.status}`);
  }
  const data = (await res.json()) as AxiomCollection;
  if (data.error) throw new Error(data.error);
  return data.features ?? [];
}

/** One global snapshot — shared across all zone queries (rate-limit friendly). */
export async function getAxiomGlobalFeatures(): Promise<AxiomFeature[]> {
  const now = Date.now();
  if (g.axiomGlobalFeatures && g.axiomGlobalAt && now - g.axiomGlobalAt < GLOBAL_TTL_MS) {
    return g.axiomGlobalFeatures;
  }
  if (g.axiomGlobalPromise) return g.axiomGlobalPromise;

  g.axiomGlobalPromise = (async () => {
    try {
      const features = await fetchAxiomViewport(-60, -180, 72, 180);
      g.axiomGlobalFeatures = features;
      g.axiomGlobalAt = Date.now();
      return features;
    } finally {
      g.axiomGlobalPromise = undefined;
    }
  })();

  return g.axiomGlobalPromise;
}

function vesselsNearPoint(
  features: AxiomFeature[],
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm: number
): VesselPosition[] {
  const cutoff = Date.now() - FRESH_MS;
  const scored: { v: VesselPosition; seen: number }[] = [];

  for (const f of features) {
    const coords = f.geometry?.coordinates;
    if (!coords) continue;
    const [flng, flat] = coords;
    if (!Number.isFinite(flat) || !Number.isFinite(flng)) continue;
    if (distanceKm(lat, lng, flat, flng) > radiusKm) continue;
    const seen = parseSeenMs(f.properties);
    // Keep somewhat fresh fixes; still allow sparse corridors with older last_seen
    if (seen > 0 && seen < cutoff - 5 * 24 * 60 * 60 * 1000) continue;
    const v = featureToVessel(f, zoneId, lat, lng);
    if (v) scored.push({ v, seen });
  }

  scored.sort((a, b) => b.seen - a.seen || a.v.distanceKm - b.v.distanceKm);
  const out: VesselPosition[] = [];
  const seenIds = new Set<string>();
  for (const row of scored) {
    if (seenIds.has(row.v.id)) continue;
    seenIds.add(row.v.id);
    out.push(row.v);
    if (out.length >= MAX_PER_ZONE) break;
  }
  return out;
}

export async function getFleetNearZonesAxiom(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm: number
): Promise<VesselFleetSnapshot> {
  try {
    const features = await getAxiomGlobalFeatures();
    const byZone: Record<string, ZoneVesselSnapshot> = {};
    const all: VesselPosition[] = [];
    const seen = new Set<string>();

    for (const d of defs) {
      const vessels = vesselsNearPoint(features, d.id, d.lat, d.lng, radiusKm);
      byZone[d.id] = summarizeVessels(d.id, vessels, undefined, "Axiom");
      for (const v of vessels) {
        const key = v.mmsi || v.id;
        if (seen.has(key)) continue;
        seen.add(key);
        all.push(v);
      }
    }

    return {
      byZone,
      all,
      available: all.length > 0,
      provider: all.length > 0 ? "Axiom" : null,
      reason:
        all.length > 0
          ? undefined
          : `No vessels within ${radiusKm} km in current maritime snapshot`,
      generatedAt: new Date().toISOString(),
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return {
      byZone: {},
      all: [],
      available: false,
      provider: null,
      reason: `Maritime snapshot: ${msg}`,
      generatedAt: new Date().toISOString(),
    };
  }
}

/** Targeted viewport for a single corridor — denser than the global sample. */
export async function getVesselsNearZoneAxiom(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm: number
): Promise<ZoneVesselSnapshot> {
  try {
    const box = bboxForRadiusKm(lat, lng, Math.max(radiusKm, 220));
    // Slight pad so corridor edges are covered
    const features = await fetchAxiomViewport(
      box.minLat - 0.15,
      box.minLng - 0.15,
      box.maxLat + 0.15,
      box.maxLng + 0.15
    );
    const vessels = vesselsNearPoint(features, zoneId, lat, lng, radiusKm);
    if (vessels.length > 0) {
      return summarizeVessels(zoneId, vessels, undefined, "Axiom");
    }
    // Fall back to global snapshot filter
    const fleet = await getFleetNearZonesAxiom([{ id: zoneId, lat, lng }], radiusKm);
    return (
      fleet.byZone[zoneId] ??
      summarizeVessels(zoneId, [], fleet.reason, "Axiom")
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    try {
      const fleet = await getFleetNearZonesAxiom([{ id: zoneId, lat, lng }], radiusKm);
      if (fleet.byZone[zoneId]?.count) return fleet.byZone[zoneId];
    } catch {
      /* ignore */
    }
    return summarizeVessels(zoneId, [], msg, "unavailable");
  }
}

export function axiomConfigured(): boolean {
  // Public viewport endpoint — always available unless explicitly disabled
  return process.env.AXIOM_AIS === "0" ? false : true;
}

/** Spatially thin Axiom features so the overview stays dense but fast. */
function thinAxiomFeatures(features: AxiomFeature[], cap: number): AxiomFeature[] {
  if (features.length <= cap) return features;
  const cellDeg = 0.85;
  const picked = new Map<string, AxiomFeature>();
  for (const f of features) {
    const coords = f.geometry?.coordinates;
    if (!coords) continue;
    const [lng, lat] = coords;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const key = `${Math.floor((lng + 180) / cellDeg)},${Math.floor((lat + 85) / cellDeg)}`;
    if (!picked.has(key)) picked.set(key, f);
  }
  let list = [...picked.values()];
  if (list.length > cap) {
    const step = list.length / cap;
    list = Array.from({ length: cap }, (_, i) => list[Math.floor(i * step)]);
  } else if (list.length < cap) {
    const seen = new Set(list);
    for (const f of features) {
      if (list.length >= cap) break;
      if (seen.has(f)) continue;
      seen.add(f);
      list.push(f);
    }
  }
  return list;
}

/**
 * Worldwide Axiom snapshot for the zoomed-out console map.
 * Uses the in-memory global cache so the second request is near-instant.
 */
export async function getGlobalVesselsAxiom(
  cap = MAX_GLOBAL_OVERVIEW
): Promise<{ vessels: VesselPosition[]; totalFeatures: number; provider: "Axiom" }> {
  const features = await getAxiomGlobalFeatures();
  const thin = thinAxiomFeatures(features, cap);
  const vessels: VesselPosition[] = [];
  const seen = new Set<string>();

  for (const f of thin) {
    const v = featureToVessel(f, "global", 0, 0);
    if (!v) continue;
    if (seen.has(v.id)) continue;
    seen.add(v.id);
    vessels.push({ ...v, distanceKm: 0, zoneId: "global" });
  }

  return { vessels, totalFeatures: features.length, provider: "Axiom" };
}

/** True when a warm Axiom global snapshot is already in memory. */
export function axiomGlobalCacheReady(): boolean {
  return Boolean(
    g.axiomGlobalFeatures?.length &&
      g.axiomGlobalAt &&
      Date.now() - g.axiomGlobalAt < GLOBAL_TTL_MS
  );
}
