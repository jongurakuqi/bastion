import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import { PORT_DEFS } from "@/lib/ports";
import {
  activeAisProvider,
  aisConfigured,
  getFleetNearZones,
  getGlobalOverviewVessels,
  getVesselsInViewport,
  getVesselsNearZone,
  type VesselFleetSnapshot,
} from "@/lib/ais-fleet";
import {
  ensureGlobalAisStream,
  getGlobalCachedVessels,
  globalAisVesselCount,
} from "@/lib/aisstream";
import { getGlobalVesselsAxiom } from "@/lib/axiom-overwatch";
import {
  bboxSpanKm,
  normalizeViewportBbox,
  VIEWPORT_AIS_MAX_SPAN_KM,
} from "@/lib/viewport-ais";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import { aisRadiusKmForZone } from "@/lib/maritime-zone-radius";
import { enforceZoneRadiusFleet, sanitizeFleetSnapshot } from "@/lib/fleet-utils";

export const revalidate = 300;
export const maxDuration = 120;

function parseRadiusKm(raw: string | null, zoneId?: string | null): number {
  const cap = zoneId ? aisRadiusKmForZone(zoneId) : MARITIME_AIS_RADIUS_KM;
  const n = raw ? Number(raw) : cap;
  if (!Number.isFinite(n) || n <= 0) return cap;
  return Math.min(cap, Math.max(10, Math.round(n)));
}

function sanitizeZoneFleet(
  fleet: VesselFleetSnapshot & { provider: ReturnType<typeof activeAisProvider> },
  radiusKm: number
): VesselFleetSnapshot & { provider: ReturnType<typeof activeAisProvider>; radiusKm: number } {
  const byZone = enforceZoneRadiusFleet(fleet.byZone, radiusKm);
  const sanitized = sanitizeFleetSnapshot({ ...fleet, byZone }, radiusKm);
  return { ...sanitized, provider: fleet.provider };
}

function zoneDef(zoneKey: string) {
  const cp = CHOKEPOINT_DEFS.find((d) => d.id === zoneKey);
  const port = PORT_DEFS.find((d) => d.id === zoneKey);
  return cp ?? port ?? null;
}

const getCachedAxiomGlobal = unstable_cache(
  async () => getGlobalVesselsAxiom(),
  ["axiom-global-overview-v1"],
  { revalidate: 180 }
);

