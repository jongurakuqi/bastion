// FlightRadar24 live positions — viewport-bounded aircraft layer.
// Docs: https://fr24api.flightradar24.com/docs/sandbox-environment
// Set FR24_API_KEY (sandbox or production token) in env.

export type FlightBounds = {
  north: number;
  south: number;
  west: number;
  east: number;
};

export type FlightPosition = {
  id: string;
  lat: number;
  lng: number;
  track: number;
  alt: number;
  callsign: string | null;
  gspeed: number | null;
  source: string | null;
};

export type FlightSnapshot = {
  flights: FlightPosition[];
  totalInBounds: number | null;
  available: boolean;
  message: string | null;
  generatedAt: string;
};

type Fr24Row = {
  fr24_id?: string;
  hex?: string;
  callsign?: string;
  lat?: number;
  lon?: number;
  track?: number;
  alt?: number;
  gspeed?: number;
  source?: string;
};

function fr24Token(): string | null {
  const key = process.env.FR24_API_KEY?.trim();
  return key || null;
}

function boundsParam(b: FlightBounds): string {
  const n = (v: number) => Math.round(v * 1000) / 1000;
  return `${n(b.north)},${n(b.south)},${n(b.west)},${n(b.east)}`;
}

function subsample<T>(arr: T[], max: number): T[] {
  if (arr.length <= max) return arr;
  const out: T[] = [];
  const step = arr.length / max;
  for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
  return out;
}

function normalizeRow(row: Fr24Row): FlightPosition | null {
  if (typeof row.lat !== "number" || typeof row.lon !== "number") return null;
  const id = row.fr24_id || row.hex || `${row.lat},${row.lon}`;
  return {
    id,
    lat: row.lat,
    lng: row.lon,
    track: typeof row.track === "number" ? row.track : 0,
    alt: typeof row.alt === "number" ? row.alt : 0,
    callsign: row.callsign?.trim() || null,
    gspeed: typeof row.gspeed === "number" ? row.gspeed : null,
    source: row.source ?? null,
  };
}

async function fr24Fetch(path: string, bounds: FlightBounds, limit?: number): Promise<Response> {
  const token = fr24Token();
  if (!token) throw new Error("FR24_API_KEY not configured");
  const params = new URLSearchParams({ bounds: boundsParam(bounds) });
  if (limit != null) params.set("limit", String(Math.min(limit, 30000)));
  const url = `https://fr24api.flightradar24.com${path}?${params}`;
  return fetch(url, {
    headers: {
      Accept: "application/json",
      "Accept-Version": "v1",
      Authorization: `Bearer ${token}`,
    },
    next: { revalidate: 20 },
    signal: AbortSignal.timeout(15000),
  });
}

export async function getFlightCount(bounds: FlightBounds): Promise<number | null> {
  try {
    const res = await fr24Fetch("/api/live/flight-positions/count", bounds);
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: number };
    return typeof json.data === "number" ? json.data : null;
  } catch {
    return null;
  }
}

export async function getFlights(bounds: FlightBounds, maxVisible: number): Promise<FlightSnapshot> {
  const token = fr24Token();
  if (!token) {
    return {
      flights: [],
      totalInBounds: null,
      available: false,
      message: "Add FR24_API_KEY for live aircraft (FlightRadar24 sandbox or production token).",
      generatedAt: new Date().toISOString(),
    };
  }

  try {
    const res = await fr24Fetch("/api/live/flight-positions/light", bounds, maxVisible * 3);
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { message?: string; details?: string };
      return {
        flights: [],
        totalInBounds: null,
        available: false,
        message: err.details || err.message || `FlightRadar24 ${res.status}`,
        generatedAt: new Date().toISOString(),
      };
    }
    const json = (await res.json()) as { data?: Fr24Row[] };
    const raw = (json.data ?? []).map(normalizeRow).filter(Boolean) as FlightPosition[];
    const total = raw.length;
    const flights = subsample(raw, maxVisible);
    return {
      flights,
      totalInBounds: total,
      available: true,
      message: null,
      generatedAt: new Date().toISOString(),
    };
  } catch (e) {
    return {
      flights: [],
      totalInBounds: null,
      available: false,
      message: e instanceof Error ? e.message : "Flight feed unavailable",
      generatedAt: new Date().toISOString(),
    };
  }
}

/** Derive a lat/lng bounding box from globe.gl camera point-of-view. */
export function boundsFromPov(lat: number, lng: number, altitude: number): FlightBounds {
  // altitude ≈ camera distance in globe radii; smaller = closer zoom
  const span = Math.min(160, Math.max(12, altitude * 28));
  const half = span / 2;
  return {
    north: Math.min(85, lat + half),
    south: Math.max(-85, lat - half),
    west: lng - half,
    east: lng + half,
  };
}

/** Max aircraft dots to render for a given zoom level (0 = hide dots, count only). */
export function flightCapForAltitude(altitude: number): number {
  if (altitude > 2.35) return 0;
  if (altitude > 1.85) return 90;
  if (altitude > 1.35) return 160;
  return 220;
}
