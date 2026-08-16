"use client";

/**
 * WargameMap — MapLibre rendering for the nuclear-wargame operational picture.
 *
 * Supports operator-selected 2D (mercator) and 3D (globe) projections.
 * In 3D mode, MapLibre auto-falls back to mercator past mid-zoom so street
 * tiles remain visible. React is never updated per animation frame.
 */

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import type {
  GeoJSONSource,
  MapLayerMouseEvent,
  Map as MapLibreMap,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  IMPACT_BURST_PAINT,
  IMPACT_MARK_PAINT,
  LAUNCHER_DOT_PAINT,
  LAUNCHER_GLOW_PAINT,
  MIRV_SPREAD_PAINT,
  MISSILE_HEAD_DOT_PAINT,
  MISSILE_HEAD_GLOW_PAINT,
  TRAJECTORY_GLOW_PAINT,
  TRAJECTORY_PLAN_PAINT,
  TRAJECTORY_TRAIL_PAINT,
  WARGAME_STYLE,
} from "@/lib/wargame/map-style";
import { LAUNCHERS } from "@/lib/wargame/launchers";
import { launchersToGeoJson, buildLiveSources } from "@/lib/wargame/map-features";
import type { Scenario } from "@/lib/wargame/types";
import type { WorldSnapshot } from "@/lib/wargame/world-state";
import type { MapViewMode } from "./ViewModeToggle";

const SRC = {
  launchers: "wg-launchers",
  plans: "wg-plans",
  trails: "wg-trails",
  heads: "wg-heads",
  mirv: "wg-mirv",
  bursts: "wg-bursts",
  marks: "wg-marks",
} as const;

const LYR = {
  launcherGlow: "wg-launcher-glow",
  launcherDot: "wg-launcher-dot",
  plan: "wg-plan-line",
  trailGlow: "wg-trail-glow",
  trail: "wg-trail",
  head: "wg-head-dot",
  headGlow: "wg-head-glow",
  mirv: "wg-mirv-dot",
  burst: "wg-burst",
  mark: "wg-mark-dot",
} as const;

export type WargameMapHandle = {
  renderSnapshot(scenario: Scenario, snapshot: WorldSnapshot): void;
  flyToLauncher(id: string): void;
};

