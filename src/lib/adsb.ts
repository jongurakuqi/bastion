// Live aircraft via adsb.lol — free, no API key required.
// Docs: https://api.adsb.lol/docs

import type { FlightBounds } from "@/lib/flights";

export type AdsbAircraft = {
  id: string;
  lat: number;
  lng: number;
  track: number;
  alt: number;
  callsign: string | null;
  gspeed: number | null;
  type: string | null;
  hex: string;
};

export type AdsbSnapshot = {
  flights: AdsbAircraft[];
  total: number;
  source: "adsb.lol";
  available: true;
  generatedAt: string;
};

type Row = {
  hex?: string;
  flight?: string;
  lat?: number;
  lon?: number;
  track?: number;
  alt_baro?: number | "ground";
  alt_geom?: number;
  gs?: number;
  t?: string;
};

function subsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max) return arr;
  const out: T[] = [];
  const step = arr.length / max;
  for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
  return out;
}

function inBounds(lat: number, lng: number, b: FlightBounds): boolean {
  if (lat > b.north || lat < b.south) return false;
  if (b.west <= b.east) return lng >= b.west && lng <= b.east;
  return lng >= b.west || lng <= b.east;
}

function normalize(row: Row): AdsbAircraft | null {
  if (typeof row.lat !== "number" || typeof row.lon !== "number" || !row.hex) return null;
  const altRaw = row.alt_baro === "ground" ? 0 : row.alt_baro ?? row.alt_geom ?? 0;
  return {
    id: row.hex,
    hex: row.hex,
    lat: row.lat,
    lng: row.lon,
    track: typeof row.track === "number" ? row.track : 0,
    alt: typeof altRaw === "number" ? altRaw : 0,
    callsign: row.flight?.trim() || null,
    gspeed: typeof row.gs === "number" ? row.gs : null,
    type: row.t?.trim() || null,
  };
}

/** Radius in nautical miles from viewport span. */
function radiusNm(altitude: number): number {
  if (altitude > 2.2) return 450;
  if (altitude > 1.5) return 250;
  if (altitude > 0.8) return 120;
  return 60;
}

export async function getAdsbFlights(
  lat: number,
  lng: number,
  altitude: number,
  bounds: FlightBounds,
  maxVisible: number
): Promise<AdsbSnapshot> {
  const radius = radiusNm(altitude);
  const url = `https://api.adsb.lol/v2/point/${lat.toFixed(4)}/${lng.toFixed(4)}/${radius}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 15 },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`adsb.lol ${res.status}`);
  const json = (await res.json()) as { ac?: Row[] };
  const all = (json.ac ?? []).map(normalize).filter(Boolean) as AdsbAircraft[];
  const inView = all.filter((a) => inBounds(a.lat, a.lng, bounds));
  const flights = subsample(inView.length > 0 ? inView : all, maxVisible);
  return {
    flights,
    total: inView.length || all.length,
    source: "adsb.lol",
    available: true,
    generatedAt: new Date().toISOString(),
  };
}

export function adsbCapForAltitude(altitude: number): number {
  if (altitude > 2.6) return 80;
  if (altitude > 1.8) return 150;
  if (altitude > 1.0) return 220;
  return 280;
}

/** Aircraft count near a fixed point — corridor activity proxy for chokepoints. */
export async function getAdsbCountAt(
  lat: number,
  lng: number,
  radiusNm = 75
): Promise<number> {
  const url = `https://api.adsb.lol/v2/point/${lat.toFixed(4)}/${lng.toFixed(4)}/${radiusNm}`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
    next: { revalidate: 15 },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return 0;
  const json = (await res.json()) as { ac?: Row[] };
  return (json.ac ?? []).filter(
    (r) => typeof r.lat === "number" && typeof r.lon === "number"
  ).length;
}
