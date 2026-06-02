// Unified AIS provider — VesselFinder (preferred) or MarineTraffic fallback.

import type { ChokepointId } from "@/lib/chokepoints";
import {
  getFleetNearChokepoints as getFleetMt,
  marinetrafficConfigured,
  type ChokepointVesselSnapshot,
  type VesselFleetSnapshot,
} from "@/lib/marinetraffic";
import {
  getFleetNearChokepointsVf,
  getVesselsNearChokepointVf,
  vesselfinderConfigured,
  vesselfinderKeyFor,
} from "@/lib/vesselfinder";

export type AisProvider = "VesselFinder" | "MarineTraffic" | null;

export type { VesselPosition, VesselKind, ChokepointVesselSnapshot, VesselFleetSnapshot } from "@/lib/marinetraffic";
export { distanceKm, bboxForRadiusKm } from "@/lib/marinetraffic";

function providerPreference(): "auto" | "vesselfinder" | "marinetraffic" {
  const p = (process.env.AIS_PROVIDER ?? "auto").toLowerCase();
  if (p === "vesselfinder" || p === "marinetraffic") return p;
  return "auto";
}

export function aisConfigured(): boolean {
  const pref = providerPreference();
  if (pref === "vesselfinder") return vesselfinderConfigured();
  if (pref === "marinetraffic") return marinetrafficConfigured();
  return vesselfinderConfigured() || marinetrafficConfigured();
}

export function activeAisProvider(): AisProvider {
  const pref = providerPreference();
  if (pref === "vesselfinder" && vesselfinderConfigured()) return "VesselFinder";
  if (pref === "marinetraffic" && marinetrafficConfigured()) return "MarineTraffic";
  if (pref === "auto") {
    if (vesselfinderConfigured()) return "VesselFinder";
    if (marinetrafficConfigured()) return "MarineTraffic";
  }
  return null;
}

async function getFleetAuto(
  defs: { id: ChokepointId; lat: number; lng: number }[],
  radiusKm: number
): Promise<VesselFleetSnapshot & { provider: AisProvider }> {
  const pref = providerPreference();

  if (pref === "marinetraffic" || (pref === "auto" && marinetrafficConfigured() && !vesselfinderConfigured())) {
    const fleet = await getFleetMt(defs, radiusKm);
    return { ...fleet, provider: fleet.available ? "MarineTraffic" : null };
  }

  if (vesselfinderConfigured()) {
    const fleet = await getFleetNearChokepointsVf(defs, radiusKm);
    if (fleet.available) return { ...fleet, provider: fleet.provider ?? "VesselFinder" };

    if (pref === "vesselfinder") return { ...fleet, provider: fleet.provider ?? null };

    if (marinetrafficConfigured()) {
      const mt = await getFleetMt(defs, radiusKm);
      return { ...mt, provider: mt.available ? "MarineTraffic" : null };
    }
    return { ...fleet, provider: fleet.provider ?? null };
  }

  if (marinetrafficConfigured()) {
    const fleet = await getFleetMt(defs, radiusKm);
    return { ...fleet, provider: fleet.available ? "MarineTraffic" : null };
  }

  return {
    byChokepoint: {} as Record<ChokepointId, ChokepointVesselSnapshot>,
    all: [],
    available: false,
    reason: "Set VESSELFINDER_USERKEY or MARINETRAFFIC_API_KEY in .env.local",
    provider: null,
    generatedAt: new Date().toISOString(),
  };
}

export async function getFleetNearChokepoints(
  defs: { id: ChokepointId; lat: number; lng: number }[],
  radiusKm = 50
): Promise<VesselFleetSnapshot & { provider: AisProvider }> {
  return getFleetAuto(defs, radiusKm);
}

export async function getVesselsNearChokepoint(
  chokepointId: ChokepointId,
  lat: number,
  lng: number,
  radiusKm = 50
): Promise<ChokepointVesselSnapshot> {
  const pref = providerPreference();

  if (
    (pref === "vesselfinder" || (pref === "auto" && vesselfinderKeyFor(chokepointId))) &&
    vesselfinderKeyFor(chokepointId)
  ) {
    return getVesselsNearChokepointVf(chokepointId, lat, lng, radiusKm);
  }

  if (pref === "auto" && vesselfinderConfigured()) {
    const vf = await getVesselsNearChokepointVf(chokepointId, lat, lng, radiusKm);
    if (vf.available && vf.count > 0) return vf;
  }

  const { getVesselsNearChokepoint: getMt } = await import("@/lib/marinetraffic");
  return getMt(chokepointId, lat, lng, radiusKm);
}
