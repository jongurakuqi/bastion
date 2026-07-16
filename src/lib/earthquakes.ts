/** USGS real-time seismic feed — aligned with simplifaisoul/osiris `/api/earthquakes`. */

export type Earthquake = {
  id: string;
  lat: number;
  lng: number;
  depth: number;
  magnitude: number;
  place: string;
  time: number;
  url: string;
  tsunami?: number;
  alert?: string | null;
  felt?: number | null;
};

export type EarthquakeFeed = {
  earthquakes: Earthquake[];
  total: number;
  timestamp: string;
  error?: string;
};

const USGS_SUMMARY_URL =
  "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";

export function formatEarthquakeTitle(mag: number): string {
  const m = Number.isFinite(mag) ? mag : 0;
  return `M${m.toFixed(1)} EARTHQUAKE`;
}

export function earthquakeMagnitudeColor(mag: number): string {
  if (mag >= 6) return "#ef4444";
  if (mag >= 5) return "#f97316";
  if (mag >= 4) return "#fb923c";
  return "#fbbf24";
}

export async function fetchUsgsEarthquakes(): Promise<EarthquakeFeed> {
  const res = await fetch(USGS_SUMMARY_URL, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    return {
      earthquakes: [],
      total: 0,
      timestamp: new Date().toISOString(),
      error: "USGS unavailable",
    };
  }
  const data = (await res.json()) as {
    features?: {
      id: string;
      geometry?: { coordinates?: [number, number, number] };
      properties?: {
        mag?: number;
        place?: string;
        time?: number;
        url?: string;
        tsunami?: number;
        alert?: string | null;
        felt?: number | null;
      };
    }[];
  };

  const earthquakes: Earthquake[] = [];
  for (const f of data.features ?? []) {
    const coords = f.geometry?.coordinates ?? [0, 0, 0];
    const props = f.properties ?? {};
    const magnitude = props.mag ?? 0;
    if (!Number.isFinite(magnitude) || magnitude < 2.5) continue;
    earthquakes.push({
      id: String(f.id),
      lat: coords[1],
      lng: coords[0],
      depth: coords[2] ?? 0,
      magnitude,
      place: props.place ?? "Unknown region",
      time: props.time ?? Date.now(),
      url: props.url ?? "https://earthquake.usgs.gov/",
      tsunami: props.tsunami,
      alert: props.alert,
      felt: props.felt,
    });
  }

  earthquakes.sort((a, b) => b.magnitude - a.magnitude || b.time - a.time);

  return {
    earthquakes,
    total: earthquakes.length,
    timestamp: new Date().toISOString(),
  };
}

export function earthquakesToGeoJson(
  quakes: Earthquake[]
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: quakes.map((q) => ({
      type: "Feature",
      id: q.id,
      properties: {
        title: formatEarthquakeTitle(q.magnitude),
        place: q.place,
        magnitude: q.magnitude,
        depth: q.depth,
        url: q.url,
        color: earthquakeMagnitudeColor(q.magnitude),
        time: q.time,
      },
      geometry: {
        type: "Point",
        coordinates: [q.lng, q.lat],
      },
    })),
  };
}
