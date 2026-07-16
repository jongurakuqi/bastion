import type { CycloneSystem } from "@/lib/climate/types";
import { pointInRing } from "@/lib/climate/geo";

export function cycloneThreatensPort(
  cyclone: CycloneSystem,
  portLat: number,
  portLng: number
): boolean {
  if (pointInRing(portLng, portLat, cyclone.coneRing)) return true;
  for (const pt of cyclone.track) {
    if (Math.hypot(pt.lat - portLat, pt.lng - portLng) < 4.5) return true;
  }
  return false;
}

export function interpolateTrack(
  track: CycloneSystem["track"],
  phase: number
): { lat: number; lng: number } | null {
  if (!track.length) return null;
  const t = ((phase % 1) + 1) % 1;
  let prev = track[0];
  for (let i = 1; i < track.length; i++) {
    const next = track[i];
    if (t >= prev.t && t <= next.t) {
      const span = next.t - prev.t || 1;
      const f = (t - prev.t) / span;
      return {
        lat: prev.lat + (next.lat - prev.lat) * f,
        lng: prev.lng + (next.lng - prev.lng) * f,
      };
    }
    prev = next;
  }
  return track[track.length - 1];
}
