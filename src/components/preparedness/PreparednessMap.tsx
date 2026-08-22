"use client";

/**
 * PreparednessMap — MapLibre canvas for civilian epidemic preparedness.
 * Inherits Maritime/C2 patterns: 2D/3D toggle, imperative setData, layer visibility.
 *
 * Hospitals: clustered global sample from /data/hospitals.geojson (best-effort —
 * not every facility on Earth) plus scenario stress markers from the SEIR drill.
 */

import { useCallback, useEffect, useImperativeHandle, useRef } from "react";
import type { GeoJSONSource, MapLayerMouseEvent, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  GLOBAL_HOSPITAL_PAINT,
  HOSPITAL_CLUSTER_COUNT_LAYOUT,
  HOSPITAL_CLUSTER_COUNT_PAINT,
  HOSPITAL_CLUSTER_PAINT,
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

const SRC = {
  regions: "pp-regions",
  hospitals: "pp-hospitals",
  hospitalsGlobal: "pp-hospitals-global",
  supplies: "pp-supplies",
} as const;

const LYR = {
  regions: "pp-region-heat",
  hospitals: "pp-hospitals",
  hospitalsGlobal: "pp-hospitals-global",
  hospitalClusters: "pp-hospital-clusters",
  hospitalClusterCount: "pp-hospital-cluster-count",
  supplies: "pp-supplies",
} as const;

const HOSPITAL_LYRS = [
  LYR.hospitals,
  LYR.hospitalsGlobal,
  LYR.hospitalClusters,
  LYR.hospitalClusterCount,
] as const;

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

function setVis(map: MapLibreMap, lyrId: string, on: boolean) {
  if (!map.getLayer(lyrId)) return;
  try {
    map.setLayoutProperty(lyrId, "visibility", on ? "visible" : "none");
  } catch {
    /* ignore */
  }
}

function applyLayerVisibility(map: MapLibreMap, layers: Record<LayerId, boolean>) {
  setVis(map, LYR.regions, layers.incidence);
  setVis(map, LYR.supplies, layers.supplies);
  for (const id of HOSPITAL_LYRS) setVis(map, id, layers.hospitals);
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

        if (!map.getSource(SRC.regions)) {
          map.addSource(SRC.regions, { type: "geojson", data: EMPTY });
        }
        if (!map.getSource(SRC.supplies)) {
          map.addSource(SRC.supplies, { type: "geojson", data: EMPTY });
        }
        if (!map.getSource(SRC.hospitals)) {
          map.addSource(SRC.hospitals, { type: "geojson", data: EMPTY });
        }
        // Global hospital sample — MapLibre client clustering (not millions of raw points).
        if (!map.getSource(SRC.hospitalsGlobal)) {
          map.addSource(SRC.hospitalsGlobal, {
            type: "geojson",
            data: "/data/hospitals.geojson",
            cluster: true,
            clusterMaxZoom: 9,
            clusterRadius: 48,
          });
        }

        if (!map.getLayer(LYR.regions)) {
          map.addLayer({ id: LYR.regions, type: "circle", source: SRC.regions, paint: REGION_HEAT_PAINT });
        }
        if (!map.getLayer(LYR.supplies)) {
          map.addLayer({ id: LYR.supplies, type: "circle", source: SRC.supplies, paint: SUPPLY_PAINT });
        }
        if (!map.getLayer(LYR.hospitalClusters)) {
          map.addLayer({
            id: LYR.hospitalClusters,
            type: "circle",
            source: SRC.hospitalsGlobal,
            filter: ["has", "point_count"],
            paint: HOSPITAL_CLUSTER_PAINT,
          });
        }
        if (!map.getLayer(LYR.hospitalClusterCount)) {
          map.addLayer({
            id: LYR.hospitalClusterCount,
            type: "symbol",
            source: SRC.hospitalsGlobal,
            filter: ["has", "point_count"],
            layout: HOSPITAL_CLUSTER_COUNT_LAYOUT,
            paint: HOSPITAL_CLUSTER_COUNT_PAINT,
          });
        }
        if (!map.getLayer(LYR.hospitalsGlobal)) {
          map.addLayer({
            id: LYR.hospitalsGlobal,
            type: "circle",
            source: SRC.hospitalsGlobal,
            filter: ["!", ["has", "point_count"]],
            paint: GLOBAL_HOSPITAL_PAINT,
          });
        }
        // Scenario stress markers on top of global sample.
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
          const clusters = map.queryRenderedFeatures(e.point, { layers: [LYR.hospitalClusters] });
          if (clusters[0] && clusters[0].properties?.cluster_id != null) {
            const source = map.getSource(SRC.hospitalsGlobal) as GeoJSONSource & {
              getClusterExpansionZoom?: (
                clusterId: number,
                cb: (err: Error | null, zoom: number) => void
              ) => void;
            };
            const clusterId = Number(clusters[0].properties.cluster_id);
            const coords = (clusters[0].geometry as GeoJSON.Point).coordinates as [number, number];
            source.getClusterExpansionZoom?.(clusterId, (err, zoom) => {
              if (err) return;
              map.easeTo({ center: coords, zoom });
            });
            return;
          }

          const stress = map.queryRenderedFeatures(e.point, { layers: [LYR.hospitals] });
          if (stress[0]?.properties?.id) {
            onHospitalPick?.(String(stress[0].properties.id));
            return;
          }
          const global = map.queryRenderedFeatures(e.point, { layers: [LYR.hospitalsGlobal] });
          if (global[0]?.properties?.id) {
            onHospitalPick?.(String(global[0].properties.id));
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
