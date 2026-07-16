import type { VesselPosition, ZoneVesselSnapshot } from "@/lib/marinetraffic";
import { enforceZoneRadiusFleet } from "@/lib/fleet-utils";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import type { ViewportBbox } from "@/lib/viewport-ais";
import { viewportBboxKey } from "@/lib/viewport-ais";

export type FleetApiPayload = {
  byZone?: Record<string, ZoneVesselSnapshot>;
  all?: unknown[];
  available?: boolean;
  provider?: string | null;
  reason?: string;
  radiusKm?: number;
  aisConfigured?: boolean;
};

/** Pull zone-scoped AIS fleet (200 km per chokepoint/port) from `/api/vessels`. */
export async function fetchZoneFleet(): Promise<{
  byZone: Record<string, ZoneVesselSnapshot>;
  available: boolean;
  provider: string | null;
  reason?: string;
}> {
  const res = await fetch("/api/vessels", { cache: "no-store" });
  const data = (await res.json()) as FleetApiPayload;
  const byZone = enforceZoneRadiusFleet(data.byZone ?? {});
  return {
    byZone,
    available: Boolean(data.available),
    provider: data.provider ?? null,
    reason: data.reason,
  };
}

/** Live AIS for the map area currently on screen (pan/zoom to refresh). */
export async function fetchViewportVessels(bbox: ViewportBbox): Promise<{
  vessels: VesselPosition[];
  available: boolean;
}> {
  const q = new URLSearchParams({
    viewport: "1",
    minLat: String(bbox.minLat),
    minLng: String(bbox.minLng),
    maxLat: String(bbox.maxLat),
    maxLng: String(bbox.maxLng),
  });
  const res = await fetch(`/api/vessels?${q}`, { cache: "no-store" });
  const data = (await res.json()) as {
    all?: VesselPosition[];
    available?: boolean;
  };
  return {
    vessels: data.all ?? [],
    available: Boolean(data.available),
  };
}

export { MARITIME_AIS_RADIUS_KM, viewportBboxKey };

/** Worldwide dense AIS — Axiom Overwatch first (server-cached). */
export async function fetchGlobalVessels(bbox?: ViewportBbox): Promise<{
  vessels: VesselPosition[];
  available: boolean;
  cacheSize: number;
  warming?: boolean;
  provider?: string | null;
}> {
  const q = new URLSearchParams({ global: "1" });
  if (bbox) {
    q.set("minLat", String(bbox.minLat));
    q.set("minLng", String(bbox.minLng));
    q.set("maxLat", String(bbox.maxLat));
    q.set("maxLng", String(bbox.maxLng));
  }
  const res = await fetch(`/api/vessels?${q}`);
  const data = (await res.json()) as {
    all?: VesselPosition[];
    available?: boolean;
    cacheSize?: number;
    warming?: boolean;
    provider?: string | null;
  };
  return {
    vessels: data.all ?? [],
    available: Boolean(data.available),
    cacheSize: data.cacheSize ?? 0,
    warming: data.warming,
    provider: data.provider ?? null,
  };
}
