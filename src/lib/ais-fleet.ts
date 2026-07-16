// Unified AIS provider — Axiom Overwatch (global REST) → AISStream → VesselFinder → MarineTraffic.

import {
  distanceKm,
  getFleetNearZones as getFleetMt,
  getVesselsInBboxMarineTraffic,
  getVesselsNearZone as getVesselsMt,
  marinetrafficConfigured,
  type VesselPosition,
  type ZoneVesselSnapshot,
  type VesselFleetSnapshot,
} from "@/lib/marinetraffic";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import {
  aisstreamConfigured,
  ensureGlobalAisStream,
  getFleetNearZonesAisStream,
  getGlobalCachedVessels,
  getVesselsInBboxAisStream,
  getVesselsNearZoneAisStream,
  globalAisVesselCount,
} from "@/lib/aisstream";
import {
  axiomConfigured,
  axiomGlobalCacheReady,
  getFleetNearZonesAxiom,
  getGlobalVesselsAxiom,
  getVesselsNearZoneAxiom,
} from "@/lib/axiom-overwatch";
import {
  getFleetNearZonesVf,
  getVesselsNearZoneVf,
  vesselfinderConfigured,
  vesselfinderKeyFor,
} from "@/lib/vesselfinder";

export type AisProvider = "Axiom" | "AISStream" | "VesselFinder" | "MarineTraffic" | null;

export type { VesselPosition, VesselKind, ZoneVesselSnapshot, VesselFleetSnapshot } from "@/lib/marinetraffic";
export type { ZoneVesselSnapshot as ChokepointVesselSnapshot } from "@/lib/marinetraffic";
export { distanceKm, bboxForRadiusKm } from "@/lib/marinetraffic";

type ProviderPref = "auto" | "axiom" | "aisstream" | "vesselfinder" | "marinetraffic";

function providerPreference(): ProviderPref {
  const p = (process.env.AIS_PROVIDER ?? "auto").toLowerCase();
  if (
    p === "axiom" ||
    p === "aisstream" ||
    p === "vesselfinder" ||
    p === "marinetraffic"
  ) {
    return p;
  }
  return "auto";
}

export function aisConfigured(): boolean {
  const pref = providerPreference();
  if (pref === "axiom") return axiomConfigured();
  if (pref === "aisstream") return aisstreamConfigured();
  if (pref === "vesselfinder") return vesselfinderConfigured();
  if (pref === "marinetraffic") return marinetrafficConfigured();
  return (
    axiomConfigured() ||
    aisstreamConfigured() ||
    vesselfinderConfigured() ||
    marinetrafficConfigured()
  );
}

export function activeAisProvider(): AisProvider {
  const pref = providerPreference();
  if (pref === "axiom" && axiomConfigured()) return "Axiom";
  if (pref === "aisstream" && aisstreamConfigured()) return "AISStream";
  if (pref === "vesselfinder" && vesselfinderConfigured()) return "VesselFinder";
  if (pref === "marinetraffic" && marinetrafficConfigured()) return "MarineTraffic";
  if (pref === "auto") {
    if (axiomConfigured()) return "Axiom";
    if (aisstreamConfigured()) return "AISStream";
    if (vesselfinderConfigured()) return "VesselFinder";
    if (marinetrafficConfigured()) return "MarineTraffic";
  }
  return null;
}

async function getFleetAuto(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm: number
): Promise<VesselFleetSnapshot & { provider: AisProvider }> {
  const pref = providerPreference();

  // 1) Axiom Overwatch — dense global REST (covers Hormuz / Asia / US)
  if (pref === "axiom" || (pref === "auto" && axiomConfigured())) {
    const fleet = await getFleetNearZonesAxiom(defs, radiusKm);
    if (fleet.available || pref === "axiom") {
      return { ...fleet, provider: fleet.provider ?? "Axiom" };
    }
  }

  // 2) AISStream websocket (strong where community receivers are dense)
  if (pref === "aisstream" || (pref === "auto" && aisstreamConfigured())) {
    const fleet = await getFleetNearZonesAisStream(defs, radiusKm);
    if (fleet.available || pref === "aisstream") {
      return {
        ...fleet,
        provider: fleet.provider ?? "AISStream",
      };
    }
  }

  // 3) VesselFinder
  if (pref === "vesselfinder" || (pref === "auto" && vesselfinderConfigured())) {
    if (vesselfinderConfigured()) {
      const fleet = await getFleetNearZonesVf(defs, radiusKm);
      if (fleet.available || pref === "vesselfinder") {
        return { ...fleet, provider: fleet.provider ?? "VesselFinder" };
      }
    }
  }

  // 4) MarineTraffic
  if (pref === "marinetraffic" || (pref === "auto" && marinetrafficConfigured())) {
    if (marinetrafficConfigured()) {
      const fleet = await getFleetMt(defs, radiusKm);
      return { ...fleet, provider: fleet.available ? "MarineTraffic" : null };
    }
  }

  // 5) Last resort Axiom (even if earlier empty — coverage can warm)
  if (axiomConfigured()) {
    const fleet = await getFleetNearZonesAxiom(defs, radiusKm);
    return { ...fleet, provider: fleet.provider ?? "Axiom" };
  }

  return {
    byZone: {},
    all: [],
    available: false,
    reason: "No maritime AIS provider configured",
    provider: null,
    generatedAt: new Date().toISOString(),
  };
}

