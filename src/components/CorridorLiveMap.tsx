"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, Popup, FilterSpecification } from "maplibre-gl";
import type { VesselPosition } from "@/lib/marinetraffic";
import {
  ALL_SHIP_CATEGORIES,
  type ShipCategory,
} from "@/lib/ship-categories";
import {
  dailyCrossingCounts,
  dateRangeLabel,
  formatDayCol,
  formatUtcBadge,
  LEGEND_ITEMS,
  vesselsToGeoJson,
} from "@/lib/corridor-map-utils";
import { corridorBoundsForRadiusKm, circlePolygonGeoJson, zoomForRadiusKm } from "@/lib/corridor-map-bounds";
import { useLiveVessels, VESSEL_MOTION } from "@/lib/vessel-motion";
import {
  filterLiveVesselsWithinRadius,
  filterVesselsWithinRadius,
} from "@/lib/maritime-zones";
import { aisRadiusKmForZone } from "@/lib/maritime-zone-radius";
import { useMobileViewport } from "@/lib/use-mobile-viewport";
import { useVisibleInterval } from "@/lib/use-visible-interval";
import { OSIRIS_MAP, satelliteRasterStyle } from "@/lib/osiris-map-config";
import {
  SHIP_CORRIDOR_PICK_PAINT,
  SHIP_DOT_CORRIDOR_PAINT,
  SHIP_DOT_CORRIDOR_SELECTED_PAINT,
} from "@/lib/ship-icons";
import VesselSidePanel from "@/components/VesselSidePanel";
import { ShipCategoryIcon } from "@/components/ShipCategoryIcon";

export type CorridorLiveMapProps = {
  zoneId: string;
  zoneQuery: "chokepoint" | "port";
  centerLat: number;
  centerLng: number;
  title: string;
  subtitle?: string;
  onBack: () => void;
  seedAisAvailable?: boolean;
  detailEndpoint?: string;
  newsLabel?: string;
};

type FleetResponse = {
  all?: VesselPosition[];
  available?: boolean;
  provider?: string | null;
  reason?: string;
  generatedAt?: string;
  radiusKm?: number;
};

