import { distanceKm } from "@/lib/marinetraffic";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";

export type ProximityZone =
  | { kind: "chokepoint"; id: ChokepointId }
  | { kind: "port"; id: PortId };

export type CameraProximityPayload = {
  lat: number;
  lng: number;
  altitude: number;
  nearest: (ProximityZone & { distanceKm: number }) | null;
};

/** POV altitude at or below → eligible for flat Mercator detail map (lower = closer). */
export const PROXIMITY_ENTER_ALTITUDE = 1.08;
/** POV altitude above → return to globe from corridor overlay. */
export const PROXIMITY_EXIT_ALTITUDE = 1.22;

const MAX_KM_CHOKE = 280;
const MAX_KM_PORT = 165;

export function findNearestMaritimeZone(
  lat: number,
  lng: number,
  chokes: { id: ChokepointId; lat: number; lng: number }[],
  ports: { id: PortId; lat: number; lng: number }[]
): (ProximityZone & { distanceKm: number }) | null {
  let best: (ProximityZone & { distanceKm: number }) | null = null;

  for (const c of chokes) {
    const d = distanceKm(lat, lng, c.lat, c.lng);
    if (!best || d < best.distanceKm) {
      best = { kind: "chokepoint", id: c.id, distanceKm: d };
    }
  }
  for (const p of ports) {
    const d = distanceKm(lat, lng, p.lat, p.lng);
    if (!best || d < best.distanceKm) {
      best = { kind: "port", id: p.id, distanceKm: d };
    }
  }
  return best;
}

export function shouldEnterCorridorView(
  altitude: number,
  distanceKm: number,
  kind: ProximityZone["kind"]
): boolean {
  const maxKm = kind === "chokepoint" ? MAX_KM_CHOKE : MAX_KM_PORT;
  return altitude <= PROXIMITY_ENTER_ALTITUDE && distanceKm <= maxKm;
}

export function shouldExitCorridorView(altitude: number): boolean {
  return altitude > PROXIMITY_EXIT_ALTITUDE;
}
