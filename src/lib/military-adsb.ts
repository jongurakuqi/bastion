// Military aircraft via adsb.lol (free, open — no key required).
// Docs: https://api.adsb.lol/docs

import type { FlightBounds } from "@/lib/flights";

export type MilitaryAircraft = {
  id: string;
  lat: number;
  lng: number;
  track: number;
  alt: number;
  callsign: string | null;
  type: string | null;
  registration: string | null;
  hex: string;
};

export type MilitarySnapshot = {
  aircraft: MilitaryAircraft[];
  total: number;
  inView: number;
  source: "adsb.lol";
  generatedAt: string;
};

type AdsbRow = {
  hex?: string;
  flight?: string;
  lat?: number;
  lon?: number;
  track?: number;
  alt_baro?: number | "ground";
  alt_geom?: number;
  t?: string;
  r?: string;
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

function normalize(row: AdsbRow): MilitaryAircraft | null {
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
    type: row.t?.trim() || null,
    registration: row.r?.trim() || null,
  };
}

async function fetchMilFeed(): Promise<AdsbRow[]> {
  const res = await fetch("https://api.adsb.lol/v2/mil", {
    headers: { Accept: "application/json" },
    next: { revalidate: 25 },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`adsb.lol ${res.status}`);
  const json = (await res.json()) as { ac?: AdsbRow[] };
  return json.ac ?? [];
}

export async function getMilitaryAircraft(
  bounds: FlightBounds,
  maxVisible = 100
): Promise<MilitarySnapshot> {
  const rows = await fetchMilFeed();
  const all = rows.map(normalize).filter(Boolean) as MilitaryAircraft[];
  const inView = all.filter((a) => inBounds(a.lat, a.lng, bounds));
  const aircraft = subsample(inView, maxVisible);
  return {
    aircraft,
    total: all.length,
    inView: inView.length,
    source: "adsb.lol",
    generatedAt: new Date().toISOString(),
  };
}

/** Max military markers by zoom — keep sparse at world scale. */
export function militaryCapForAltitude(altitude: number): number {
  if (altitude > 2.5) return 0;
  if (altitude > 1.9) return 45;
  if (altitude > 1.4) return 80;
  return 120;
}