export default function CorridorLiveMap({
  zoneId,
  zoneQuery,
  centerLat,
  centerLng,
  title,
  subtitle,
  onBack,
  seedAisAvailable = false,
  detailEndpoint,
  newsLabel,
}: CorridorLiveMapProps) {
  const isMobile = useMobileViewport();
  const mapHost = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);

  const [vessels, setVessels] = useState<VesselPosition[]>([]);
  const [fleetAnchor, setFleetAnchor] = useState<string | null>(null);
  const [aisConfigured, setAisConfigured] = useState(seedAisAvailable);
  const [aisAvailable, setAisAvailable] = useState(seedAisAvailable);
  const [aisLoading, setAisLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [motionPaused, setMotionPaused] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [footerOpen, setFooterOpen] = useState(false);
  const [activeCategories, setActiveCategories] = useState<Set<ShipCategory>>(
    () => new Set(ALL_SHIP_CATEGORIES)
  );
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [baselineMean, setBaselineMean] = useState(12);

  const aisRadiusKm = useMemo(() => aisRadiusKmForZone(zoneId), [zoneId]);

  const loadVessels = useCallback(() => {
    const q = new URLSearchParams({
      [zoneQuery]: zoneId,
      live: "1",
      radiusKm: String(aisRadiusKm),
    });

    setAisLoading(true);
    fetch(`/api/vessels?${q}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((j: FleetResponse & { aisConfigured?: boolean; reason?: string }) => {
        const filtered = filterVesselsWithinRadius(
          j.all ?? [],
          centerLat,
          centerLng,
          aisRadiusKm
        );
        setVessels(filtered);
        const configured = Boolean(j.aisConfigured) || seedAisAvailable;
        setAisConfigured(configured);
        setAisAvailable(configured && (Boolean(j.available) || filtered.length > 0));
        if (j.generatedAt) setFleetAnchor(j.generatedAt);
      })
      .catch(() => {
        setVessels([]);
        setAisAvailable(false);
      })
      .finally(() => setAisLoading(false));
  }, [zoneId, zoneQuery, centerLat, centerLng, aisRadiusKm, seedAisAvailable]);

  useEffect(() => {
    setVessels([]);
    setFleetAnchor(null);
    setPinnedId(null);
    setAisAvailable(seedAisAvailable);
    setAisConfigured(seedAisAvailable);
    setAisLoading(true);
  }, [zoneId, seedAisAvailable]);

  useVisibleInterval(loadVessels, VESSEL_MOTION.corridorPollMs);

  useEffect(() => {
    if (!detailEndpoint) return;
    let cancelled = false;
    fetch(detailEndpoint)
      .then((r) => r.json())
      .then(
        (payload: {
          reading?: { detail?: { trafficBaselineMean?: number } };
        }) => {
          if (cancelled) return;
          const mean = payload.reading?.detail?.trafficBaselineMean;
          if (typeof mean === "number") setBaselineMean(mean * 8);
        }
      )
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [detailEndpoint]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setLegendOpen(false);
    setFooterOpen(false);
  }, [isMobile]);

  const { liveVessels, anchorMs, nowMs } = useLiveVessels(vessels, fleetAnchor, {
    paused: motionPaused,
    enabled: vessels.length > 0,
  });

  const visibleLiveVessels = useMemo(
    () =>
      filterLiveVesselsWithinRadius(
        liveVessels,
        centerLat,
        centerLng,
        aisRadiusKm
      ),
    [liveVessels, centerLat, centerLng, aisRadiusKm]
  );

  const daily = useMemo(
    () => dailyCrossingCounts(vessels.length, baselineMean),
    [vessels.length, baselineMean]
  );

  const geo = useMemo(
    () => vesselsToGeoJson(visibleLiveVessels, activeCategories, anchorMs, nowMs, pinnedId),
    [visibleLiveVessels, activeCategories, anchorMs, nowMs, pinnedId]
  );

  const categoryFilter = useMemo((): FilterSpecification => {
    const cats = [...activeCategories];
    if (cats.length === 0) return ["==", ["get", "category"], ""] as FilterSpecification;
    return ["in", ["get", "category"], ["literal", cats]] as FilterSpecification;
  }, [activeCategories]);

  const pinnedVessel = useMemo(
    () => (pinnedId ? vessels.find((v) => v.id === pinnedId) ?? null : null),
    [pinnedId, vessels]
  );

  const mapConfig = useMemo(() => {
    const w = typeof window !== "undefined" ? window.innerWidth : 1024;
    const zoom = zoomForRadiusKm(centerLat, aisRadiusKm, w, isMobile ? 0.88 : 0.82);
    return {
      zoom,
      pitch: isMobile ? 0 : 48,
      bearing: isMobile ? 0 : -12,
      maxBounds: corridorBoundsForRadiusKm(centerLat, centerLng, aisRadiusKm),
    };
  }, [centerLat, centerLng, isMobile, aisRadiusKm]);

  const bindVesselInteraction = useCallback((map: MapLibreMap) => {
    const onPick = (e: {
      features?: import("maplibre-gl").MapGeoJSONFeature[];
    }) => {
      const f = e.features?.[0];
      if (!f) return;
      const props = f.properties as Record<string, string | number | boolean | null>;
      const id = String(props.id);
      setPinnedId((prev) => (prev === id ? null : id));
      popupRef.current?.remove();
    };
    map.on("click", "vessel-ships-pick", onPick);
    map.on("touchend", "vessel-ships-pick", onPick);
    map.on("mouseenter", "vessel-ships-pick", () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", "vessel-ships-pick", () => {
      map.getCanvas().style.cursor = "";
    });
  }, []);

  useEffect(() => {
    if (!mapHost.current) return;
    let cancelled = false;
    let resizeObs: ResizeObserver | null = null;

    (async () => {
      await import("maplibre-gl/dist/maplibre-gl.css");
      const maplibregl = (await import("maplibre-gl")).default;
      if (cancelled || !mapHost.current) return;

      mapRef.current?.remove();
      const map = new maplibregl.Map({
        container: mapHost.current,
        style: OSIRIS_MAP.darkStyle,
        center: [centerLng, centerLat],
        zoom: mapConfig.zoom,
        minZoom: Math.max(6, mapConfig.zoom - 2),
        maxZoom: Math.min(16, mapConfig.zoom + 4),
        maxBounds: mapConfig.maxBounds,
        pitch: mapConfig.pitch,
        bearing: mapConfig.bearing,
        attributionControl: false,
        cooperativeGestures: false,
      });

      map.on("error", (e) => {
        if (cancelled) return;
        const msg = String(e.error?.message ?? "");
        if (msg.includes("sprite") || msg.includes("glyphs") || msg.includes("style")) {
          map.setStyle(satelliteRasterStyle());
        }
      });

      map.addControl(
        new maplibregl.NavigationControl({ showCompass: !isMobile }),
        isMobile ? "top-right" : "bottom-right"
      );

      let interactionBound = false;

      const ensureLayers = async () => {
        if (cancelled || !map.isStyleLoaded()) return;
        if (map.getSource("ais-radius")) return;

        map.resize();

        map.addSource("ais-radius", {
          type: "geojson",
          data: circlePolygonGeoJson(centerLat, centerLng, aisRadiusKm),
        });

        map.addLayer({
          id: "ais-radius-fill",
          type: "fill",
          source: "ais-radius",
          paint: {
            "fill-color": isMobile
              ? "rgba(56, 189, 248, 0.045)"
              : "rgba(148, 163, 184, 0.03)",
            "fill-outline-color": isMobile
              ? "rgba(56, 189, 248, 0.16)"
              : "rgba(148, 163, 184, 0.12)",
          },
        });

        map.addLayer({
          id: "ais-radius-line",
          type: "line",
          source: "ais-radius",
          paint: {
            "line-color": isMobile
              ? "rgba(94, 234, 212, 0.32)"
              : "rgba(148, 163, 184, 0.18)",
            "line-width": isMobile ? 1.25 : 1,
            "line-dasharray": isMobile ? [2, 2] : [3, 3],
          },
        });

        map.addSource("vessel-ships", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addSource("vessel-focus", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });

        map.addLayer({
          id: "vessel-focus-ring",
          type: "circle",
          source: "vessel-focus",
          paint: {
            "circle-radius": isMobile ? 20 : 16,
            "circle-color": "transparent",
            "circle-stroke-color": "rgba(148, 163, 184, 0.45)",
            "circle-stroke-width": 1.25,
            "circle-opacity": 0.9,
          },
        });

        map.addLayer({
          id: "vessel-ships",
          type: "circle",
          source: "vessel-ships",
          paint: SHIP_DOT_CORRIDOR_PAINT,
        });

        map.addLayer({
          id: "vessel-ships-selected",
          type: "circle",
          source: "vessel-ships",
          filter: [
            "any",
            ["==", ["get", "pinned"], true],
            ["==", ["get", "selected"], true],
          ],
          paint: SHIP_DOT_CORRIDOR_SELECTED_PAINT,
        });

        map.addLayer({
          id: "vessel-ships-pick",
          type: "circle",
          source: "vessel-ships",
          paint: SHIP_CORRIDOR_PICK_PAINT,
        });

        for (const id of ["vessel-ships", "vessel-ships-selected", "vessel-ships-pick"]) {
          if (map.getLayer(id)) {
            try {
              map.moveLayer(id);
            } catch {
              /* style race */
            }
          }
        }

        if (!interactionBound) {
          bindVesselInteraction(map);
          interactionBound = true;
        }
        setMapReady(true);
      };

      map.on("load", ensureLayers);
      map.on("style.load", ensureLayers);
      if (map.loaded()) ensureLayers();

      if (mapHost.current && typeof ResizeObserver !== "undefined") {
        resizeObs = new ResizeObserver(() => {
          if (!cancelled) map.resize();
        });
        resizeObs.observe(mapHost.current);
      }

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      resizeObs?.disconnect();
      popupRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [
    zoneId,
    centerLat,
    centerLng,
    mapConfig.zoom,
    mapConfig.pitch,
    mapConfig.bearing,
    isMobile,
    bindVesselInteraction,
    aisRadiusKm,
  ]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const shipsSrc = map.getSource("vessel-ships") as import("maplibre-gl").GeoJSONSource | undefined;
    const focusSrc = map.getSource("vessel-focus") as import("maplibre-gl").GeoJSONSource | undefined;

    shipsSrc?.setData(geo.ships as never);

    if (pinnedId && focusSrc) {
      const ship = geo.ships.features.find((f) => f.properties?.id === pinnedId);
      focusSrc.setData(
        ship
          ? ({ type: "FeatureCollection", features: [ship] } as never)
          : ({ type: "FeatureCollection", features: [] } as never)
      );
    } else {
      focusSrc?.setData({ type: "FeatureCollection", features: [] } as never);
    }

    for (const layerId of ["vessel-ships", "vessel-ships-selected", "vessel-ships-pick"]) {
      if (map.getLayer(layerId)) map.setFilter(layerId, categoryFilter);
    }
  }, [geo, mapReady, categoryFilter, pinnedId]);

  const toggleCategory = (c: ShipCategory) => {
    setActiveCategories((prev) => {
      const next = new Set(prev);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next.size === 0 ? new Set([c]) : next;
    });
  };

  const counts = useMemo(() => {
    const m = Object.fromEntries(ALL_SHIP_CATEGORIES.map((c) => [c, 0])) as Record<
      ShipCategory,
      number
    >;
    for (const v of vessels) {
      const cat = (v.category ?? "other") as ShipCategory;
      m[cat]++;
    }
    return m;
  }, [vessels]);

  const statusLine = !aisConfigured
    ? "Offline"
    : aisLoading && vessels.length === 0
      ? "Scanning"
      : motionPaused
        ? "Paused"
        : aisAvailable
          ? "Live"
          : "Sparse";

  const liveCount = vessels.length;

  return (
    <div className="corridor-kpler fixed inset-0 z-[48] flex flex-col">
      <header className="corridor-kpler-top corridor-safe-top corridor-kpler-head">
        <div className="corridor-kpler-head-row">
          <div className="min-w-0 flex-1">
            <p className="corridor-kpler-eyebrow">Live corridor</p>
            <h1 className="corridor-kpler-title">{title}</h1>
            {subtitle && <p className="corridor-kpler-sub">{subtitle}</p>}
          </div>
          <button type="button" onClick={onBack} className="corridor-kpler-back">
            Globe
          </button>
        </div>

        <div className="corridor-kpler-meta">
          <span
            className={`corridor-kpler-status ${
              aisAvailable ? "is-live" : aisConfigured ? "is-scanning" : ""
            }`}
          >
            <span className="corridor-kpler-status-dot" aria-hidden />
            {statusLine}
          </span>
          <span className="corridor-kpler-ship-count">
            {liveCount} ship{liveCount === 1 ? "" : "s"} in view
          </span>
          <button
            type="button"
            onClick={() => setLegendOpen((o) => !o)}
            className="corridor-kpler-chip"
          >
            {legendOpen ? "Hide types" : "Ship types"}
          </button>
          <button
            type="button"
            onClick={() => setFooterOpen((o) => !o)}
            className="corridor-kpler-chip"
          >
            {footerOpen ? "Hide crossings" : "Crossings"}
          </button>
          <button
            type="button"
            onClick={() => setMotionPaused((p) => !p)}
            className="corridor-kpler-chip hidden md:inline-flex"
          >
            {motionPaused ? "Resume" : "Pause"}
          </button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <div
          ref={mapHost}
          className="corridor-kpler-map absolute inset-0 h-full w-full touch-pan-x touch-pan-y"
        />

        {!mapReady && (
          <div className="corridor-kpler-loading">
            <span>Loading map…</span>
          </div>
        )}

        {legendOpen && (
          <div className="corridor-kpler-legend pointer-events-auto">
            <ul className="corridor-kpler-legend-list">
              {LEGEND_ITEMS.map(({ category, label, color }) => {
                const on = activeCategories.has(category);
                return (
                  <li key={category}>
                    <button
                      type="button"
                      onClick={() => toggleCategory(category)}
                      className={`corridor-kpler-legend-btn ${on ? "" : "is-off"}`}
                    >
                      <ShipCategoryIcon category={category} size={13} />
                      <span>{label}</span>
                      <span className="corridor-kpler-legend-count" style={{ color }}>
                        {counts[category]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <VesselSidePanel
          open={Boolean(pinnedVessel)}
          vessel={pinnedVessel}
          onClose={() => setPinnedId(null)}
          variant="corridor"
        />

        <p className="corridor-kpler-time hidden md:block">{formatUtcBadge(now)}</p>
      </div>

      {footerOpen && (
        <footer className="corridor-kpler-footer corridor-safe-bottom">
          <p className="corridor-kpler-footer-label">Crossings · {dateRangeLabel(daily)}</p>
          <div className="corridor-kpler-crossings">
            {daily.map((day, i) => {
              const col = formatDayCol(day.date);
              const sel = selectedDay === i;
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedDay(sel ? null : i)}
                  className={`corridor-kpler-crossing ${sel ? "is-selected" : ""}`}
                >
                  <span className="corridor-kpler-crossing-day">{col.line1}</span>
                  <span className="corridor-kpler-crossing-date">{col.line2}</span>
                  <span className="corridor-kpler-crossing-n">{day.count}</span>
                </button>
              );
            })}
          </div>
          {newsLabel && (
            <p className="corridor-kpler-news hidden md:block">{newsLabel}</p>
          )}
        </footer>
      )}
    </div>
  );
}