type Props = {
  viewMode?: MapViewMode;
  onLauncherPick?: (id: string) => void;
  onMissilePick?: (id: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  handleRef?: React.Ref<WargameMapHandle>;
};

const EMPTY_FC = { type: "FeatureCollection", features: [] } as unknown;

/** Globe raster blanks past this zoom in MapLibre v5 — fall back to mercator. */
const GLOBE_MAX_ZOOM = 5.5;

type ProjectableMap = MapLibreMap & {
  setProjection?: (p: { type: string }) => void;
  getProjection?: () => { type?: string } | undefined;
  setSky?: (s: Record<string, unknown> | undefined) => void;
};

function applyViewProjection(map: ProjectableMap, viewMode: MapViewMode) {
  if (!map.setProjection) return;
  const want =
    viewMode === "2d"
      ? "mercator"
      : map.getZoom() < GLOBE_MAX_ZOOM
        ? "globe"
        : "mercator";
  const current = map.getProjection?.()?.type;
  if (current === want) return;
  try {
    map.setProjection({ type: want });
  } catch {
    return;
  }
  try {
    if (want === "globe") {
      map.setSky?.({
        "sky-color": "#02030a",
        "sky-horizon-blend": 0.5,
        "horizon-color": "#08111c",
        "horizon-fog-blend": 0.5,
        "fog-color": "#02030a",
        "fog-ground-blend": 0.85,
      });
    } else {
      map.setSky?.(undefined);
    }
  } catch {
    /* sky optional */
  }
}

export default function WargameMap({
  viewMode = "3d",
  onLauncherPick,
  onMissilePick,
  onMapClick,
  handleRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const viewModeRef = useRef<MapViewMode>(viewMode);
  viewModeRef.current = viewMode;

  const launcherGeoJson = useMemo(() => launchersToGeoJson(LAUNCHERS), []);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    (async () => {
      const mod = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      const maplibregl = mod.default;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: WARGAME_STYLE,
        center: [0, 20],
        zoom: 1.6,
        minZoom: 0.8,
        maxZoom: 18,
        pitch: 0,
        attributionControl: { compact: true },
        renderWorldCopies: false,
      });
      map.addControl(
        new maplibregl.NavigationControl({ visualizePitch: false, showCompass: true }),
        "top-left"
      );
      mapRef.current = map;

      const onStyleLoad = () => {
        applyViewProjection(map as ProjectableMap, viewModeRef.current);
        attachSources(map, launcherGeoJson);
        readyRef.current = true;
        try {
          map.resize();
        } catch {
          /* ignore */
        }
      };

      if (map.isStyleLoaded()) onStyleLoad();
      else map.once("load", onStyleLoad);

      const onZoom = () => applyViewProjection(map as ProjectableMap, viewModeRef.current);
      map.on("zoom", onZoom);
      map.on("zoomend", onZoom);
      (map as unknown as { __wgZoomSync?: () => void }).__wgZoomSync = onZoom;

      const ro = new ResizeObserver(() => {
        try {
          map.resize();
        } catch {
          /* ignore */
        }
      });
      if (containerRef.current) ro.observe(containerRef.current);
      (map as unknown as { __wgResizeObs?: ResizeObserver }).__wgResizeObs = ro;

      const setCursor = (c: string) => {
        map.getCanvas().style.cursor = c;
      };
      map.on("mouseenter", LYR.launcherDot, () => setCursor("pointer"));
      map.on("mouseleave", LYR.launcherDot, () => setCursor(""));
      map.on("mouseenter", LYR.head, () => setCursor("pointer"));
      map.on("mouseleave", LYR.head, () => setCursor(""));

      map.on("click", (e: MapLayerMouseEvent) => {
        const launcherHit = map.queryRenderedFeatures(e.point, {
          layers: [LYR.launcherDot, LYR.launcherGlow],
        });
        if (launcherHit.length > 0) {
          const props = launcherHit[0].properties as { id?: string } | null;
          if (props?.id) onLauncherPick?.(props.id);
          return;
        }
        const missileHit = map.queryRenderedFeatures(e.point, {
          layers: [LYR.head, LYR.headGlow],
        });
        if (missileHit.length > 0) {
          const props = missileHit[0].properties as { id?: string } | null;
          if (props?.id) onMissilePick?.(props.id);
          return;
        }
        onMapClick?.(e.lngLat.lat, e.lngLat.lng);
      });
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      const map = mapRef.current as
        | (MapLibreMap & {
            __wgResizeObs?: ResizeObserver;
            __wgZoomSync?: () => void;
          })
        | null;
      if (map?.__wgZoomSync) {
        map.off("zoom", map.__wgZoomSync);
        map.off("zoomend", map.__wgZoomSync);
      }
      map?.__wgResizeObs?.disconnect();
      map?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current as ProjectableMap | null;
    if (!map || !readyRef.current) return;
    applyViewProjection(map, viewMode);
    if (viewMode === "2d") {
      try {
        map.easeTo({ pitch: 0, bearing: 0, duration: 400 });
      } catch {
        /* ignore */
      }
    }
  }, [viewMode]);

  useEffect(() => {
    if (!readyRef.current) return;
    const src = mapRef.current?.getSource(SRC.launchers) as GeoJSONSource | undefined;
    src?.setData(launcherGeoJson as unknown as GeoJSON.GeoJSON);
  }, [launcherGeoJson]);

  const renderSnapshot = useCallback((scen: Scenario, snap: WorldSnapshot) => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const sources = buildLiveSources(scen, snap);
    const push = (id: string, data: unknown) => {
      const src = map.getSource(id) as GeoJSONSource | undefined;
      src?.setData(data as GeoJSON.GeoJSON);
    };
    push(SRC.plans, sources.plans);
    push(SRC.trails, sources.trails);
    push(SRC.heads, sources.heads);
    push(SRC.mirv, sources.mirv);
    push(SRC.bursts, sources.bursts);
    push(SRC.marks, sources.marks);
  }, []);

  const flyToLauncher = useCallback((id: string) => {
    const l = LAUNCHERS.find((x) => x.id === id);
    if (!l || !mapRef.current) return;
    const map = mapRef.current as ProjectableMap;
    const targetZoom = Math.max(map.getZoom(), 8.5);
    if (viewModeRef.current === "3d" && targetZoom >= GLOBE_MAX_ZOOM) {
      try {
        map.setProjection?.({ type: "mercator" });
        map.setSky?.(undefined);
      } catch {
        /* ignore */
      }
    }
    map.flyTo({
      center: [l.position.lng, l.position.lat],
      zoom: targetZoom,
      speed: 0.9,
      curve: 1.4,
      pitch: 0,
    });
  }, []);

  useImperativeHandle(handleRef, () => ({ renderSnapshot, flyToLauncher }), [
    renderSnapshot,
    flyToLauncher,
  ]);

  return (
    <div
      ref={containerRef}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
    />
  );
}

