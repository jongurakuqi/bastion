// MarineTraffic (Kpler) AIS API — PS06 bounding-box vessel positions.

import {
  aisTypeLabel,
  inferShipCategory,
  type ShipCategory,
} from "@/lib/ship-categories";
import { cleanAisText, flagFromCallSign, flagFromMmsi } from "@/lib/ship-flag";

export type { ShipCategory } from "@/lib/ship-categories";

export type VesselKind = "tanker" | "cargo" | "container" | "lng" | "other";

export type VesselPosition = {
  id: string;
  mmsi: string;
  name: string;
  lat: number;
  lng: number;
  speedKn: number | null;
  heading: number | null;
  course: number | null;
  typeName: string;
  kind: VesselKind;
  /** Fine-grained class for icons & supply-chain display. */
  category: ShipCategory;
  flag: string | null;
  destination: string | null;
  callSign?: string | null;
  aisTypeCode?: number | null;
  zoneId: string;
  distanceKm: number;
  anchored: boolean;
};

export type ZoneVesselSnapshot = {
  zoneId: string;
  vessels: VesselPosition[];
  count: number;
  anchoredCount: number;
  avgSpeedKn: number | null;
  tankerCount: number;
  available: boolean;
  source: "MarineTraffic" | "VesselFinder" | "AISStream" | "Axiom" | "unavailable";
  generatedAt: string;
  error?: string;
};

/** @deprecated use ZoneVesselSnapshot */
export type ChokepointVesselSnapshot = ZoneVesselSnapshot;

export type AisProviderName = "MarineTraffic" | "VesselFinder" | "AISStream" | "Axiom" | null;

export type VesselFleetSnapshot = {
  byZone: Record<string, ZoneVesselSnapshot>;
  all: VesselPosition[];
  available: boolean;
  reason?: string;
  provider?: AisProviderName;
  generatedAt: string;
};

const MT_BASE = "https://services.marinetraffic.com/api";
const CACHE = { next: { revalidate: 300 } } as const; // 5 min

/** Haversine distance in km. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Bounding box ~radiusKm (square, then haversine filter). */
export function bboxForRadiusKm(
  lat: number,
  lng: number,
  radiusKm: number
): { minLat: number; maxLat: number; minLng: number; maxLng: number } {
  const dLat = radiusKm / 111;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((lat * Math.PI) / 180)));
  const dLng = radiusKm / (111 * cosLat);
  return {
    minLat: lat - dLat,
    maxLat: lat + dLat,
    minLng: lng - dLng,
    maxLng: lng + dLng,
  };
}

function inferKind(typeName: string, aisSummary?: string, aisType?: number | null): VesselKind {
  const t = `${typeName} ${aisSummary ?? ""}`.toLowerCase();
  if (aisType != null) {
    if (aisType >= 80 && aisType <= 89) return "tanker";
    if (aisType === 71 || aisType === 72 || aisType === 73 || aisType === 74) return "container";
    if (aisType >= 70 && aisType <= 79) return "cargo";
  }
  if (t.includes("tanker") || t.includes("crude") || t.includes("oil")) return "tanker";
  if (t.includes("lng") || t.includes("lpg") || t.includes("gas carrier")) return "lng";
  if (t.includes("container")) return "container";
  if (t.includes("cargo") || t.includes("bulk") || t.includes("general")) return "cargo";
  return "other";
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v).trim();
}

/** PS06 SPEED field is knots × 10. */
function parseSpeedKn(raw: unknown): number | null {
  const n = num(raw);
  if (n === null) return null;
  return Math.round((n / 10) * 10) / 10;
}

/** HEADING -1 or 511 means no data per MarineTraffic spec. */
function parseHeading(raw: unknown): number | null {
  const n = num(raw);
  if (n === null || n === -1 || n === 511) return null;
  return n;
}

/** AIS navigational status: 1 = at anchor, 5 = moored. */
function isAnchored(speedKn: number | null, status: string): boolean {
  if (status === "1" || status === "5") return true;
  return speedKn !== null && speedKn < 0.5;
}

type RawRow = Record<string, unknown>;

