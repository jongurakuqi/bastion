"use client";

/**
 * PreparednessMap — MapLibre canvas for civilian epidemic preparedness.
 * Inherits Maritime/C2 patterns: 2D/3D toggle, imperative setData, layer visibility.
 *
 * Hospitals: clustered global sample from /data/hospitals.geojson (best-effort —
 * not every facility on Earth) plus scenario stress markers from the SEIR drill.
 * Major cities: curated capitals/megacities with fly-to + in-city mobility metaphor.
 */

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { GeoJSONSource, MapLayerMouseEvent, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  CITY_HALO_PAINT,
  CITY_LABEL_LAYOUT,
  CITY_LABEL_PAINT,
  CITY_PAINT,
  GLOBAL_HOSPITAL_PAINT,
  HOSPITAL_CLUSTER_COUNT_LAYOUT,
  HOSPITAL_CLUSTER_COUNT_PAINT,
  HOSPITAL_CLUSTER_PAINT,
  HOSPITAL_PAINT,
  MOBILITY_HUB_PAINT,
  MOBILITY_LINE_PAINT,
  PREPAREDNESS_STYLE,
  REGION_HEAT_PAINT,
  SUPPLY_PAINT,
} from "@/lib/preparedness/map-style";
import {
  citiesToGeoJson,
  cityMobilityToGeoJson,
  hospitalsToGeoJson,
  regionsToGeoJson,
  suppliesToGeoJson,
} from "@/lib/preparedness/map-features";
import { getMajorCity } from "@/lib/preparedness/major-cities";
import type { Scenario } from "@/lib/preparedness/types";
import type { WorldSnapshot } from "@/lib/preparedness/types";
import type { LayerId } from "./LayerRail";
import type { MapViewMode } from "./ViewModeToggle";

const SRC = {
  regions: "pp-regions",
  hospitals: "pp-hospitals",
  hospitalsGlobal: "pp-hospitals-global",
  supplies: "pp-supplies",
  cities: "pp-cities",
  mobilityHubs: "pp-mobility-hubs",
  mobilityCorridors: "pp-mobility-corridors",
} as const;

const LYR = {
  regions: "pp-region-heat",
  hospitals: "pp-hospitals",
  hospitalsGlobal: "pp-hospitals-global",
  hospitalClusters: "pp-hospital-clusters",
  hospitalClusterCount: "pp-hospital-cluster-count",
  supplies: "pp-supplies",
  cityHalo: "pp-city-halo",
  cities: "pp-cities",
  cityLabels: "pp-city-labels",
  mobilityCorridors: "pp-mobility-corridors",
  mobilityHubs: "pp-mobility-hubs",
} as const;

const HOSPITAL_LYRS = [
  LYR.hospitals,
  LYR.hospitalsGlobal,
  LYR.hospitalClusters,
  LYR.hospitalClusterCount,
] as const;

const CITY_LYRS = [LYR.cityHalo, LYR.cities, LYR.cityLabels] as const;
const MOBILITY_LYRS = [LYR.mobilityCorridors, LYR.mobilityHubs] as const;

const EMPTY = { type: "FeatureCollection", features: [] } as unknown as GeoJSON.GeoJSON;
const GLOBE_MAX_ZOOM = 5.5;
const CITY_ZOOM = 11.2;

// MapLibre's line atlas stores every distinct dasharray and stops resolving new ones once
// full, so the flow animation cycles a fixed set of patterns instead of continuous offsets.
const MOBILITY_DASH_FRAMES: number[][] = Array.from({ length: 24 }, (_, i) => {
  const o = (i / 24) * 18;
  return [0, Math.max(0.05, o), 2.4, Math.max(0.05, 18 - o)];
});

