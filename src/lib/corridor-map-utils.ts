import type { ChokepointId } from "@/lib/chokepoints";
import { distanceKm } from "@/lib/marinetraffic";
import type { VesselKind, VesselPosition } from "@/lib/marinetraffic";
import { VESSEL_KIND_COLORS } from "@/lib/vessel-styles";

export type GeoFeatureCollection = {
  type: "FeatureCollection";
  features: GeoFeature[];
};

export type GeoFeature = {
  type: "Feature";
  properties: Record<string, string | number | boolean | null>;
  geometry: { type: "LineString" | "Point"; coordinates: number[] | number[][] };
};

export const CHOKEPOINT_DISPLAY: Record<
  ChokepointId,
  { title: string; subtitle: string }
> = {
  hormuz: { title: "Strait of Hormuz", subtitle: "Persian Gulf · Gulf of Oman gateway" },
  malacca: { title: "Strait of Malacca", subtitle: "Indian Ocean · South China Sea gateway" },
  suez: { title: "Suez Canal", subtitle: "Mediterranean · Red Sea corridor" },
  panama: { title: "Panama Canal", subtitle: "Atlantic · Pacific transit" },
  bab: { title: "Bab el-Mandeb", subtitle: "Red Sea · Gulf of Aden gateway" },
};

/** Project lat/lng into corridor map coordinates (km from center). */
export function projectLocal(
  lat: number,
  lng: number,
  centerLat: number,
  centerLng: number,
  w: number,
  h: number,
  radiusKm: number
): { x: number; y: number } {
  const eastKm = distanceKm(centerLat, centerLng, centerLat, lng) * Math.sign(lng - centerLng);
  const northKm = distanceKm(centerLat, centerLng, lat, centerLng) * Math.sign(lat - centerLat);
  const scale = (Math.min(w, h) * 0.46) / radiusKm;
  return {
    x: w / 2 + eastKm * scale,
    y: h / 2 - northKm * scale,
  };
}

function hashSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Synthetic AIS trail (PS06 snapshot + course/heading). Real tracks need PS01 exportvesseltrack. */
export function buildVesselTrail(
  v: VesselPosition,
  centerLat: number,
  centerLng: number,
  w: number,
  h: number,
  radiusKm: number,
  lengthKm = 7
): { x: number; y: number }[] {
  const hdgDeg = v.heading ?? v.course ?? hashSeed(v.mmsi) % 360;
  const hdg = (hdgDeg * Math.PI) / 180;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((v.lat * Math.PI) / 180)));
  const seed = hashSeed(v.mmsi);
  const pts: { x: number; y: number }[] = [];

  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const km = lengthKm * t;
    const wobble = Math.sin(t * Math.PI * 3 + seed * 0.01) * 0.35;
    const lat = v.lat - (km * Math.cos(hdg + wobble)) / 111;
    const lng = v.lng - (km * Math.sin(hdg + wobble)) / (111 * cosLat);
    pts.unshift(projectLocal(lat, lng, centerLat, centerLng, w, h, radiusKm));
  }
  pts.push(projectLocal(v.lat, v.lng, centerLat, centerLng, w, h, radiusKm));
  return pts;
}

