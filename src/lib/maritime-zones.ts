import { distanceKm, type VesselPosition } from "@/lib/marinetraffic";
import type { LiveVessel } from "@/lib/vessel-motion";

/** AIS query radius for chokepoints, ports, and corridor live tracking (km). */
export const MARITIME_AIS_RADIUS_KM = 200;

/** Keep only vessels whose position is within `radiusKm` of the zone center. */
export function filterVesselsWithinRadius(
  vessels: VesselPosition[],
  centerLat: number,
  centerLng: number,
  radiusKm = MARITIME_AIS_RADIUS_KM
): VesselPosition[] {
  return vessels.filter((v) => distanceKm(centerLat, centerLng, v.lat, v.lng) <= radiusKm);
}

/** Same filter for dead-reckoned live positions (extrapolation can drift slightly past radius). */
export function filterLiveVesselsWithinRadius(
  vessels: LiveVessel[],
  centerLat: number,
  centerLng: number,
  radiusKm = MARITIME_AIS_RADIUS_KM
): LiveVessel[] {
  return vessels.filter(
    (v) => distanceKm(centerLat, centerLng, v.liveLat, v.liveLng) <= radiusKm
  );
}