function normalizeRow(
  row: RawRow,
  centerLat: number,
  centerLng: number,
  zoneId: string,
  maxRadiusKm: number
): VesselPosition | null {
  const lat = num(row.LAT ?? row.latitude);
  const lng = num(row.LON ?? row.longitude);
  if (lat === null || lng === null) return null;

  const dist = distanceKm(centerLat, centerLng, lat, lng);
  if (dist > maxRadiusKm) return null;

  const mmsi = str(row.MMSI ?? row.MMSI_ID ?? row.mmsi) || str(row.SHIP_ID ?? row.SHIPID);
  const name = str(row.SHIPNAME ?? row.SHIP_NAME ?? row.shipname) || `MMSI ${mmsi || "?"}`;
  const speedKn = parseSpeedKn(row.SPEED ?? row.speed);
  const status = str(row.STATUS ?? row.status);
  const typeName = str(row.TYPE_NAME ?? row.TYPE ?? row.type_name) || "Vessel";
  const aisTypeCode = num(row.TYPE ?? row.SHIPTYPE ?? row.type);
  const kind = inferKind(typeName, str(row.AIS_TYPE_SUMMARY), aisTypeCode);
  const category = inferShipCategory(typeName, aisTypeCode, kind);
  const callSign = cleanAisText(str(row.CALLSIGN ?? row.CALL_SIGN ?? row.callsign));
  const rawFlag = cleanAisText(str(row.FLAG ?? row.flag));
  const destination = cleanAisText(str(row.DESTINATION ?? row.destination));

  return {
    id: mmsi || `${lat.toFixed(4)}-${lng.toFixed(4)}`,
    mmsi: mmsi || name,
    name,
    lat,
    lng,
    speedKn,
    heading: parseHeading(row.HEADING ?? row.heading),
    course: num(row.COURSE ?? row.course),
    typeName,
    kind,
    category,
    flag: rawFlag ?? flagFromCallSign(callSign) ?? flagFromMmsi(mmsi),
    destination,
    callSign,
    aisTypeCode,
    zoneId,
    distanceKm: Math.round(dist * 10) / 10,
    anchored: isAnchored(speedKn, status),
  };
}

/** jsono: `[["MMSI","LAT",...], ["538...", ...]]` */
function jsonoToRows(json: unknown[]): RawRow[] {
  if (json.length === 0 || !Array.isArray(json[0])) return [];
  const headers = (json[0] as unknown[]).map((h) => String(h).toUpperCase());
  const rows: RawRow[] = [];
  for (let i = 1; i < json.length; i++) {
    const vals = json[i] as unknown[];
    const row: RawRow = {};
    headers.forEach((h, j) => {
      row[h] = vals[j];
    });
    rows.push(row);
  }
  return rows;
}

/** Parse `<row MMSI="..." LAT="..." .../>` from XML responses. */
function xmlToRows(text: string): RawRow[] {
  const rows: RawRow[] = [];
  const rowRe = /<row\s+([^/>]+)\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = rowRe.exec(text)) !== null) {
    const row: RawRow = {};
    const attrRe = /(\w+)="([^"]*)"/g;
    let attr: RegExpExecArray | null;
    while ((attr = attrRe.exec(match[1])) !== null) {
      row[attr[1]] = attr[2];
    }
    rows.push(row);
  }
  return rows;
}

function extractMtError(text: string): string | null {
  const xmlErr = text.match(/<ERROR[^>]*>([^<]+)<\/ERROR>/i);
  if (xmlErr) return xmlErr[1].trim();
  const code = text.match(/ERR_[A-Z0-9_]+/);
  if (code) return code[0];
  return null;
}

function rowsFromPayload(json: unknown, rawText: string): RawRow[] {
  if (typeof json === "string" || rawText.trimStart().startsWith("<")) {
    return xmlToRows(typeof json === "string" ? json : rawText);
  }

  if (Array.isArray(json)) {
    if (json.length > 0 && Array.isArray(json[0])) return jsonoToRows(json);
    return json as RawRow[];
  }

  if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.DATA)) return obj.DATA as RawRow[];
    if (Array.isArray(obj.data)) return obj.data as RawRow[];
    if (Array.isArray(obj.vessels)) return obj.vessels as RawRow[];
    if (obj.POS && typeof obj.POS === "object") {
      const pos = obj.POS as Record<string, unknown>;
      if (Array.isArray(pos.row)) return pos.row as RawRow[];
      if (pos.row && typeof pos.row === "object") return [pos.row as RawRow];
    }
  }

  return [];
}

function parseVesselPayload(
  json: unknown,
  rawText: string,
  centerLat: number,
  centerLng: number,
  zoneId: string,
  maxRadiusKm: number
): VesselPosition[] {
  const rows = rowsFromPayload(json, rawText);
  const out: VesselPosition[] = [];
  for (const row of rows) {
    const v = normalizeRow(row, centerLat, centerLng, zoneId, maxRadiusKm);
    if (v) out.push(v);
  }
  return out;
}

function ps06Params(
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number
): URLSearchParams {
  const v = process.env.MARINETRAFFIC_API_VERSION ?? "8";
  const msgtype = process.env.MARINETRAFFIC_MSGTYPE ?? "extended";
  const timespan = process.env.MARINETRAFFIC_TIMESPAN ?? "30";

  return new URLSearchParams({
    v,
    MINLAT: minLat.toFixed(5),
    MAXLAT: maxLat.toFixed(5),
    MINLON: minLng.toFixed(5),
    MAXLON: maxLng.toFixed(5),
    timespan,
    msgtype,
    protocol: "json",
  });
}

