// Shared maritime context — one Brent/RSS/AIS pass for chokepoints + ports.

import { unstable_cache } from "next/cache";
import { getAdsbCountAt } from "@/lib/adsb";
import {
  activeAisProvider,
  aisConfigured,
  getFleetNearZones,
  type VesselFleetSnapshot,
} from "@/lib/ais-fleet";
import { summarizeVessels, type VesselPosition, type ZoneVesselSnapshot } from "@/lib/marinetraffic";
import { filterVesselsWithinRadius, MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import {
  fetchBrent30d,
  fetchNewsHits,
  zScore,
  type NewsHit,
} from "@/lib/maritime-eval";

export type MaritimeSignals = {
  brent: Awaited<ReturnType<typeof fetchBrent30d>>;
  hits: NewsHit[];
  oilZ: number | null;
};

export type MaritimeContext = MaritimeSignals & {
  fleet: VesselFleetSnapshot & { provider: ReturnType<typeof activeAisProvider> };
  adsbByZone: Record<string, number>;
};

type ZoneDef = { id: string; lat: number; lng: number };

/** Lazy load avoids circular init with chokepoints.ts / ports.ts */
async function loadAllZoneDefs(): Promise<ZoneDef[]> {
  const [{ CHOKEPOINT_DEFS }, { PORT_DEFS }] = await Promise.all([
    import("@/lib/chokepoints"),
    import("@/lib/ports"),
  ]);
  return [
    ...CHOKEPOINT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng })),
    ...PORT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng })),
  ];
}

function sanitizeFleetForZones(
  fleet: VesselFleetSnapshot,
  defs: ZoneDef[],
  radiusKm: number
) {
  const byZone: Record<string, ZoneVesselSnapshot> = {};
  for (const def of defs) {
    const snap = fleet.byZone[def.id];
    if (!snap) continue;
    const vessels = filterVesselsWithinRadius(snap.vessels, def.lat, def.lng, radiusKm);
    byZone[def.id] = summarizeVessels(def.id, vessels, snap.error, snap.source);
  }
  const seen = new Set<string>();
  const all: VesselPosition[] = [];
  for (const snap of Object.values(byZone)) {
    for (const v of snap.vessels) {
      const key = v.mmsi || v.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(v);
    }
  }
  return { ...fleet, byZone, all };
}

const getCachedSignals = unstable_cache(
  async (): Promise<MaritimeSignals> => {
    const [brent, hits] = await Promise.all([fetchBrent30d(), fetchNewsHits()]);
    const oilZ =
      brent.today !== null && brent.history.length >= 5
        ? zScore(brent.today, brent.history)
        : null;
    return { brent, hits, oilZ };
  },
  ["maritime-signals-v1"],
  { revalidate: 300 }
);

const getCachedFleet = unstable_cache(
  async () => {
    if (!aisConfigured()) {
      return {
        byZone: {},
        all: [],
        available: false,
        reason: "Set AISSTREAM_API_KEY in .env.local (free at aisstream.io)",
        provider: null as ReturnType<typeof activeAisProvider>,
        generatedAt: new Date().toISOString(),
      };
    }
    const defs = await loadAllZoneDefs();
    const fleet = await getFleetNearZones(defs, MARITIME_AIS_RADIUS_KM);
    return sanitizeFleetForZones(
      { ...fleet, provider: fleet.provider ?? activeAisProvider() },
      defs,
      MARITIME_AIS_RADIUS_KM
    ) as VesselFleetSnapshot & { provider: ReturnType<typeof activeAisProvider> };
  },
  ["maritime-fleet-v1"],
  { revalidate: 300 }
);

async function loadAdsbCounts(): Promise<Record<string, number>> {
  if (aisConfigured()) return {};
  const defs = await loadAllZoneDefs();
  const counts = await Promise.all(
    defs.map((d) => getAdsbCountAt(d.lat, d.lng, 80))
  );
  const out: Record<string, number> = {};
  defs.forEach((d, i) => {
    out[d.id] = counts[i] ?? 0;
  });
  return out;
}

const getCachedAdsb = unstable_cache(
  loadAdsbCounts,
  ["maritime-adsb-v1"],
  { revalidate: 60 }
);

export async function getMaritimeContext(): Promise<MaritimeContext> {
  const [signals, fleet, adsbByZone] = await Promise.all([
    getCachedSignals(),
    getCachedFleet(),
    getCachedAdsb(),
  ]);
  return { ...signals, fleet, adsbByZone };
}

export const MARITIME_CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
};
