import type { VesselPosition } from "@/lib/marinetraffic";
import { shipCategoryColor, type ShipCategory } from "@/lib/ship-categories";
import {
  filterVesselsNearMaritimeZones,
} from "@/lib/maritime-zone-filter";
import { GLOBE_PERF } from "@/lib/globe-perf";
import type { ViewportBbox } from "@/lib/viewport-ais";

/** Zoom below this = world overview — show global fleet, not viewport clip. */
export const WORLD_OVERVIEW_MAX_ZOOM = 5;

export function vesselsInBbox(vessels: VesselPosition[], bbox: ViewportBbox): VesselPosition[] {
  return vessels.filter(
    (v) =>
      v.lat >= bbox.minLat &&
      v.lat <= bbox.maxLat &&
      v.lng >= bbox.minLng &&
      v.lng <= bbox.maxLng
  );
}

/** Grid subsample so overview maps stay dense worldwide, not clustered in one sea. */
export function gridThinVessels(vessels: VesselPosition[], cap: number): VesselPosition[] {
  if (vessels.length <= cap) return vessels;

  // Finer grid → denser Med / Channel packing like Axiom overview.
  const cellDeg = 1.15;
  const picked = new Map<string, VesselPosition>();

  for (const v of vessels) {
    const gx = Math.floor((v.lng + 180) / cellDeg);
    const gy = Math.floor((v.lat + 85) / cellDeg);
    const key = `${gx},${gy}`;
    if (!picked.has(key)) picked.set(key, v);
  }

  let list = [...picked.values()];
  if (list.length > cap) {
    const step = list.length / cap;
    list = Array.from({ length: cap }, (_, i) => list[Math.floor(i * step)]);
  } else if (list.length < cap) {
    const seen = new Set(list.map((v) => v.mmsi || v.id));
    for (const v of vessels) {
      if (list.length >= cap) break;
      const id = v.mmsi || v.id;
      if (seen.has(id)) continue;
      seen.add(id);
      list.push(v);
    }
  }

  return list;
}

export function capForZoom(zoom: number): number {
  // Dense enough for Axiom-style continental packing without melting the GPU.
  if (zoom < 1.5) return 4_500;
  if (zoom < 2.5) return 5_500;
  if (zoom < 4) return 6_500;
  if (zoom < 6) return GLOBE_PERF.maxVesselsOnMap;
  return GLOBE_PERF.maxVesselsOnMap;
}

export function thinVesselsForMap(vessels: VesselPosition[], zoom: number): VesselPosition[] {
  const cap = capForZoom(zoom);
  if (vessels.length <= cap) return vessels;
  if (zoom < WORLD_OVERVIEW_MAX_ZOOM) return gridThinVessels(vessels, cap);
  const step = vessels.length / cap;
  return Array.from({ length: cap }, (_, i) => vessels[Math.floor(i * step)]);
}

export function vesselsForMapView(
  vessels: VesselPosition[],
  zoom: number,
  viewBbox: ViewportBbox | null
): VesselPosition[] {
  const worldOverview = zoom < WORLD_OVERVIEW_MAX_ZOOM;

  // Zoomed-out: global dense dots (Axiom Overwatch overview), not zone-clipped.
  if (worldOverview) {
    return thinVesselsForMap(vessels, zoom);
  }

  let list = filterVesselsNearMaritimeZones(vessels);
  if (viewBbox && list.length > 500) {
    list = vesselsInBbox(list, viewBbox);
  }
  return thinVesselsForMap(list, zoom);
}

export function categoryMapColor(category: ShipCategory): string {
  return shipCategoryColor(category);
}