export async function getFleetNearZones(
  defs: { id: string; lat: number; lng: number }[],
  radiusKm = MARITIME_AIS_RADIUS_KM
): Promise<VesselFleetSnapshot & { provider: AisProvider }> {
  return getFleetAuto(defs, radiusKm);
}

export const getFleetNearChokepoints = getFleetNearZones;

export async function getVesselsNearZone(
  zoneId: string,
  lat: number,
  lng: number,
  radiusKm = MARITIME_AIS_RADIUS_KM
): Promise<ZoneVesselSnapshot> {
  const pref = providerPreference();

  // Corridor / single-zone: targeted Axiom viewport first (dense + fast)
  if (pref === "axiom" || pref === "auto") {
    if (axiomConfigured()) {
      const snap = await getVesselsNearZoneAxiom(zoneId, lat, lng, radiusKm);
      if (snap.available && snap.count > 0) return snap;
      if (pref === "axiom") return snap;
    }
  }

  if (pref === "aisstream" || (pref === "auto" && aisstreamConfigured())) {
    const snap = await getVesselsNearZoneAisStream(zoneId, lat, lng, radiusKm);
    if (snap.available && snap.count > 0) return snap;
    if (pref === "aisstream") return snap;
  }

  if (
    (pref === "vesselfinder" || (pref === "auto" && vesselfinderKeyFor(zoneId))) &&
    vesselfinderKeyFor(zoneId)
  ) {
    return getVesselsNearZoneVf(zoneId, lat, lng, radiusKm);
  }

  if (pref === "auto" && vesselfinderConfigured()) {
    const vf = await getVesselsNearZoneVf(zoneId, lat, lng, radiusKm);
    if (vf.available && vf.count > 0) return vf;
  }

  if (marinetrafficConfigured()) {
    return getVesselsMt(zoneId, lat, lng, radiusKm);
  }

  if (axiomConfigured()) {
    return getVesselsNearZoneAxiom(zoneId, lat, lng, radiusKm);
  }

  return {
    zoneId,
    vessels: [],
    count: 0,
    anchoredCount: 0,
    avgSpeedKn: null,
    tankerCount: 0,
    available: false,
    source: "unavailable",
    generatedAt: new Date().toISOString(),
    error: "No maritime AIS provider configured",
  };
}

export const getVesselsNearChokepoint = getVesselsNearZone;

/** Ships in the user's current map view. */
export async function getVesselsInViewport(
  minLat: number,
  minLng: number,
  maxLat: number,
  maxLng: number
): Promise<{ vessels: VesselPosition[]; provider: AisProvider }> {
  const pref = providerPreference();
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const radiusKm = Math.max(
    distanceKm(centerLat, centerLng, minLat, minLng),
    distanceKm(centerLat, centerLng, maxLat, maxLng)
  );

  if (pref === "axiom" || pref === "auto") {
    if (axiomConfigured()) {
      const snap = await getVesselsNearZoneAxiom("viewport", centerLat, centerLng, radiusKm);
      if (snap.vessels.length > 0) {
        return { vessels: snap.vessels, provider: "Axiom" };
      }
    }
  }

  if (pref === "aisstream" || (pref === "auto" && aisstreamConfigured())) {
    const vessels = await getVesselsInBboxAisStream(minLat, minLng, maxLat, maxLng);
    if (vessels.length > 0 || pref === "aisstream") {
      return { vessels, provider: vessels.length > 0 ? "AISStream" : null };
    }
  }

  if (pref === "marinetraffic" || (pref === "auto" && marinetrafficConfigured())) {
    const vessels = await getVesselsInBboxMarineTraffic(minLat, minLng, maxLat, maxLng);
    if (vessels.length > 0 || pref === "marinetraffic") {
      return { vessels, provider: vessels.length > 0 ? "MarineTraffic" : null };
    }
  }

  return { vessels: [], provider: null };
}

/** Worldwide dense fleet for the zoomed-out console — Axiom first, AISStream fallback. */
export async function getGlobalOverviewVessels(): Promise<{
  vessels: VesselPosition[];
  provider: AisProvider;
  cacheSize: number;
  warming: boolean;
  reason?: string;
}> {
  const pref = providerPreference();

  if (pref === "axiom" || pref === "auto") {
    if (axiomConfigured()) {
      try {
        const { vessels, totalFeatures } = await getGlobalVesselsAxiom();
        if (vessels.length > 0 || pref === "axiom") {
          return {
            vessels,
            provider: vessels.length > 0 ? "Axiom" : null,
            cacheSize: totalFeatures,
            warming: vessels.length === 0,
            reason:
              vessels.length === 0
                ? "Axiom global snapshot empty — retry shortly"
                : undefined,
          };
        }
      } catch {
        if (pref === "axiom") {
          return {
            vessels: [],
            provider: null,
            cacheSize: 0,
            warming: true,
            reason: "Axiom global snapshot unavailable",
          };
        }
      }
    }
  }

  if (pref === "aisstream" || pref === "auto") {
    if (aisstreamConfigured()) {
      ensureGlobalAisStream();
      const vessels = getGlobalCachedVessels();
      const cacheSize = globalAisVesselCount();
      return {
        vessels,
        provider: vessels.length > 0 ? "AISStream" : null,
        cacheSize,
        warming: vessels.length === 0 && cacheSize < 50,
        reason:
          vessels.length === 0
            ? "Global AIS cache warming — ships accumulate over 1–3 minutes"
            : undefined,
      };
    }
  }

  return {
    vessels: [],
    provider: null,
    cacheSize: 0,
    warming: true,
    reason: "No global AIS provider configured",
  };
}

export { axiomGlobalCacheReady };