const getCachedZoneFleet = unstable_cache(
  async (
    zoneKey: string,
    radiusKm: number
  ): Promise<VesselFleetSnapshot & { provider: ReturnType<typeof activeAisProvider> }> => {
    const def = zoneDef(zoneKey);
    if (!def) {
      return {
        byZone: {},
        all: [],
        available: false,
        reason: "Invalid zone",
        provider: null,
        generatedAt: new Date().toISOString(),
      };
    }
    const fleet = await getFleetNearZones([{ id: def.id, lat: def.lat, lng: def.lng }], radiusKm);
    return sanitizeZoneFleet(
      { ...fleet, provider: fleet.provider ?? activeAisProvider() },
      radiusKm
    );
  },
  ["vessels-zone-v2"],
  { revalidate: 300 }
);

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const zoneId = searchParams.get("zone") ?? searchParams.get("chokepoint") ?? searchParams.get("port");
  const kind = searchParams.get("kind");
  const live = searchParams.get("live") === "1";
  const viewport = searchParams.get("viewport") === "1";
  const global = searchParams.get("global") === "1";
  const radiusKm = parseRadiusKm(searchParams.get("radiusKm"), zoneId);

  const bbox = normalizeViewportBbox({
    minLat: Number(searchParams.get("minLat")),
    minLng: Number(searchParams.get("minLng")),
    maxLat: Number(searchParams.get("maxLat")),
    maxLng: Number(searchParams.get("maxLng")),
  });

  if (global && aisConfigured()) {
    try {
      // Axiom dense global first — same source powering corridor live view.
      let vessels: Awaited<ReturnType<typeof getGlobalVesselsAxiom>>["vessels"] = [];
      let cacheSize = 0;
      let provider: string | null = "Axiom";
      try {
        const cached = await getCachedAxiomGlobal();
        vessels = cached.vessels;
        cacheSize = cached.totalFeatures;
        provider = cached.provider;
      } catch {
        const overview = await getGlobalOverviewVessels();
        vessels = overview.vessels;
        cacheSize = overview.cacheSize;
        provider = overview.provider;
      }

      if (provider === "Axiom" || vessels.length > 0) {
        if (bbox && vessels.length > 0) {
          vessels = vessels.filter(
            (v) =>
              v.lat >= bbox.minLat &&
              v.lat <= bbox.maxLat &&
              v.lng >= bbox.minLng &&
              v.lng <= bbox.maxLng
          );
        }
        return NextResponse.json(
          {
            all: vessels,
            available: vessels.length > 0 || cacheSize > 0,
            count: vessels.length,
            cacheSize,
            provider,
            global: true,
            warming: vessels.length === 0,
            reason:
              vessels.length === 0
                ? "Axiom global snapshot empty — retry shortly"
                : undefined,
            generatedAt: new Date().toISOString(),
            aisConfigured: true,
          },
          {
            headers: {
              "Cache-Control": "private, max-age=60, stale-while-revalidate=180",
            },
          }
        );
      }
    } catch {
      /* fall through to AISStream cache */
    }

    ensureGlobalAisStream();
    const vessels = bbox
      ? getGlobalCachedVessels(bbox, "global")
      : getGlobalCachedVessels();
    const cacheSize = globalAisVesselCount();
    return NextResponse.json(
      {
        all: vessels,
        available: vessels.length > 0 || cacheSize > 0,
        count: vessels.length,
        cacheSize,
        provider: "AISStream",
        global: true,
        warming: vessels.length === 0 && cacheSize < 50,
        reason:
          vessels.length === 0
            ? "Global AIS cache warming — ships accumulate over 1–3 minutes"
            : undefined,
        generatedAt: new Date().toISOString(),
        aisConfigured: true,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  if (viewport && bbox) {
    const spanKm = bboxSpanKm(bbox);
    if (spanKm > VIEWPORT_AIS_MAX_SPAN_KM) {
      ensureGlobalAisStream();
      const cached = getGlobalCachedVessels(bbox, "viewport");
      if (cached.length > 0) {
        return NextResponse.json(
          {
            all: cached,
            available: true,
            provider: "AISStream",
            viewport: true,
            count: cached.length,
            generatedAt: new Date().toISOString(),
            aisConfigured: true,
          },
          { headers: { "Cache-Control": "no-store, max-age=0" } }
        );
      }
      return NextResponse.json(
        {
          all: [],
          available: false,
          viewport: true,
          reason: "Zoom in slightly — global cache still warming",
          generatedAt: new Date().toISOString(),
          aisConfigured: true,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    try {
      const { vessels, provider } = await getVesselsInViewport(
        bbox.minLat,
        bbox.minLng,
        bbox.maxLat,
        bbox.maxLng
      );
      return NextResponse.json(
        {
          all: vessels,
          available: vessels.length > 0,
          provider,
          viewport: true,
          count: vessels.length,
          generatedAt: new Date().toISOString(),
          aisConfigured: true,
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    } catch {
      return NextResponse.json(
        { error: "Viewport AIS unavailable" },
        { status: 502, headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }
  }

  if (live && !zoneId) {
    return NextResponse.json(
      { error: "live=1 requires zone, chokepoint, or port parameter" },
      { status: 400 }
    );
  }

  if (!aisConfigured()) {
    return NextResponse.json({
      all: [],
      byZone: {},
      available: false,
      provider: null,
      aisConfigured: false,
      reason: "Set AISSTREAM_API_KEY in .env.local — free key at aisstream.io",
      generatedAt: new Date().toISOString(),
      radiusKm: MARITIME_AIS_RADIUS_KM,
      zoneId: zoneId ?? null,
    });
  }

  try {
    if (zoneId) {
      const def = zoneDef(zoneId);
      if (!def) {
        return NextResponse.json({ error: "Invalid zone" }, { status: 400 });
      }
      const rawFleet = live
        ? await (async () => {
            // Targeted corridor fetch — denser than multi-zone global sample
            const snap = await getVesselsNearZone(def.id, def.lat, def.lng, radiusKm);
            return {
              byZone: { [def.id]: snap },
              all: snap.vessels,
              available: snap.available && snap.count > 0,
              provider: (snap.source === "unavailable" ? null : snap.source) as ReturnType<
                typeof activeAisProvider
              >,
              reason: snap.error,
              generatedAt: snap.generatedAt,
            };
          })()
        : await getCachedZoneFleet(zoneId, radiusKm);
      const fleet = {
        ...rawFleet,
        provider: rawFleet.provider ?? activeAisProvider(),
      };
      return NextResponse.json(
        {
          ...sanitizeZoneFleet(fleet, radiusKm),
          zoneId,
          radiusKm,
          live,
          aisConfigured: true,
        },
        live
          ? { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=60" } }
          : undefined
      );
    }

    let defs: { id: string; lat: number; lng: number }[] = [];
    if (kind === "chokepoint") {
      defs = CHOKEPOINT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng }));
    } else if (kind === "port") {
      defs = PORT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng }));
    } else {
      defs = [
        ...CHOKEPOINT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng })),
        ...PORT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng })),
      ];
    }

    const fleet = await getFleetNearZones(defs, radiusKm);
    return NextResponse.json({
      ...sanitizeFleetSnapshot(
        { ...fleet, provider: fleet.provider ?? activeAisProvider() },
        radiusKm
      ),
      live: false,
      aisConfigured: true,
    });
  } catch {
    return NextResponse.json({ error: "AIS data unavailable" }, { status: 502 });
  }
}