async function fetchPs06BoundingBox(
  apiKey: string,
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number
): Promise<{ json: unknown; text: string }> {
  const params = ps06Params(minLat, maxLat, minLng, maxLng);
  const url = `${MT_BASE}/exportvessels/${encodeURIComponent(apiKey)}?${params}`;

  const res = await fetch(url, {
    ...CACHE,
    signal: AbortSignal.timeout(20000),
    headers: { Accept: "application/json, application/xml, text/xml" },
  });

  const text = await res.text();
  if (!res.ok) {
    const err = extractMtError(text);
    throw new Error(err ? `MarineTraffic ${res.status}: ${err}` : `MarineTraffic ${res.status}`);
  }

  const mtErr = extractMtError(text);
  if (mtErr) throw new Error(`MarineTraffic: ${mtErr}`);

  if (!text.trim()) return { json: [], text };

  try {
    const trimmed = text.replace(/^\(/, "").replace(/\)$/, "");
    return { json: JSON.parse(trimmed), text };
  } catch {
    return { json: text, text };
  }
}

export function summarizeVessels(
  zoneId: string,
  vessels: VesselPosition[],
  error?: string,
  source: ZoneVesselSnapshot["source"] = "MarineTraffic"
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
    source: error ? "unavailable" : source,
    generatedAt: new Date().toISOString(),
    error,
  };
}

export async function getVesselsNearZone(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm = 50
): Promise<ZoneVesselSnapshot> {
  const apiKey = process.env.MARINETRAFFIC_API_KEY?.trim();
  if (!apiKey) {
    return summarizeVessels(zoneId, [], "MARINETRAFFIC_API_KEY not configured");
  }

  try {
    const box = bboxForRadiusKm(lat, lng, radiusKm);
    const { json, text } = await fetchPs06BoundingBox(
      apiKey,
      box.minLat,
      box.maxLat,
      box.minLng,
      box.maxLng
    );
    const vessels = parseVesselPayload(json, text, lat, lng, zoneId, radiusKm);
    return summarizeVessels(zoneId, vessels);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return summarizeVessels(zoneId, [], msg);
  }
}

export const getVesselsNearChokepoint = getVesselsNearZone;

/** PS06 bounding-box query for the visible map area. */
export async function getVesselsInBboxMarineTraffic(
  minLat: number,
  minLng: number,
  maxLat: number,
  maxLng: number
): Promise<VesselPosition[]> {
  const apiKey = process.env.MARINETRAFFIC_API_KEY?.trim();
  if (!apiKey) return [];

  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const maxRadiusKm = Math.max(
    distanceKm(centerLat, centerLng, minLat, minLng),
    distanceKm(centerLat, centerLng, maxLat, maxLng)
  );

  try {
    const { json, text } = await fetchPs06BoundingBox(apiKey, minLat, maxLat, minLng, maxLng);
    return parseVesselPayload(json, text, centerLat, centerLng, "viewport", maxRadiusKm);
  } catch {
    return [];
  }
}

export function marinetrafficConfigured(): boolean {
  return Boolean(process.env.MARINETRAFFIC_API_KEY?.trim());
}

/** Run async jobs with limited concurrency (MarineTraffic rate limits). */
async function mapWithConcurrency<T, R>(
  items: T[],
  fn: (item: T) => Promise<R>,
  concurrency = 6
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  }
  const workers = Math.min(concurrency, items.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

export async function getFleetNearZones(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm = 50
): Promise<VesselFleetSnapshot> {
  if (!marinetrafficConfigured()) {
    return {
      byZone: {},
      all: [],
      available: false,
      reason: "MARINETRAFFIC_API_KEY not configured",
      generatedAt: new Date().toISOString(),
    };
  }

  const snapshots = await mapWithConcurrency(defs, (d) =>
    getVesselsNearZone(d.id, d.lat, d.lng, radiusKm)
  );

  const byZone: Record<string, ZoneVesselSnapshot> = {};
  const seen = new Set<string>();
  const all: VesselPosition[] = [];
  const errors = snapshots.map((s) => s.error).filter(Boolean) as string[];

  for (const s of snapshots) {
    byZone[s.zoneId] = s;
    for (const v of s.vessels) {
      const key = v.mmsi || v.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(v);
    }
  }

  const hasData = snapshots.some((s) => s.count > 0);
  const hasErrors = errors.length > 0;

  return {
    byZone,
    all,
    available: hasData || snapshots.some((s) => s.available),
    reason: hasData
      ? undefined
      : hasErrors
        ? errors[0]
        : "No vessels in 50 km zones",
    provider: hasData ? "MarineTraffic" : null,
    generatedAt: new Date().toISOString(),
  };
}

export const getFleetNearChokepoints = getFleetNearZones;
