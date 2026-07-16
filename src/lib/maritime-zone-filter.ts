import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import { PORT_DEFS } from "@/lib/ports";
import { distanceKm, type VesselPosition } from "@/lib/marinetraffic";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";

let zoneCenters: { lat: number; lng: number }[] | null = null;

function maritimeZoneCenters(): { lat: number; lng: number }[] {
  if (!zoneCenters) {
    zoneCenters = [
      ...CHOKEPOINT_DEFS.map((d) => ({ lat: d.lat, lng: d.lng })),
      ...PORT_DEFS.map((d) => ({ lat: d.lat, lng: d.lng })),
    ];
  }
  return zoneCenters;
}

/** Keep vessels within `radiusKm` of any tracked chokepoint or port. */
export function filterVesselsNearMaritimeZones(
  vessels: VesselPosition[],
  radiusKm = MARITIME_AIS_RADIUS_KM
): VesselPosition[] {
  if (vessels.length === 0) return vessels;
  const centers = maritimeZoneCenters();
  return vessels.filter((v) =>
    centers.some((z) => distanceKm(z.lat, z.lng, v.lat, v.lng) <= radiusKm)
  );
}
