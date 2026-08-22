"use client";

/**
 * PreparednessMap — MapLibre canvas for civilian epidemic preparedness.
 * Inherits Maritime/C2 patterns: 2D/3D toggle, imperative setData, layer visibility.
 */

import { useCallback, useEffect, useImperativeHandle, useRef } from "react";
import type { GeoJSONSource, MapLayerMouseEvent, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  HOSPITAL_PAINT,
  PREPAREDNESS_STYLE,
  REGION_HEAT_PAINT,
  SUPPLY_PAINT,
} from "@/lib/preparedness/map-style";
import { buildLiveSources } from "@/lib/preparedness/map-features";
import type { Scenario } from "@/lib/preparedness/types";
import type { WorldSnapshot } from "@/lib/preparedness/types";
import type { LayerId } from "./LayerRail";
import type { MapViewMode } from "./ViewModeToggle";

const SRC = { regions: "pp-regions", hospitals: "pp-hospitals", supplies: "pp-supplies" } as const;
const LYR = { regions: "pp-region-heat", hospitals: "pp-hospitals", supplies: "pp-supplies" } as const;

const LAYER_TO_LYR: Record<LayerId, string> = {
  incidence: LYR.regions,
  hospitals: LYR.hospitals,
  supplies: LYR.supplies,
};

const EMPTY = { type: "FeatureCollection", features: [] } as unknown as GeoJSON.GeoJSON;
const GLOBE_MAX_ZOOM = 5.5;

export type PreparednessMapHandle = {
  renderSnapshot(scenario: Scenario, snapshot: WorldSnapshot): void;
  flyToRegion(lng: number, lat: number): void;
};

type ProjectableMap = MapLibreMap & {
  setProjection?: (p: { type: string }) => void;
  getProjection?: () => { type?: string } | undefined;
  setSky?: (s: Record<string, unknown> | undefined) => void;
};

function applyViewProjection(map: ProjectableMap, viewMode: MapViewMode) {
  if (!map.setProjection) return;
  const want =
    viewMode === "2d" ? "mercator" : map.getZoom() < GLOBE_MAX_ZOOM ? "globe" : "mercator";
  if (map.getProjection?.()?.type === want) return;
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
    /* optional */
  }
}

function applyLayerVisibility(map: MapLibreMap, layers: Record<LayerId, boolean>) {
  for (const id of Object.keys(LAYER_TO_LYR) as LayerId[]) {
    const lyrId = LAYER_TO_LYR[id];
    if (!map.getLayer(lyrId)) continue;
    try {
      map.setLayoutProperty(lyrId, "visibility", layers[id] ? "visible" : "none");
    } catch {
      /* ignore */
    }
  }
}

type Props = {
  viewMode?: MapViewMode;
  layers?: Record<LayerId, boolean>;
  onRegionPick?: (id: string) => void;
  onHospitalPick?: (id: string) => void;
  handleRef?: React.Ref<PreparednessMapHandle>;
};

const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  incidence: true,
  hospitals: true,
  supplies: true,
};

export default function PreparednessMap({
  viewMode = "3d",
  layers = DEFAULT_LAYERS,
  onRegionPick,
  onHospitalPick,
  handleRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const viewModeRef = useRef(viewMode);
  const layersRef = useRef(layers);
  viewModeRef.current = viewMode;
  layersRef.current = layers;

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;

    (async () => {
      const mod = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      const maplibregl = mod.default;
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: PREPAREDNESS_STYLE,
        center: [10, 25],
        zoom: 1.5,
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
        for (const id of Object.values(SRC)) {
          if (!map.getSource(id)) {
            map.addSource(id, { type: "geojson", data: EMPTY });
          }
        }
        if (!map.getLayer(LYR.regions)) {
          map.addLayer({ id: LYR.regions, type: "circle", source: SRC.regions, paint: REGION_HEAT_PAINT });
        }
        if (!map.getLayer(LYR.supplies)) {
          map.addLayer({ id: LYR.supplies, type: "circle", source: SRC.supplies, paint: SUPPLY_PAINT });
        }
        if (!map.getLayer(LYR.hospitals)) {
          map.addLayer({ id: LYR.hospitals, type: "circle", source: SRC.hospitals, paint: HOSPITAL_PAINT });
        }
        applyLayerVisibility(map, layersRef.current);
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

      const ro = new ResizeObserver(() => {
        try {
          map.resize();
        } catch {
          /* ignore */
        }
      });
      ro.observe(containerRef.current);
      (map as unknown as { __ppRo?: ResizeObserver; __ppZoom?: () => void }).__ppRo = ro;
      (map as unknown as { __ppZoom?: () => void }).__ppZoom = onZoom;

      map.on("click", (e: MapLayerMouseEvent) => {
        const visibleHosp = layersRef.current.hospitals;
        const visibleInc = layersRef.current.incidence;
        if (visibleHosp) {
          const hosp = map.queryRenderedFeatures(e.point, { layers: [LYR.hospitals] });
          if (hosp[0]?.properties?.id) {
            onHospitalPick?.(String(hosp[0].properties.id));
            return;
          }
        }
        if (visibleInc) {
          const reg = map.queryRenderedFeatures(e.point, { layers: [LYR.regions] });
          if (reg[0]?.properties?.id) onRegionPick?.(String(reg[0].properties.id));
        }
      });
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      const map = mapRef.current as (MapLibreMap & { __ppRo?: ResizeObserver; __ppZoom?: () => void }) | null;
      if (map?.__ppZoom) {
        map.off("zoom", map.__ppZoom);
        map.off("zoomend", map.__ppZoom);
      }
      map?.__ppRo?.disconnect();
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
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    applyLayerVisibility(map, layers);
  }, [layers]);

  const renderSnapshot = useCallback((scenario: Scenario, snap: WorldSnapshot) => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const sources = buildLiveSources(scenario, snap);
    (map.getSource(SRC.regions) as GeoJSONSource | undefined)?.setData(sources.regions as GeoJSON.GeoJSON);
    (map.getSource(SRC.hospitals) as GeoJSONSource | undefined)?.setData(sources.hospitals as GeoJSON.GeoJSON);
    (map.getSource(SRC.supplies) as GeoJSONSource | undefined)?.setData(sources.supplies as GeoJSON.GeoJSON);
  }, []);

  const flyToRegion = useCallback((lng: number, lat: number) => {
    const map = mapRef.current as ProjectableMap | null;
    if (!map) return;
    const z = Math.max(map.getZoom(), 5);
    if (z >= GLOBE_MAX_ZOOM) {
      try {
        map.setProjection?.({ type: "mercator" });
        map.setSky?.(undefined);
      } catch {
        /* ignore */
      }
    }
    map.flyTo({ center: [lng, lat], zoom: Math.max(z, 5), speed: 0.9, pitch: 0 });
  }, []);

  useImperativeHandle(handleRef, () => ({ renderSnapshot, flyToRegion }), [renderSnapshot, flyToRegion]);

  return (
    <div ref={containerRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
  );
}