export function trailPathD(pts: { x: number; y: number }[]): string {
  if (pts.length < 2) return "";
  return pts.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

export function formatUtcBadge(d: Date): string {
  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
}

export function formatDayCol(d: Date): { line1: string; line2: string } {
  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  return {
    line1: days[d.getUTCDay()],
    line2: `${d.getUTCDate()} ${months[d.getUTCMonth()]}`,
  };
}

/** Five-day crossing counts — derived from live AIS count + corridor baseline until PS01 history is wired. */
export function dailyCrossingCounts(
  liveCount: number,
  baselineMean: number
): { date: Date; count: number }[] {
  const anchor = Math.max(liveCount, Math.round(baselineMean));
  const out: { date: Date; count: number }[] = [];
  for (let i = 4; i >= 0; i--) {
    const d = new Date();
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const wave = Math.sin((d.getUTCDate() + anchor) * 0.9) * 0.22;
    const count = Math.max(1, Math.round(anchor * (0.78 + wave + (4 - i) * 0.04)));
    out.push({ date: d, count });
  }
  return out;
}

export function dateRangeLabel(days: { date: Date }[]): string {
  if (days.length === 0) return "";
  const fmt = (d: Date) =>
    `${d.getUTCDate()} ${["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  return `${fmt(days[0].date)} – ${fmt(days[days.length - 1].date)}`;
}

/** Simplified land silhouettes (dark) per chokepoint — decorative, not survey-grade. */
export const LAND_SHAPES: Record<ChokepointId, string> = {
  hormuz: "M 120 80 L 280 60 L 420 90 L 520 140 L 580 220 L 600 320 L 560 400 L 480 460 L 380 480 L 280 460 L 180 400 L 100 300 L 80 200 Z M 620 100 L 780 80 L 860 160 L 820 280 L 740 360 L 640 380 L 580 300 L 600 180 Z",
  malacca: "M 60 120 L 200 80 L 380 70 L 520 100 L 640 180 L 700 300 L 680 420 L 560 480 L 400 460 L 240 400 L 120 280 Z M 720 140 L 840 120 L 880 220 L 860 340 L 780 400 L 680 380 L 660 260 Z",
  suez: "M 100 100 L 250 90 L 400 110 L 550 150 L 650 240 L 680 360 L 620 450 L 480 480 L 320 460 L 180 380 L 90 260 Z",
  panama: "M 80 160 L 220 120 L 400 100 L 560 130 L 680 200 L 720 320 L 660 420 L 520 470 L 340 460 L 180 400 L 80 280 Z",
  bab: "M 90 90 L 240 70 L 420 85 L 580 130 L 680 220 L 700 340 L 640 440 L 500 480 L 320 470 L 160 400 L 70 280 Z M 710 100 L 850 90 L 890 190 L 860 300 L 780 370 L 690 350 L 670 240 Z",
};

export const LEGEND_ITEMS: { kind: VesselKind; label: string; color: string }[] = [
  { kind: "cargo", label: "Cargo vessels", color: VESSEL_KIND_COLORS.cargo },
  { kind: "tanker", label: "Tankers", color: VESSEL_KIND_COLORS.tanker },
  { kind: "container", label: "Passenger / Container", color: VESSEL_KIND_COLORS.container },
  { kind: "lng", label: "Tugs & Special craft", color: VESSEL_KIND_COLORS.lng },
  { kind: "other", label: "Other", color: VESSEL_KIND_COLORS.other },
];

/** AIS course trail as [lng, lat] pairs ending at the vessel's current position. */
export function buildTrailLngLat(v: VesselPosition, lengthKm = 14): [number, number][] {
  const hdgDeg = v.heading ?? v.course ?? 0;
  const hdg = (hdgDeg * Math.PI) / 180;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((v.lat * Math.PI) / 180)));
  const seed = hashSeed(v.mmsi);
  const pts: [number, number][] = [];

  for (let i = 16; i >= 0; i--) {
    const t = i / 16;
    const km = lengthKm * t;
    const wobble = Math.sin(t * Math.PI * 3 + seed * 0.01) * 0.28;
    const lat = v.lat - (km * Math.cos(hdg + wobble)) / 111;
    const lng = v.lng - (km * Math.sin(hdg + wobble)) / (111 * cosLat);
    pts.push([lng, lat]);
  }
  return pts;
}

/** Build MapLibre GeoJSON for trails + animated ship positions. */
export function vesselsToGeoJson(
  vessels: VesselPosition[],
  activeKinds: Set<VesselKind>,
  timePhase: number
): { trails: GeoFeatureCollection; ships: GeoFeatureCollection } {
  const trailFeatures: GeoFeature[] = [];
  const shipFeatures: GeoFeature[] = [];

  for (const v of vessels) {
    if (!activeKinds.has(v.kind)) continue;
    const coords = buildTrailLngLat(v);

    if (coords.length >= 2) {
      trailFeatures.push({
        type: "Feature",
        properties: {
          id: v.id,
          kind: v.kind,
          color: VESSEL_KIND_COLORS[v.kind],
          name: v.name,
        },
        geometry: { type: "LineString", coordinates: coords },
      });
    }

    const idx = Math.min(coords.length - 1, Math.floor(timePhase * Math.max(1, coords.length - 1)));
    const pos = coords[idx] ?? [v.lng, v.lat];
    shipFeatures.push({
      type: "Feature",
      properties: {
        id: v.id,
        kind: v.kind,
        color: VESSEL_KIND_COLORS[v.kind],
        name: v.name,
        heading: v.heading ?? v.course ?? 0,
        speedKn: v.speedKn,
        mmsi: v.mmsi,
      },
      geometry: { type: "Point", coordinates: pos },
    });
  }

  return {
    trails: { type: "FeatureCollection", features: trailFeatures },
    ships: { type: "FeatureCollection", features: shipFeatures },
  };
}
