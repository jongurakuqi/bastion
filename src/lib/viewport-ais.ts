import { distanceKm } from "@/lib/marinetraffic";

/** Fetch live AIS for the visible map once zoomed in past world overview. */
export const VIEWPORT_AIS_MIN_ZOOM = 4;

/** Reject huge bboxes that would time out or return unusable volumes. */
export const VIEWPORT_AIS_MAX_SPAN_KM = 480;

export type ViewportBbox = {
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
};

export function normalizeViewportBbox(b: ViewportBbox): ViewportBbox | null {
  let { minLat, minLng, maxLat, maxLng } = b;
  if (![minLat, minLng, maxLat, maxLng].every(Number.isFinite)) return null;

  if (minLat > maxLat) [minLat, maxLat] = [maxLat, minLat];
  if (minLng > maxLng) [minLng, maxLng] = [maxLng, minLng];

  minLat = Math.max(-85, minLat);
  maxLat = Math.min(85, maxLat);
  minLng = Math.max(-180, minLng);
  maxLng = Math.min(180, maxLng);

  if (maxLat - minLat < 0.02 || maxLng - minLng < 0.02) return null;
  return { minLat, minLng, maxLat, maxLng };
}

export function bboxSpanKm(b: ViewportBbox): number {
  const cLat = (b.minLat + b.maxLat) / 2;
  const cLng = (b.minLng + b.maxLng) / 2;
  const corners: [number, number][] = [
    [b.minLat, b.minLng],
    [b.minLat, b.maxLng],
    [b.maxLat, b.minLng],
    [b.maxLat, b.maxLng],
  ];
  return Math.max(...corners.map(([lat, lng]) => distanceKm(cLat, cLng, lat, lng)));
}

export function bboxFromMapBounds(bounds: {
  getNorth: () => number;
  getSouth: () => number;
  getEast: () => number;
  getWest: () => number;
}): ViewportBbox | null {
  return normalizeViewportBbox({
    minLat: bounds.getSouth(),
    maxLat: bounds.getNorth(),
    minLng: bounds.getWest(),
    maxLng: bounds.getEast(),
  });
}

export function viewportBboxKey(b: ViewportBbox): string {
  const r = (n: number) => n.toFixed(2);
  return `${r(b.minLat)},${r(b.minLng)},${r(b.maxLat)},${r(b.maxLng)}`;
}
