/** Country label points from GeoJSON — shared by 3D globe and 2D map. */

import { countryByIso, displayNameForIso3 } from "@/lib/countries";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CountryFeature = any;

export type CountryLabelPoint = {
  lat: number;
  lng: number;
  text: string;
  iso3: string;
  /** Lower = drawn first / wins collision (more important). */
  rank: number;
};

/** Geopolitically / economically salient states when zoomed out. */
const MAJOR_ISO3 = new Set([
  "USA", "CAN", "MEX", "BRA", "ARG", "GBR", "FRA", "DEU", "ITA", "ESP", "NLD",
  "CHE", "POL", "RUS", "UKR", "TUR", "SAU", "ARE", "ISR", "IRN", "IRQ", "EGY",
  "ZAF", "NGA", "IND", "CHN", "JPN", "KOR", "IDN", "AUS", "PAK", "VNM", "THA",
  "MYS", "PHL", "TWN", "AFG", "SYR", "YEM", "SDN", "ETH", "KEN", "DZA", "MAR",
  "COL", "VEN", "PER", "CHL", "CUB", "NZL", "SWE", "NOR", "DNK", "BEL", "AUT",
  "PRT", "GRC", "HUN", "ROU", "CZE", "SVK", "FIN", "IRL", "BLR", "KAZ", "UZB",
]);

const SKIP_ISO3 = new Set(["ATA", "-99", ""]);

export function iso3OfFeature(feat: CountryFeature): string {
  const p = feat?.properties ?? {};
  const a3 = p.ISO_A3 && p.ISO_A3 !== "-99" ? p.ISO_A3 : p.ADM0_A3 || p.SOV_A3;
  return String(a3 || "").toUpperCase();
}

export function labelTextOfFeature(feat: CountryFeature): string {
  const iso3 = iso3OfFeature(feat);
  const fromRegistry = iso3 ? countryByIso(iso3)?.name : undefined;
  if (fromRegistry) return fromRegistry;
  const p = feat?.properties ?? {};
  const admin = p.ADMIN && p.ADMIN !== "-99" ? String(p.ADMIN) : "";
  const name = p.NAME && p.NAME !== "-99" ? String(p.NAME) : "";
  return (admin || name || iso3).trim();
}

/** Rough bbox area — pick one label polygon per country (mainland / largest part). */
function featureBBoxArea(feat: CountryFeature): number {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const walk = (arr: unknown): void => {
    if (Array.isArray(arr) && typeof arr[0] === "number") {
      const lng = arr[0] as number;
      const lat = arr[1] as number;
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    } else if (Array.isArray(arr)) arr.forEach(walk);
  };
  walk(feat?.geometry?.coordinates);
  if (!Number.isFinite(minLng)) return 0;
  return (maxLng - minLng) * (maxLat - minLat);
}

export function canonicalCountryName(iso3: string, fallback: string): string {
  const fromRegistry = displayNameForIso3(iso3, countryByIso(iso3)?.name ?? fallback);
  if (fromRegistry && fromRegistry !== iso3) return fromRegistry;
  const trimmed = fallback.trim();
  if (!trimmed || trimmed.toUpperCase() === iso3) return displayNameForIso3(iso3, trimmed);
  return trimmed;
}

/** Simple ring centroid — good enough for label placement. */
export function featureCentroid(feat: CountryFeature): { lat: number; lng: number } {
  const coords = feat?.geometry?.coordinates;
  let sx = 0;
  let sy = 0;
  let n = 0;
  const walk = (arr: unknown): void => {
    if (Array.isArray(arr) && typeof arr[0] === "number") {
      sx += arr[0] as number;
      sy += arr[1] as number;
      n++;
    } else if (Array.isArray(arr)) arr.forEach(walk);
  };
  walk(coords);
  return n ? { lat: sy / n, lng: sx / n } : { lat: 0, lng: 0 };
}

function rankForIso(iso3: string): number {
  if (MAJOR_ISO3.has(iso3)) return 0;
  if (iso3.length === 3) return 2;
  return 3;
}