function attachSources(map: MapLibreMap, launcherGeoJson: unknown) {
  const addSrc = (id: string, data: unknown) => {
    if (map.getSource(id)) return;
    map.addSource(id, {
      type: "geojson",
      data: data as GeoJSON.GeoJSON,
    });
  };
  addSrc(SRC.launchers, launcherGeoJson);
  addSrc(SRC.plans, EMPTY_FC);
  addSrc(SRC.trails, EMPTY_FC);
  addSrc(SRC.heads, EMPTY_FC);
  addSrc(SRC.mirv, EMPTY_FC);
  addSrc(SRC.bursts, EMPTY_FC);
  addSrc(SRC.marks, EMPTY_FC);

  if (!map.getLayer(LYR.plan)) {
    map.addLayer({
      id: LYR.plan,
      type: "line",
      source: SRC.plans,
      paint: TRAJECTORY_PLAN_PAINT,
      layout: { "line-cap": "round", "line-join": "round" },
    });
  }
  if (!map.getLayer(LYR.trailGlow)) {
    map.addLayer({
      id: LYR.trailGlow,
      type: "line",
      source: SRC.trails,
      paint: TRAJECTORY_GLOW_PAINT,
      layout: { "line-cap": "round", "line-join": "round" },
    });
  }
  if (!map.getLayer(LYR.trail)) {
    map.addLayer({
      id: LYR.trail,
      type: "line",
      source: SRC.trails,
      paint: TRAJECTORY_TRAIL_PAINT,
      layout: { "line-cap": "round", "line-join": "round" },
    });
  }
  if (!map.getLayer(LYR.launcherGlow)) {
    map.addLayer({
      id: LYR.launcherGlow,
      type: "circle",
      source: SRC.launchers,
      paint: LAUNCHER_GLOW_PAINT,
    });
  }
  if (!map.getLayer(LYR.launcherDot)) {
    map.addLayer({
      id: LYR.launcherDot,
      type: "circle",
      source: SRC.launchers,
      paint: LAUNCHER_DOT_PAINT,
    });
  }
  if (!map.getLayer(LYR.mirv)) {
    map.addLayer({
      id: LYR.mirv,
      type: "circle",
      source: SRC.mirv,
      paint: MIRV_SPREAD_PAINT,
    });
  }
  if (!map.getLayer(LYR.mark)) {
    map.addLayer({
      id: LYR.mark,
      type: "circle",
      source: SRC.marks,
      paint: IMPACT_MARK_PAINT,
    });
  }
  if (!map.getLayer(LYR.burst)) {
    map.addLayer({
      id: LYR.burst,
      type: "circle",
      source: SRC.bursts,
      paint: IMPACT_BURST_PAINT,
    });
  }
  if (!map.getLayer(LYR.headGlow)) {
    map.addLayer({
      id: LYR.headGlow,
      type: "circle",
      source: SRC.heads,
      paint: MISSILE_HEAD_GLOW_PAINT,
    });
  }
  if (!map.getLayer(LYR.head)) {
    map.addLayer({
      id: LYR.head,
      type: "circle",
      source: SRC.heads,
      paint: MISSILE_HEAD_DOT_PAINT,
    });
  }
}