export type PreparednessMapHandle = {
  renderSnapshot(scenario: Scenario, snapshot: WorldSnapshot): void;
  flyToRegion(lng: number, lat: number): void;
  flyToCity(id: string): void;
  clearCityFocus(): void;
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

function applyLayerVisibility(
  map: MapLibreMap,
  layers: Record<LayerId, boolean>,
  mobilityActive: boolean
) {
  setVis(map, LYR.regions, layers.incidence);
  setVis(map, LYR.supplies, layers.supplies);
  for (const id of HOSPITAL_LYRS) setVis(map, id, layers.hospitals);
  for (const id of CITY_LYRS) setVis(map, id, layers.cities);
  for (const id of MOBILITY_LYRS) setVis(map, id, layers.mobility && mobilityActive);
}

type Props = {
  viewMode?: MapViewMode;
  layers?: Record<LayerId, boolean>;
  focusedCityId?: string | null;
  onRegionPick?: (id: string) => void;
  onHospitalPick?: (id: string) => void;
  onCityPick?: (id: string) => void;
  handleRef?: React.Ref<PreparednessMapHandle>;
};

const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  incidence: true,
  hospitals: true,
  supplies: true,
  cities: true,
  mobility: true,
};

export default function PreparednessMap({
  viewMode = "3d",
  layers = DEFAULT_LAYERS,
  focusedCityId = null,
  onRegionPick,
  onHospitalPick,
  onCityPick,
  handleRef,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const readyRef = useRef(false);
  const viewModeRef = useRef(viewMode);
  const layersRef = useRef(layers);
  const focusedCityRef = useRef(focusedCityId);
  const onCityPickRef = useRef(onCityPick);
  const onRegionPickRef = useRef(onRegionPick);
  const onHospitalPickRef = useRef(onHospitalPick);
  const dashOffsetRef = useRef(0);
  const dashRafRef = useRef(0);
  useLayoutEffect(() => {
    viewModeRef.current = viewMode;
    layersRef.current = layers;
    focusedCityRef.current = focusedCityId;
    onCityPickRef.current = onCityPick;
    onRegionPickRef.current = onRegionPick;
    onHospitalPickRef.current = onHospitalPick;
  });

  const applyMobility = useCallback((cityId: string | null | undefined) => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const city = cityId ? getMajorCity(cityId) : undefined;
    const { hubs, corridors } = cityMobilityToGeoJson(city);
    (map.getSource(SRC.mobilityHubs) as GeoJSONSource | undefined)?.setData(hubs as GeoJSON.GeoJSON);
    (map.getSource(SRC.mobilityCorridors) as GeoJSONSource | undefined)?.setData(
      corridors as GeoJSON.GeoJSON
    );
    (map.getSource(SRC.cities) as GeoJSONSource | undefined)?.setData(
      citiesToGeoJson(cityId) as GeoJSON.GeoJSON
    );
    applyLayerVisibility(map, layersRef.current, Boolean(cityId));
  }, []);

  const ensureMercatorForCity = useCallback((map: ProjectableMap) => {
    try {
      map.setProjection?.({ type: "mercator" });
      map.setSky?.(undefined);
    } catch {
      /* ignore */
    }
  }, []);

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
        if (!map.getSource(SRC.cities)) {
          map.addSource(SRC.cities, {
            type: "geojson",
            data: citiesToGeoJson(focusedCityRef.current) as GeoJSON.GeoJSON,
          });
        }
        if (!map.getSource(SRC.mobilityHubs)) {
          map.addSource(SRC.mobilityHubs, { type: "geojson", data: EMPTY });
        }
        if (!map.getSource(SRC.mobilityCorridors)) {
          map.addSource(SRC.mobilityCorridors, { type: "geojson", data: EMPTY });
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
        if (!map.getLayer(LYR.hospitals)) {
          map.addLayer({ id: LYR.hospitals, type: "circle", source: SRC.hospitals, paint: HOSPITAL_PAINT });
        }

        // City hotspots under mobility so corridors draw on top at city zoom.
        if (!map.getLayer(LYR.cityHalo)) {
          map.addLayer({
            id: LYR.cityHalo,
            type: "circle",
            source: SRC.cities,
            paint: CITY_HALO_PAINT,
          });
        }
        if (!map.getLayer(LYR.cities)) {
          map.addLayer({
            id: LYR.cities,
            type: "circle",
            source: SRC.cities,
            paint: CITY_PAINT,
          });
        }
        if (!map.getLayer(LYR.cityLabels)) {
          map.addLayer({
            id: LYR.cityLabels,
            type: "symbol",
            source: SRC.cities,
            minzoom: 2.2,
            layout: CITY_LABEL_LAYOUT,
            paint: CITY_LABEL_PAINT,
          });
        }
        if (!map.getLayer(LYR.mobilityCorridors)) {
          map.addLayer({
            id: LYR.mobilityCorridors,
            type: "line",
            source: SRC.mobilityCorridors,
            minzoom: 8,
            paint: MOBILITY_LINE_PAINT,
            layout: { "line-cap": "round", "line-join": "round" },
          });
        }
        if (!map.getLayer(LYR.mobilityHubs)) {
          map.addLayer({
            id: LYR.mobilityHubs,
            type: "circle",
            source: SRC.mobilityHubs,
            minzoom: 8,
            paint: MOBILITY_HUB_PAINT,
          });
        }

        applyLayerVisibility(map, layersRef.current, Boolean(focusedCityRef.current));
        if (focusedCityRef.current) applyMobility(focusedCityRef.current);
        readyRef.current = true;
        try {
          map.resize();
        } catch {
          /* ignore */
        }
      };

      // "load" waits for every basemap tile and glyph, which leaves the sim layers missing
      // for a long time on slow links; "style.load" is earlier but can fire before this
      // listener is attached, so whichever arrives first initializes.
      let initialized = false;
      const init = () => {
        if (initialized) return;
        initialized = true;
        onStyleLoad();
      };
      map.once("style.load", init);
      map.once("load", () => {
        init();
        // A projection set during style.load is reset once loading completes.
        applyViewProjection(map as ProjectableMap, viewModeRef.current);
      });
      if (map.isStyleLoaded()) init();

      const onZoom = () => applyViewProjection(map as ProjectableMap, viewModeRef.current);
      map.on("zoom", onZoom);
      map.on("zoomend", onZoom);

      // Dashed-line flow + city halo pulse — obvious motion when city-focused / layers on.
      let lastDashFrame = -1;
      const tickDash = (tMs: number) => {
        dashOffsetRef.current = (dashOffsetRef.current + 1.35) % 18;
        const o = dashOffsetRef.current;
        const mapReady = Boolean(map.getLayer(LYR.mobilityCorridors));
        const cityFocused = Boolean(focusedCityRef.current);
        const layersOn = layersRef.current;

        const dashFrame = Math.floor((o / 18) * MOBILITY_DASH_FRAMES.length);
        if (mapReady && cityFocused && layersOn.mobility && dashFrame !== lastDashFrame) {
          lastDashFrame = dashFrame;
          try {
            map.setPaintProperty(
              LYR.mobilityCorridors,
              "line-dasharray",
              MOBILITY_DASH_FRAMES[dashFrame]!
            );
          } catch {
            /* ignore */
          }
        }

        // Pulsing city halos (always-on soft breath so the map never feels static).
        if (map.getLayer(LYR.cityHalo) && layersOn.cities) {
          const pulse = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(tMs * 0.0042));
          const focusBoost = cityFocused ? 0.12 : 0;
          try {
            map.setPaintProperty(LYR.cityHalo, "circle-opacity", pulse + focusBoost);
          } catch {
            /* ignore */
          }
        }

        if (map.getLayer(LYR.mobilityHubs) && cityFocused && layersOn.mobility) {
          const hubPulse = 0.75 + 0.2 * (0.5 + 0.5 * Math.sin(tMs * 0.0055));
          try {
            map.setPaintProperty(LYR.mobilityHubs, "circle-opacity", hubPulse);
          } catch {
            /* ignore */
          }
        }

        dashRafRef.current = requestAnimationFrame(tickDash);
      };
      dashRafRef.current = requestAnimationFrame(tickDash);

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
        const visibleCities = layersRef.current.cities;

        if (visibleCities) {
          const cityHit = map.queryRenderedFeatures(e.point, {
            layers: [LYR.cities, LYR.cityHalo].filter((id) => map.getLayer(id)),
          });
          if (cityHit[0]?.properties?.id) {
            onCityPickRef.current?.(String(cityHit[0].properties.id));
            return;
          }
        }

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
            onHospitalPickRef.current?.(String(stress[0].properties.id));
            return;
          }
          const global = map.queryRenderedFeatures(e.point, { layers: [LYR.hospitalsGlobal] });
          if (global[0]?.properties?.id) {
            onHospitalPickRef.current?.(String(global[0].properties.id));
            return;
          }
        }
        if (visibleInc) {
          const reg = map.queryRenderedFeatures(e.point, { layers: [LYR.regions] });
          if (reg[0]?.properties?.id) onRegionPickRef.current?.(String(reg[0].properties.id));
        }
      });

      map.on("mouseenter", LYR.cities, () => {
        map.getCanvas().style.cursor = "pointer";
      });
      map.on("mouseleave", LYR.cities, () => {
        map.getCanvas().style.cursor = "";
      });
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      if (dashRafRef.current) cancelAnimationFrame(dashRafRef.current);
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
    applyLayerVisibility(map, layers, Boolean(focusedCityId));
  }, [layers, focusedCityId]);

  useEffect(() => {
    if (!readyRef.current) return;
    applyMobility(focusedCityId);
  }, [focusedCityId, applyMobility]);

  const lastUploadRef = useRef<{
    map: MapLibreMap;
    scenario: Scenario;
    regions: WorldSnapshot["regions"];
  } | null>(null);

  const renderSnapshot = useCallback((scenario: Scenario, snap: WorldSnapshot) => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    // snapshotAt reuses the same arrays until the sim takes another step, so identity
    // tells us whether the GeoJSON would change; setData re-serializes to the worker.
    const last = lastUploadRef.current;
    const sameTarget = last?.map === map && last.scenario === scenario;
    if (sameTarget && last.regions === snap.regions) return;

    (map.getSource(SRC.regions) as GeoJSONSource | undefined)?.setData(
      regionsToGeoJson(scenario, snap) as GeoJSON.GeoJSON
    );
    (map.getSource(SRC.hospitals) as GeoJSONSource | undefined)?.setData(
      hospitalsToGeoJson(scenario, snap) as GeoJSON.GeoJSON
    );
    if (!sameTarget) {
      (map.getSource(SRC.supplies) as GeoJSONSource | undefined)?.setData(
        suppliesToGeoJson(scenario) as GeoJSON.GeoJSON
      );
    }
    lastUploadRef.current = { map, scenario, regions: snap.regions };
  }, []);

  const flyToRegion = useCallback((lng: number, lat: number) => {
    const map = mapRef.current as ProjectableMap | null;
    if (!map) return;
    const z = Math.max(map.getZoom(), 5);
    if (z >= GLOBE_MAX_ZOOM) ensureMercatorForCity(map);
    map.flyTo({ center: [lng, lat], zoom: Math.max(z, 5), speed: 0.9, pitch: 0 });
  }, [ensureMercatorForCity]);

  const flyToCity = useCallback(
    (id: string) => {
      const map = mapRef.current as ProjectableMap | null;
      const city = getMajorCity(id);
      if (!map || !city) return;
      ensureMercatorForCity(map);
      applyMobility(id);
      map.flyTo({
        center: [city.position.lng, city.position.lat],
        zoom: CITY_ZOOM,
        speed: 0.85,
        curve: 1.4,
        pitch: viewModeRef.current === "3d" ? 48 : 0,
        bearing: viewModeRef.current === "3d" ? 12 : 0,
        essential: true,
      });
    },
    [applyMobility, ensureMercatorForCity]
  );

  const clearCityFocus = useCallback(() => {
    applyMobility(null);
  }, [applyMobility]);

  useImperativeHandle(
    handleRef,
    () => ({ renderSnapshot, flyToRegion, flyToCity, clearCityFocus }),
    [renderSnapshot, flyToRegion, flyToCity, clearCityFocus]
  );

  return (
    <div ref={containerRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
  );
}