export function buildCountryLabelPoints(
  features: CountryFeature[]
): CountryLabelPoint[] {
  const byIso = new Map<string, CountryLabelPoint & { area: number }>();

  for (const f of features) {
    const iso3 = iso3OfFeature(f);
    if (SKIP_ISO3.has(iso3)) continue;
    const rawText = labelTextOfFeature(f);
    if (!rawText) continue;
    const text = canonicalCountryName(iso3, rawText);
    const c = featureCentroid(f);
    const rank = rankForIso(iso3);
    const area = featureBBoxArea(f);
    const next: CountryLabelPoint & { area: number } = {
      lat: c.lat,
      lng: c.lng,
      text,
      iso3,
      rank,
      area,
    };
    const prev = byIso.get(iso3);
    if (!prev || area > prev.area || (area === prev.area && rank < prev.rank)) {
      byIso.set(iso3, next);
    }
  }

  return [...byIso.values()]
    .map(({ area: _area, ...point }) => point)
    .sort((a, b) => a.rank - b.rank || a.text.localeCompare(b.text));
}

export type GlobeLabelLod = {
  maxCount: number;
  majorOnly: boolean;
};

/** Globe camera altitude (react-globe.gl POV) → label budget. */
export function globeLabelLod(altitude: number): GlobeLabelLod {
  if (altitude > 2.4) return { maxCount: 0, majorOnly: true };
  if (altitude > 2.35) return { maxCount: 28, majorOnly: true };
  if (altitude > 1.92) return { maxCount: 44, majorOnly: true };
  if (altitude > 1.58) return { maxCount: 56, majorOnly: true };
  if (altitude > 1.38) return { maxCount: 68, majorOnly: false };
  if (altitude > 1.12) return { maxCount: 80, majorOnly: false };
  return { maxCount: 96, majorOnly: false };
}

export function pickGlobeCountryLabels(
  points: CountryLabelPoint[],
  altitude: number
): { lat: number; lng: number; text: string; size: number; iso3: string }[] {
  const { maxCount, majorOnly } = globeLabelLod(altitude);
  if (maxCount <= 0) return [];
  let pool = majorOnly ? points.filter((p) => p.rank === 0) : points;
  const seenIso = new Set<string>();
  pool = pool.filter((p) => {
    if (seenIso.has(p.iso3)) return false;
    seenIso.add(p.iso3);
    return true;
  });
  if (pool.length > maxCount) pool = pool.slice(0, maxCount);
  const size = altitude > 1.38 ? 0.36 : altitude > 1.12 ? 0.4 : 0.44;
  return pool.map((p) => ({
    lat: p.lat,
    lng: p.lng,
    text: p.text,
    size,
    iso3: p.iso3,
  }));
}

/** MapLibre zoom → max labels (centroid source). */
export function mapLabelMaxCount(zoom: number): number {
  if (zoom < 2) return 48;
  if (zoom < 2.8) return 80;
  if (zoom < 3.6) return 120;
  if (zoom < 4.8) return 160;
  if (zoom < 6) return 200;
  return 999;
}

export function mapLabelMajorOnly(zoom: number): boolean {
  return zoom < 2.4;
}

export function countryLabelsGeoJson(
  points: CountryLabelPoint[],
  zoom: number
): GeoJSON.FeatureCollection {
  let pool = points;
  if (zoom < 5) {
    const majorOnly = mapLabelMajorOnly(zoom);
    const max = mapLabelMaxCount(zoom);
    if (majorOnly) pool = pool.filter((p) => p.rank === 0);
    const seen = new Set<string>();
    pool = pool.filter((p) => {
      if (seen.has(p.iso3)) return false;
      seen.add(p.iso3);
      return true;
    });
    if (pool.length > max) pool = pool.slice(0, max);
  } else {
    const seen = new Set<string>();
    pool = points.filter((p) => {
      if (seen.has(p.iso3)) return false;
      seen.add(p.iso3);
      return true;
    });
  }

  return {
    type: "FeatureCollection",
    features: pool.map((p) => ({
      type: "Feature",
      properties: { label: p.text, rank: p.rank, iso3: p.iso3 },
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    })),
  };
}

/** Match CARTO `name_en` labels to our ISO3 centroids. */
export function iso3FromCartoName(
  name: string,
  points: CountryLabelPoint[]
): string | null {
  if (!name.trim()) return null;
  const upper = name.toUpperCase();
  const direct = points.find((p) => p.text.toUpperCase() === upper);
  if (direct) return direct.iso3;
  const compact = upper.replace(/[^A-Z0-9]/g, "");
  for (const p of points) {
    if (p.text.toUpperCase().replace(/[^A-Z0-9]/g, "") === compact) return p.iso3;
  }
  return null;
}
