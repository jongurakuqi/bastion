"use client";

/**
 * PreparednessMap — MapLibre canvas for civilian epidemic preparedness.
 * Inherits Maritime/C2 patterns: 2D/3D toggle, imperative setData, layer visibility.
 *
 * Hospitals: the global sample from /data/hospitals.geojson (best-effort — not every
 * facility on Earth) is clustered in a Web Worker and drawn as GPU instances
 * (HospitalClusterLayer); scenario stress markers from the SEIR drill stay MapLibre circles.
 * Major cities: curated capitals/megacities with fly-to + in-city mobility metaphor.
 *
 * Camera: MapCamera owns input and flights. Nothing here sets React state per frame.
 */

import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { ExpressionSpecification, GeoJSONSource, MapLayerMouseEvent, Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import {
  CITY_HALO_PAINT,
  CITY_LABEL_LAYOUT,
  CITY_LABEL_PAINT,
  CITY_PAINT,
  HOSPITAL_PAINT,
  MOBILITY_HUB_PAINT,
  MOBILITY_LINE_PAINT,
  PREPAREDNESS_STYLE,
  REGION_HEAT_PAINT,
  REGION_LABEL_LAYOUT,
  REGION_LABEL_PAINT,
  SUPPLY_PAINT,
} from "@/lib/preparedness/map-style";
import {
  citiesToGeoJson,
  cityMobilityToGeoJson,
  hospitalsToGeoJson,
  regionsToGeoJson,
  suppliesToGeoJson,
} from "@/lib/preparedness/map-features";
import {
  cityArrivalZoom,
  cityCenter,
  cityCovers,
  findNearestCity,
  formatCityPop,
  getMajorCity,
} from "@/lib/preparedness/major-cities";
import { StreetCrowdLayer } from "./StreetCrowdLayer";
import { HologramCityLayer } from "./HologramCityLayer";
import { PopulationLayer } from "./PopulationLayer";
import { mountRenderHud } from "./RenderHud";
import type { BuildingState, PersonGlance } from "@/lib/hologram/city-engine";
import { applyCityStyle } from "@/lib/preparedness/map-style";
import { subscribePrefs } from "@/lib/ui/prefs";
import { GeoRuntime, loadCountryMeta } from "@/lib/geo/geo-runtime";
import { hitLayerFor } from "@/lib/geo/geo-style";
import { HospitalClusterLayer, type ClusterHit } from "./HospitalClusterLayer";
import { MAX_PITCH, MapCamera, type FlyTarget, type Hotspot } from "./map-camera";
import type { Scenario } from "@/lib/preparedness/types";
import type { WorldSnapshot } from "@/lib/preparedness/types";
import type { LayerId } from "./LayerRail";
import type { MapViewMode } from "./ViewModeToggle";
import GibsCompare from "./GibsCompare";
import { registerGibsProtocol, syncGibsLayer, syncSatelliteBasemap, type GibsMapView } from "@/lib/gibs/map-layer";
import { DEFAULT_HYPERION_LAYERS, type HyperionLayerId, type VesselRow } from "@/lib/hyperion/catalog";
import { HYPERION_PLACE_LAYERS, HYPERION_SHIP_LAYERS, syncHyperionLayers } from "@/lib/hyperion/map-layers";
import { syncOpticalLayer, type OpticalMapView } from "@/lib/satellite/optical-map";

const SRC = {
  regions: "pp-regions",
  hospitals: "pp-hospitals",
  supplies: "pp-supplies",
  cities: "pp-cities",
  mobilityHubs: "pp-mobility-hubs",
  mobilityCorridors: "pp-mobility-corridors",
  blockers: "pp-cluster-blockers",
} as const;

const LYR = {
  regions: "pp-region-heat",
  hospitals: "pp-hospitals",
  supplies: "pp-supplies",
  cityHalo: "pp-city-halo",
  cities: "pp-cities",
  regionLabels: "pp-region-labels",
  cityLabels: "pp-city-labels",
  mobilityCorridors: "pp-mobility-corridors",
  mobilityHubs: "pp-mobility-hubs",
  blockers: "pp-cluster-blockers",
  cityBlockers: "pp-city-blockers",
  regionBlockers: "pp-region-blockers",
  hospitalBlockers: "pp-hospital-blockers",
  supplyBlockers: "pp-supply-blockers",
} as const;

const CITY_LYRS = [LYR.cityHalo, LYR.cities, LYR.cityLabels, LYR.cityBlockers] as const;
const MOBILITY_LYRS = [LYR.mobilityCorridors, LYR.mobilityHubs] as const;

const EMPTY = { type: "FeatureCollection", features: [] } as unknown as GeoJSON.GeoJSON;

/**
 * 3D mode is a globe that melts into the flat map between these zooms, driven by the
 * style itself on the GPU. The old hard switch re-projected every tile mid-zoom.
 */
const GLOBE_FADE_FROM = 5;
const GLOBE_FADE_TO = 7.5;

export type PreparednessMapHandle = {
  renderSnapshot(scenario: Scenario, snapshot: WorldSnapshot): void;
  flyToRegion(lng: number, lat: number, zoom?: number): void;
  flyToCity(id: string): void;
  flyTo(target: FlyTarget): void;
  clearCityFocus(): void;
  clearSelection(): void;
  selectCountry(iso: string | null): void;
  /** Drops the selected hologram building (closes its card). */
  clearBuilding(): void;
  /** Follow one street agent through the camera controller, or stop. */
  followPerson(id: string | null): void;
  camera(): MapCamera | null;
  project(lng: number, lat: number): { x: number; y: number } | null;
  captureView(): string | null;
};

function applyProjection(map: MapLibreMap, mode: MapViewMode) {
  try {
    if (mode === "2d") {
      map.setProjection({ type: "mercator" });
      map.setSky(undefined as never);
      return;
    }
    map.setProjection({
      type: [
        "interpolate",
        ["linear"],
        ["zoom"],
        GLOBE_FADE_FROM,
        "vertical-perspective",
        GLOBE_FADE_TO,
        "mercator",
      ] as never,
    });
    map.setSky({
      // Thin teal rim light around the limb, fading to black space.
      "sky-color": "#0b2f3a",
      "sky-horizon-blend": 0.45,
      "horizon-color": "#38d9c4",
      "horizon-fog-blend": 0.22,
      "fog-color": "#0a2a35",
      "fog-ground-blend": 0.9,
      "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, GLOBE_FADE_FROM, 1, GLOBE_FADE_TO, 0] as never,
    });
  } catch {
    /* projection is optional; the flat map still works */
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
  mobilityActive: boolean,
  clusters: HospitalClusterLayer | null
) {
  setVis(map, LYR.regions, layers.incidence);
  setVis(map, LYR.regionLabels, layers.incidence);
  setVis(map, LYR.regionBlockers, layers.incidence);
  setVis(map, LYR.supplies, layers.supplies);
  setVis(map, LYR.supplyBlockers, layers.supplies);
  setVis(map, LYR.hospitals, layers.hospitals);
  setVis(map, LYR.hospitalBlockers, layers.hospitals);
  clusters?.setEnabled(layers.hospitals);
  for (const id of CITY_LYRS) setVis(map, id, layers.cities);
  for (const id of MOBILITY_LYRS) setVis(map, id, layers.mobility && mobilityActive);
}

type Props = {
  viewMode?: MapViewMode;
  layers?: Record<LayerId, boolean>;
  focusedCityId?: string | null;
  selectedRegionId?: string | null;
  selectedHospitalId?: string | null;
  /** Fired once the data layers exist, so the owner can push the first snapshot. */
  onReady?: () => void;
  /** Fired once, when the camera controller exists. */
  onCamera?: (camera: MapCamera) => void;
  onRegionPick?: (id: string) => void;
  onHospitalPick?: (id: string) => void;
  onCityPick?: (id: string) => void;
  onDeselect?: () => void;
  onHotspot?: (h: Hotspot, rank: number, total: number) => void;
  onNotice?: (text: string) => void;
  /** A country was selected on the map (iso code) or the selection was cleared. */
  onCountryPick?: (iso: string | null) => void;
  /** A hologram building was clicked (numbers refresh about once a second) or deselected (null). */
  onBuildingPick?: (b: BuildingState | null) => void;
  /** A person on the street was clicked, or the click missed every person. */
  onPersonPick?: (p: PersonGlance | null) => void;
  /** Regions ranked by outbreak growth, computed on demand (button / F key), never per frame. */
  getHotspots?: () => Hotspot[];
  handleRef?: React.Ref<PreparednessMapHandle>;
  /** Near-live GIBS raster for Satellite mode on the 2D map. Null hides it. */
  imagery?: GibsMapView | null;
  compareDate?: string | null;
  compareSplit?: number;
  satellite?: boolean;
  hyperionLayers?: Record<HyperionLayerId, boolean>;
  vessels?: VesselRow[];
  optical?: OpticalMapView | null;
  onPlacePick?: (id: string) => void;
  onVesselPick?: (id: string) => void;
};

const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  incidence: true,
  hospitals: true,
  supplies: true,
  cities: true,
  mobility: true,
};

type Picked = {
  kind: "city" | "region" | "hospital" | "supply" | "cluster" | "sample";
  id?: string;
  lng: number;
  lat: number;
  radius: number;
  title: string;
  sub: string;
  hit?: ClusterHit;
};

function PreparednessMap({
  viewMode = "2d",
  layers = DEFAULT_LAYERS,
  focusedCityId = null,
  selectedRegionId = null,
  selectedHospitalId = null,
  onReady,
  onCamera,
  onRegionPick,
  onHospitalPick,
  onCityPick,
  onDeselect,
  onHotspot,
  onNotice,
  onCountryPick,
  onBuildingPick,
  onPersonPick,
  getHotspots,
  handleRef,
  imagery = null,
  compareDate = null,
  compareSplit = 0.5,
  satellite = false,
  hyperionLayers = DEFAULT_HYPERION_LAYERS,
  vessels = [],
  optical = null,
  onPlacePick,
  onVesselPick,
}: Props) {
  const satelliteRef = useRef(satellite);
  const hyperionLayersRef = useRef(hyperionLayers);
  const vesselsRef = useRef(vessels);
  const opticalRef = useRef(optical);
  const imageryRef = useRef(imagery);
  const onPlacePickRef = useRef(onPlacePick);
  const onVesselPickRef = useRef(onVesselPick);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const creditRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const cameraRef = useRef<MapCamera | null>(null);
  const clusterRef = useRef<HospitalClusterLayer | null>(null);
  const clusterSelRef = useRef(false);
  const readyRef = useRef(false);
  const viewModeRef = useRef(viewMode);
  useEffect(() => {
    satelliteRef.current = satellite;
    hyperionLayersRef.current = hyperionLayers;
    vesselsRef.current = vessels;
    opticalRef.current = optical;
    imageryRef.current = imagery;
    onPlacePickRef.current = onPlacePick;
    onVesselPickRef.current = onVesselPick;
  }, [satellite, imagery, hyperionLayers, vessels, optical, onPlacePick, onVesselPick]);
  const layersRef = useRef(layers);
  const focusedCityRef = useRef(focusedCityId);
  const onReadyRef = useRef(onReady);
  const onCameraRef = useRef(onCamera);
  const onCityPickRef = useRef(onCityPick);
  const onRegionPickRef = useRef(onRegionPick);
  const onHospitalPickRef = useRef(onHospitalPick);
  const onDeselectRef = useRef(onDeselect);
  const onHotspotRef = useRef(onHotspot);
  const onNoticeRef = useRef(onNotice);
  const onCountryPickRef = useRef(onCountryPick);
  const onBuildingPickRef = useRef(onBuildingPick);
  const onPersonPickRef = useRef(onPersonPick);
  const holoRef = useRef<HologramCityLayer | null>(null);
  const geoRef = useRef<GeoRuntime | null>(null);
  const getHotspotsRef = useRef(getHotspots);
  /** Latest world state waiting to be drawn. Newer steps replace older ones. */
  const pendingUploadRef = useRef<{ scenario: Scenario; snap: WorldSnapshot } | null>(null);
  const flushUploadRef = useRef<() => void>(() => {});
  const seededRef = useRef(false);
  const lastUploadRef = useRef<{
    map: MapLibreMap;
    scenario: Scenario;
    regions: WorldSnapshot["regions"];
    snap: WorldSnapshot;
  } | null>(null);
  useLayoutEffect(() => {
    viewModeRef.current = viewMode;
    layersRef.current = layers;
    focusedCityRef.current = focusedCityId;
    onReadyRef.current = onReady;
    onCameraRef.current = onCamera;
    onCityPickRef.current = onCityPick;
    onRegionPickRef.current = onRegionPick;
    onHospitalPickRef.current = onHospitalPick;
    onDeselectRef.current = onDeselect;
    onHotspotRef.current = onHotspot;
    onNoticeRef.current = onNotice;
    onCountryPickRef.current = onCountryPick;
    onBuildingPickRef.current = onBuildingPick;
    onPersonPickRef.current = onPersonPick;
    getHotspotsRef.current = getHotspots;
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
    applyLayerVisibility(map, layersRef.current, Boolean(cityId), clusterRef.current);
  }, []);

  /** Drops the highlighted cluster ring. Touches refs only, so it is safe to call from any handler. */
  const clearSelection = useCallback(() => {
    clusterSelRef.current = false;
    clusterRef.current?.setRing("select", 0, 0, null);
    geoRef.current?.select(null);
    holoRef.current?.clearSelection();
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;
    let cancelled = false;
    const cleanups: (() => void)[] = [];

    (async () => {
      const mod = await import("maplibre-gl");
      if (cancelled || !containerRef.current) return;
      const maplibregl = mod.default;
      registerGibsProtocol((name, load) => {
        mod.addProtocol(name, async (params) => load({ url: params.url }));
      });
      // Chrome keeps a single worker, so country outlines and the outbreak share
      // one queue. A second worker lets the dots parse while the basemap does.
      mod.setWorkerCount?.(2);
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: PREPAREDNESS_STYLE,
        center: [10, 22],
        zoom: 1.6,
        minZoom: 1,
        maxZoom: 18,
        maxPitch: MAX_PITCH,
        pitch: 0,
        attributionControl: { compact: true },
        canvasContextAttributes: { preserveDrawingBuffer: true },
        renderWorldCopies: false,
        // Keep parent tiles while the next zoom level streams in, so a fast
        // zoom never shows a hole or a frozen frame at the centre.
        maxTileCacheZoomLevels: 8,
        // The camera owns these two (map-camera.ts).
        doubleClickZoom: false,
        keyboard: false,
      });
      mapRef.current = map;
      setMapInstance(map);

      const camera = new MapCamera(map);
      cameraRef.current = camera;
      camera.getMode = () => viewModeRef.current;
      camera.hotspots = () => getHotspotsRef.current?.() ?? [];
      camera.onHotspot = (h, rank, total) => onHotspotRef.current?.(h, rank, total);
      camera.onNotice = (text) => onNoticeRef.current?.(text);
      camera.onDeselect = () => {
        clearSelection();
        onDeselectRef.current?.();
      };
      camera.settleHome();
      onCameraRef.current?.(camera);

      // Profiling hook: /console?debug exposes the map so perf scripts can probe it.
      if (new URLSearchParams(window.location.search).has("debug")) {
        const w = window as unknown as Record<string, unknown>;
        w.__map = map;
        w.__cam = camera;
      }

      const cluster = new HospitalClusterLayer();
      clusterRef.current = cluster;
      if (new URLSearchParams(window.location.search).has("debug")) {
        (window as unknown as Record<string, unknown>).__cluster = cluster;
      }

      let homed = false;
      const onStyleLoad = () => {
        applyProjection(map, viewModeRef.current);
        syncGibsLayer(map, imageryRef.current);
        syncSatelliteBasemap(map, satelliteRef.current, Boolean(imageryRef.current));
        syncHyperionLayers(map, satelliteRef.current, hyperionLayersRef.current, vesselsRef.current);
        syncOpticalLayer(map, opticalRef.current);
        if (!homed) {
          homed = true;
          camera.settleHome();
        }

        if (!map.getSource(SRC.regions)) {
          map.addSource(SRC.regions, { type: "geojson", data: EMPTY, promoteId: "id" });
        }
        if (!map.getSource(SRC.supplies)) {
          map.addSource(SRC.supplies, { type: "geojson", data: EMPTY, promoteId: "id" });
        }
        if (!map.getSource(SRC.hospitals)) {
          map.addSource(SRC.hospitals, { type: "geojson", data: EMPTY, promoteId: "id" });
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
        if (!map.getLayer(LYR.regions)) {
          map.addLayer({ id: LYR.regions, type: "circle", source: SRC.regions, paint: REGION_HEAT_PAINT });
        }
        if (!map.getLayer(LYR.supplies)) {
          map.addLayer({ id: LYR.supplies, type: "circle", source: SRC.supplies, paint: SUPPLY_PAINT });
        }
        if (!map.getLayer(LYR.hospitals)) {
          map.addLayer({ id: LYR.hospitals, type: "circle", source: SRC.hospitals, paint: HOSPITAL_PAINT });
        }
        // Global hospital sample: worker clusters, GPU instances. Sits under the stress markers.
        if (!map.getLayer(cluster.id)) map.addLayer(cluster, LYR.hospitals);

        // Population dots for the globe and the middle distance. The hologram replaces them in the city.
        if (!map.getLayer("pp-population")) {
          const pop = new PopulationLayer(camera, () => {
            const last = lastUploadRef.current;
            const time = last?.snap.time ?? 0;
            const distancing = last?.snap.policy.distancing ?? 0;
            const travel = last?.snap.policy.travelReduction ?? 0;
            const beta = last?.scenario.beta ?? 0.3;
            const day = Math.floor(time / 86400);
            const regions = last?.scenario.regions ?? [];
            const arrivals = (last?.scenario.seeds ?? []).flatMap((s) => {
              if (day < s.day) return [];
              const region = regions.find((r) => r.id === s.regionId);
              if (!region) return [];
              return [{ id: s.id, lng: region.position.lng, lat: region.position.lat, people: s.initialExposed }];
            });
            return {
              hour: ((time / 3600) % 24 + 24) % 24,
              weekend: day % 7 === 5 || day % 7 === 6,
              schoolClosed: last?.snap.policy.schoolClosed ?? false,
              severity: Math.max(0, Math.min(1, beta / 0.8)),
              mobility: Math.max(0, (1 - distancing) * (1 - travel)),
              arrivals,
            };
          });
          map.addLayer(pop);
          const timer = window.setInterval(() => pop.pump(), 400);
          cleanups.push(() => window.clearInterval(timer));
        }

        // Hologram city: real OpenStreetMap geometry once the camera is down at city scale.
        // Sits under the stress markers, which have faded out by then.
        if (!map.getLayer("pp-hologram-city")) {
          const holo = new HologramCityLayer({
            world: () => {
              const last = lastUploadRef.current;
              return last ? { scenario: last.scenario, snap: last.snap } : null;
            },
            onSelect: (b) => onBuildingPickRef.current?.(b),
            onPerson: (p) => onPersonPickRef.current?.(p),
            onTrack: (lng, lat) => cameraRef.current?.lookAt(lng, lat),
            container: map.getContainer(),
            clockSec: () => lastUploadRef.current?.snap.time ?? 0,
          });
          holoRef.current = holo;
          map.addLayer(holo, LYR.regions);
          if (new URLSearchParams(window.location.search).has("debug")) {
            (window as unknown as Record<string, unknown>).__holo = holo;
          }
        }
        applyCityStyle(map);
        cleanups.push(mountRenderHud(camera, () => holoRef.current));

        // Night shadow, 1:10m geometry on demand, country hover and selection.
        if (!geoRef.current) {
          geoRef.current = new GeoRuntime(map, {
            consumed: () => performance.now() - camera.clickConsumedAt < 80,
            onSelect: (iso) => onCountryPickRef.current?.(iso),
          });
          cleanups.push(() => geoRef.current?.dispose());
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
        // Labels last, so no bubble layer is ever drawn over a name.
        if (!map.getLayer(LYR.regionLabels)) {
          map.addLayer({
            id: LYR.regionLabels,
            type: "symbol",
            source: SRC.regions,
            minzoom: 2.8,
            maxzoom: 10,
            layout: REGION_LABEL_LAYOUT,
            paint: REGION_LABEL_PAINT,
          });
        }
        if (!map.getLayer(LYR.cityLabels)) {
          map.addLayer({
            id: LYR.cityLabels,
            type: "symbol",
            source: SRC.cities,
            minzoom: 4.2,
            layout: CITY_LABEL_LAYOUT,
            paint: CITY_LABEL_PAINT,
          });
        }
        // Invisible obstacles sized like each bubble, above every label layer: the label placer
        // treats them as taken space, so a name is never laid under a bubble.
        if (!map.hasImage("pp-blocker")) {
          map.addImage("pp-blocker", { width: 64, height: 64, data: new Uint8Array(64 * 64 * 4) });
        }
        if (!map.getSource(SRC.blockers)) {
          map.addSource(SRC.blockers, { type: "geojson", data: EMPTY });
        }
        if (!map.getLayer(LYR.blockers)) {
          map.addLayer({
            id: LYR.blockers,
            type: "symbol",
            source: SRC.blockers,
            layout: {
              "icon-image": "pp-blocker",
              "icon-size": ["/", ["get", "r"], 32],
              "icon-allow-overlap": true,
              "icon-ignore-placement": false,
              "icon-padding": 2,
              "icon-pitch-alignment": "map",
            },
            paint: { "icon-opacity": 0 },
          });
        }
        // The same for the city markers, so country and region names keep clear of them.
        if (!map.getLayer(LYR.cityBlockers)) {
          map.addLayer({
            id: LYR.cityBlockers,
            type: "symbol",
            source: SRC.cities,
            minzoom: 2.8,
            layout: {
              "icon-image": "pp-blocker",
              "icon-size": ["interpolate", ["linear"], ["zoom"], 0, 0.24, 6, 0.38, 11, 0.5],
              "icon-allow-overlap": true,
              "icon-ignore-placement": false,
              "icon-padding": 1,
              "icon-pitch-alignment": "map",
            },
            paint: { "icon-opacity": 0 },
          });
        }
        // Scenario markers (regions, hospitals, supply nodes) block labels the same way.
        const marker = (id: string, source: string, size: ExpressionSpecification) => {
          if (map.getLayer(id)) return;
          map.addLayer({
            id,
            type: "symbol",
            source,
            layout: {
              "icon-image": "pp-blocker",
              "icon-size": size,
              "icon-allow-overlap": true,
              "icon-ignore-placement": false,
              "icon-padding": 2,
              "icon-pitch-alignment": "map",
            },
            paint: { "icon-opacity": 0 },
          });
        };
        marker(LYR.regionBlockers, SRC.regions, ["interpolate", ["linear"], ["zoom"], 0, 0.5, 4, 0.9, 8, 1.3] as unknown as ExpressionSpecification);
        marker(LYR.hospitalBlockers, SRC.hospitals, ["interpolate", ["linear"], ["zoom"], 0, 0.3, 4, 0.45, 8, 0.6] as unknown as ExpressionSpecification);
        marker(LYR.supplyBlockers, SRC.supplies, ["interpolate", ["linear"], ["zoom"], 0, 0.3, 4, 0.45, 8, 0.6] as unknown as ExpressionSpecification);
        if (!map.getLayer("pp-street-people")) {
          map.addLayer(
            new StreetCrowdLayer(
              () => focusedCityRef.current,
              () => {
                const last = lastUploadRef.current;
                return last ? { scenario: last.scenario, snap: last.snap } : null;
              }
            )
          );
        }

        applyLayerVisibility(map, layersRef.current, Boolean(focusedCityRef.current), cluster);
        if (satelliteRef.current) {
          syncSatelliteBasemap(map, true, Boolean(imageryRef.current));
          syncHyperionLayers(map, true, hyperionLayersRef.current, vesselsRef.current);
          syncOpticalLayer(map, opticalRef.current);
        }
        if (focusedCityRef.current) applyMobility(focusedCityRef.current);
        readyRef.current = true;
        try {
          map.resize();
        } catch {
          /* ignore */
        }
        onReadyRef.current?.();
        flushUploadRef.current();
      };

      // Keeps the label obstacles in step with the bubbles. Runs when the cluster level changes
      // and when a move ends, never per frame.
      let blockerLevel = -2;
      let blockerTimer = 0;
      const updateBlockers = () => {
        blockerTimer = 0;
        const src = map.getSource(SRC.blockers) as GeoJSONSource | undefined;
        if (!src || !cluster.ready) return;
        let box: [number, number, number, number] = [-180, -85, 180, 85];
        try {
          const b = map.getBounds();
          box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
          if (!box.every(Number.isFinite)) box = [-180, -85, 180, 85];
        } catch {
          /* globe bounds can throw while the first frame settles */
        }
        blockerLevel = cluster.level;
        src.setData(cluster.blockers(box) as unknown as GeoJSON.GeoJSON);
      };
      const scheduleBlockers = (delay = 140) => {
        if (blockerTimer) return;
        blockerTimer = window.setTimeout(updateBlockers, delay);
      };
      map.on("moveend", () => scheduleBlockers());
      // First paint after the worker finishes, and any level change that slipped past a move.
      map.on("idle", () => {
        if (cluster.ready && cluster.level !== blockerLevel) scheduleBlockers(0);
      });
      map.on("move", () => {
        if (cluster.ready && cluster.level !== blockerLevel) scheduleBlockers(260);
      });
      cleanups.push(() => {
        if (blockerTimer) window.clearTimeout(blockerTimer);
      });

      // One GeoJSON upload at a time. setData rebuilds tiles on the worker; a second
      // call before those tiles paint cancels the work and the globe stays blank.
      let uploadBusy = false;
      let uploadSawBusy = false;
      // After the first real upload, wait until those tiles have painted.
      // Before that, only wait until the worker has accepted the data — waiting
      // for tiles of a placeholder collection delays the first dots by a full cycle.
      const workerIdle = () => {
        const regions = map.getSource(SRC.regions) as GeoJSONSource | undefined;
        const hospitals = map.getSource(SRC.hospitals) as GeoJSONSource | undefined;
        return Boolean(regions?.loaded() && hospitals?.loaded());
      };
      const liveSourcesReady = () => {
        if (!map.getSource(SRC.regions) || !map.getSource(SRC.hospitals)) return false;
        try {
          return map.isSourceLoaded(SRC.regions) && map.isSourceLoaded(SRC.hospitals);
        } catch {
          return false;
        }
      };
      // Positions don't move during a run. Pushing new numbers through setData
      // rebuilds every tile; feature-state only updates the paint.
      const applyLiveState = (scenario: Scenario, snap: WorldSnapshot) => {
        const byRegion = new Map(snap.regions.map((r) => [r.regionId, r]));
        for (const region of scenario.regions) {
          const st = byRegion.get(region.id);
          map.setFeatureState(
            { source: SRC.regions, id: region.id },
            {
              infectious: st?.I ?? 0,
              incidence: st?.incidence ?? 0,
              hospitalized: st?.hospitalized ?? 0,
            }
          );
        }
        const byHospital = new Map(snap.hospitals.map((h) => [h.hospitalId, h]));
        for (const hospital of scenario.hospitals) {
          const st = byHospital.get(hospital.id);
          map.setFeatureState(
            { source: SRC.hospitals, id: hospital.id },
            { stress: st?.stress ?? 0, occupiedBeds: st?.occupiedBeds ?? 0 }
          );
        }
      };
      const flushUpload = () => {
        if (!readyRef.current) return;
        if (uploadBusy) {
          const ready = liveSourcesReady();
          if (!ready) {
            uploadSawBusy = true;
            return;
          }
          // Ignore a sourcedata that arrives before setData has marked the source busy.
          if (!uploadSawBusy) return;
          uploadSawBusy = false;
          uploadBusy = false;
        }
        const job = pendingUploadRef.current;
        const gate = seededRef.current ? liveSourcesReady() : workerIdle();
        if (!job || !gate) return;
        const last = lastUploadRef.current;
        const sameTarget = last?.map === map && last.scenario === job.scenario;
        if (sameTarget && last.regions === job.snap.regions) {
          pendingUploadRef.current = null;
          return;
        }
        if (sameTarget) {
          pendingUploadRef.current = null;
          applyLiveState(job.scenario, job.snap);
          lastUploadRef.current = {
            map,
            scenario: job.scenario,
            regions: job.snap.regions,
            snap: job.snap,
          };
          return;
        }
        pendingUploadRef.current = null;
        seededRef.current = true;
        uploadBusy = true;
        uploadSawBusy = false;
        (map.getSource(SRC.regions) as GeoJSONSource).setData(
          regionsToGeoJson(job.scenario, job.snap) as GeoJSON.GeoJSON
        );
        (map.getSource(SRC.hospitals) as GeoJSONSource).setData(
          hospitalsToGeoJson(job.scenario, job.snap) as GeoJSON.GeoJSON
        );
        (map.getSource(SRC.supplies) as GeoJSONSource | undefined)?.setData(
          suppliesToGeoJson(job.scenario) as GeoJSON.GeoJSON
        );
        applyLiveState(job.scenario, job.snap);
        lastUploadRef.current = {
          map,
          scenario: job.scenario,
          regions: job.snap.regions,
          snap: job.snap,
        };
        if (!liveSourcesReady()) uploadSawBusy = true;
      };
      flushUploadRef.current = flushUpload;
      // The cluster worker is its own thread, but it still shares the network with the
      // first tiles, so it waits until the cities have painted.
      let hospitalsArmed = false;
      const armGlobalHospitals = () => {
        if (hospitalsArmed) return;
        let painted = 0;
        try {
          painted = map.queryRenderedFeatures({ layers: [LYR.cities] }).length;
        } catch {
          return;
        }
        if (painted === 0) return;
        hospitalsArmed = true;
        cluster.start("/data/hospitals.geojson");
      };
      // Country names for the search box come from the same file the labels are drawn from.
      void loadCountryMeta().then((all) => {
        if (!cancelled) camera.countries = all.map((c) => ({ name: c.name, lng: c.lng, lat: c.lat }));
      });
      map.on("idle", armGlobalHospitals);
      map.on("sourcedata", (event: { sourceId?: string; sourceDataType?: string }) => {
        // setData clears feature-state when the worker finishes. Put the numbers back.
        if (
          event.sourceDataType === "content" &&
          (event.sourceId === SRC.regions || event.sourceId === SRC.hospitals)
        ) {
          const last = lastUploadRef.current;
          if (last) applyLiveState(last.scenario, last.snap);
        }
        flushUpload();
        armGlobalHospitals();
      });
      map.on("idle", flushUpload);

      // An inline style fires style.load inside the Map constructor, before a
      // listener can be attached. isStyleLoaded() stays false until every basemap
      // tile arrives, so waiting on it (or on "load") kept the outbreak off the
      // globe for the entire tile download. The background layer means the style
      // object is ready and our sources can be added in this same turn.
      let initialized = false;
      const init = () => {
        if (initialized) return;
        initialized = true;
        onStyleLoad();
      };
      if (map.getLayer("background")) init();
      else map.once("style.load", init);

      cleanups.push(
        subscribePrefs(() => {
          if (readyRef.current) applyCityStyle(map);
        })
      );

      // The road credit appears once the hologram streets are in frame.
      let creditOn = false;
      const onZoom = () => {
        const on = map.getZoom() >= 7.4;
        if (on === creditOn) return;
        creditOn = on;
        creditRef.current?.classList.toggle("is-on", on);
      };
      map.on("zoom", onZoom);
      map.on("zoomend", onZoom);
      cleanups.push(() => {
        map.off("zoom", onZoom);
        map.off("zoomend", onZoom);
      });

      // Resize at most once per frame, however many times the layout reports it.
      let resizeRaf = 0;
      const ro = new ResizeObserver(() => {
        if (resizeRaf) return;
        resizeRaf = requestAnimationFrame(() => {
          resizeRaf = 0;
          try {
            map.resize();
          } catch {
            /* ignore */
          }
        });
      });
      ro.observe(containerRef.current);
      cleanups.push(() => {
        ro.disconnect();
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
      });

      // ---------------------------------------------------------------- picking
      const lastScenario = () => lastUploadRef.current?.scenario ?? null;

      /** Everything under a screen point, top-most first. Cheap enough for every pointer move. */
      const pick = (pt: { x: number; y: number }): Picked | null => {
        const L = layersRef.current;
        const box: [[number, number], [number, number]] = [
          [pt.x - 3, pt.y - 3],
          [pt.x + 3, pt.y + 3],
        ];
        const top: string[] = [];
        if (L.cities) top.push(LYR.cities, LYR.cityHalo);
        if (L.hospitals) top.push(LYR.hospitals);
        const topLayers = top.filter((id) => map.getLayer(id));
        if (topLayers.length) {
          const f = map.queryRenderedFeatures(box, { layers: topLayers })[0];
          const props = f?.properties;
          if (f && props?.id) {
            const c = (f.geometry as GeoJSON.Point).coordinates as [number, number];
            if (f.layer.id === LYR.hospitals) {
              const stress = Math.round(Number(props.stress ?? 0) * 100);
              return {
                kind: "hospital",
                id: String(props.id),
                lng: c[0],
                lat: c[1],
                radius: 15,
                title: String(props.name ?? "Hospital"),
                sub: `${stress}% bed stress · drill campus`,
              };
            }
            const pop = Number(props.population ?? 0);
            return {
              kind: "city",
              id: String(props.id),
              lng: c[0],
              lat: c[1],
              radius: 17,
              title: String(props.name),
              sub: `${props.country ?? ""} · ${formatCityPop(pop)} people`,
            };
          }
        }
        if (L.hospitals) {
          const hit = cluster.hit(pt);
          if (hit) {
            if (hit.kind === "hospital") {
              return {
                kind: "sample",
                id: hit.id,
                lng: hit.lng,
                lat: hit.lat,
                radius: hit.radiusPx + 3,
                title: hit.name ?? "Hospital",
                sub: `${hit.city} · ${Math.round(hit.beds).toLocaleString()} beds · illustrative sample`,
                hit,
              };
            }
            return {
              kind: "cluster",
              lng: hit.lng,
              lat: hit.lat,
              radius: hit.radiusPx,
              title: `${hit.count.toLocaleString()} hospitals`,
              sub: `${hit.city} area · ${Math.round(hit.beds).toLocaleString()} beds · click to zoom in`,
              hit,
            };
          }
        }
        const rest: string[] = [];
        if (L.supplies) rest.push(LYR.supplies);
        if (L.incidence) rest.push(LYR.regions);
        const restLayers = rest.filter((id) => map.getLayer(id));
        if (restLayers.length) {
          const f = map.queryRenderedFeatures(box, { layers: restLayers })[0];
          const props = f?.properties;
          if (f && props?.id) {
            const c = (f.geometry as GeoJSON.Point).coordinates as [number, number];
            if (f.layer.id === LYR.supplies) {
              return {
                kind: "supply",
                id: String(props.id),
                lng: c[0],
                lat: c[1],
                radius: 13,
                title: String(props.name ?? "Supply node"),
                sub: `${Math.round(Number(props.stock ?? 0)).toLocaleString()} units in stock`,
              };
            }
            const live = lastUploadRef.current?.snap.regions.find((r) => r.regionId === props.id);
            const infectious = Math.round(live?.I ?? Number(props.infectious ?? 0));
            return {
              kind: "region",
              id: String(props.id),
              lng: c[0],
              lat: c[1],
              radius: 30,
              title: String(props.name),
              sub: `${infectious.toLocaleString()} infectious now`,
            };
          }
        }
        return null;
      };

      // ------------------------------------------------------------------ hover
      const tip = tipRef.current;
      const tipTitle = tip?.querySelector<HTMLElement>("[data-tip-title]") ?? null;
      const tipSub = tip?.querySelector<HTMLElement>("[data-tip-sub]") ?? null;
      let hoverPoint: { x: number; y: number } | null = null;
      let hoverRaf = 0;
      let hoverKey = "";
      let tipW = 0;
      let tipH = 0;
      const canvas = map.getCanvas();

      const hideHover = () => {
        hoverPoint = null;
        if (hoverKey !== "") {
          hoverKey = "";
          cluster.setRing("hover", 0, 0, null);
          canvas.style.cursor = "";
        }
        if (tip) tip.style.opacity = "0";
      };

      const runHover = () => {
        hoverRaf = 0;
        const pt = hoverPoint;
        if (!pt || map.isMoving()) {
          if (map.isMoving()) hideHover();
          return;
        }
        const p = pick(pt);
        const key = p ? `${p.kind}:${p.id ?? `${p.hit?.level}:${p.hit?.item}`}` : "";
        if (key !== hoverKey) {
          hoverKey = key;
          if (p) {
            cluster.setRing("hover", p.lng, p.lat, p.radius);
            canvas.style.cursor = "pointer";
            if (tipTitle) tipTitle.textContent = p.title;
            if (tipSub) tipSub.textContent = p.sub;
            if (tip) {
              tipW = tip.offsetWidth;
              tipH = tip.offsetHeight;
            }
          } else {
            cluster.setRing("hover", 0, 0, null);
            canvas.style.cursor = "";
          }
        }
        if (tip) {
          if (!p) {
            tip.style.opacity = "0";
          } else {
            const host = containerRef.current;
            const w = host?.clientWidth ?? 0;
            const h = host?.clientHeight ?? 0;
            const x = pt.x + 16 + tipW > w ? pt.x - 16 - tipW : pt.x + 16;
            const y = pt.y + 18 + tipH > h ? pt.y - 18 - tipH : pt.y + 18;
            tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
            tip.style.opacity = "1";
          }
        }
      };
      const onMouseMove = (e: MapLayerMouseEvent) => {
        hoverPoint = { x: e.point.x, y: e.point.y };
        if (!hoverRaf) hoverRaf = requestAnimationFrame(runHover);
      };
      map.on("mousemove", onMouseMove);
      map.on("mouseout", hideHover);
      map.on("movestart", hideHover);
      cleanups.push(() => {
        map.off("mousemove", onMouseMove);
        map.off("mouseout", hideHover);
        map.off("movestart", hideHover);
        if (hoverRaf) cancelAnimationFrame(hoverRaf);
      });

      // ------------------------------------------------------------------ click
      const onClick = (e: MapLayerMouseEvent) => {
        if (satelliteRef.current) {
          const shipHits = map.queryRenderedFeatures(e.point, { layers: [...HYPERION_SHIP_LAYERS] });
          const shipId = shipHits[0]?.properties?.id;
          if (typeof shipId === "string") {
            camera.clickConsumedAt = performance.now();
            onVesselPickRef.current?.(shipId);
            return;
          }
          const hits = map.queryRenderedFeatures(e.point, { layers: [...HYPERION_PLACE_LAYERS] });
          const id = hits[0]?.properties?.id;
          if (typeof id === "string") {
            camera.clickConsumedAt = performance.now();
            onPlacePickRef.current?.(id);
            return;
          }
        }
        const p = pick(e.point);
        if (!p) return;
        camera.clickConsumedAt = performance.now();
        // Selection ring first: the visual answer lands in the next frame, before any flight.
        cluster.setRing("select", p.lng, p.lat, p.radius);
        clusterSelRef.current = p.kind === "cluster" || p.kind === "sample";
        switch (p.kind) {
          case "city":
            onCityPickRef.current?.(p.id!);
            break;
          case "region":
            onRegionPickRef.current?.(p.id!);
            break;
          case "hospital":
            onHospitalPickRef.current?.(p.id!);
            break;
          case "supply":
            camera.fly({ lng: p.lng, lat: p.lat, zoom: Math.max(map.getZoom(), 7), pitch: 0 });
            break;
          case "cluster": {
            const b = p.hit ? cluster.bounds(p.hit.level, p.hit.item) : null;
            if (b) {
              camera.fly({ bounds: b, minZoom: map.getZoom() + 1, maxZoom: 13, pitch: 0 });
            } else {
              camera.fly({ lng: p.lng, lat: p.lat, zoom: map.getZoom() + 2, pitch: 0 });
            }
            // The bubble splits as we arrive, so the ring has nothing left to wrap.
            map.once("moveend", () => {
              if (clusterSelRef.current) {
                cluster.setRing("select", 0, 0, null);
                clusterSelRef.current = false;
              }
            });
            break;
          }
          case "sample":
            onHospitalPickRef.current?.(p.id!);
            camera.fly({ lng: p.lng, lat: p.lat, zoom: Math.max(map.getZoom(), 9.5), pitch: 0 });
            break;
        }
      };
      map.on("click", onClick);
      cleanups.push(() => map.off("click", onClick));

      // -------------------------------------------- "which place is under the centre"
      const regionIds = () => lastScenario()?.regions ?? [];
      camera.labelAt = (lng, lat) => {
        const city = findNearestCity(lng, lat, 120);
        if (city && cityCovers(city, lng, lat, 1.1)) return city.name;
        let best: { name: string; km: number } | null = null;
        for (const r of regionIds()) {
          const dLat = ((r.position.lat - lat) * Math.PI) / 180;
          const dLng = ((r.position.lng - lng) * Math.PI) / 180;
          const h =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((lat * Math.PI) / 180) *
              Math.cos((r.position.lat * Math.PI) / 180) *
              Math.sin(dLng / 2) ** 2;
          const km = 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
          if (km < 220 && (!best || km < best.km)) best = { name: r.name, km };
        }
        if (best) return best.name;
        try {
          const hit = hitLayerFor(map.getZoom(), geoRef.current?.hasDetail ?? false);
          if (map.getLayer(hit)) {
            const box = map.getContainer();
            const cx = box.clientWidth / 2;
            const cy = box.clientHeight / 2;
            // A small box, not a point: the basemap polygons are coarse and miss narrow coasts.
            const f = map.queryRenderedFeatures(
              [
                [cx - 14, cy - 14],
                [cx + 14, cy + 14],
              ],
              { layers: [hit] }
            )[0];
            const name = f?.properties?.name;
            if (name) return String(name);
          }
        } catch {
          /* ignore */
        }
        // Water or a coast the coarse polygons miss: the nearest country centroid, if one is close.
        let near: { name: string; km: number } | null = null;
        for (const c of camera.countries) {
          const dLat = ((c.lat - lat) * Math.PI) / 180;
          const dLng = ((c.lng - lng) * Math.PI) / 180;
          const h =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((lat * Math.PI) / 180) * Math.cos((c.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
          const km = 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
          if (!near || km < near.km) near = { name: c.name, km };
        }
        if (near && near.km < (map.getZoom() > 5 ? 900 : 450)) return near.name;
        return "Open ocean";
      };
    })();

    return () => {
      cancelled = true;
      readyRef.current = false;
      for (const c of cleanups) c();
      cameraRef.current?.dispose();
      cameraRef.current = null;
      clusterRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      setMapInstance(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const camera = cameraRef.current;
    if (!map || !camera || !readyRef.current) return;
    applyProjection(map, viewMode);
    camera.applyLimits();
    if (viewMode === "2d") camera.levelOut();
    syncGibsLayer(map, imageryRef.current);
    syncSatelliteBasemap(map, satelliteRef.current, Boolean(imageryRef.current));
    syncHyperionLayers(map, satelliteRef.current, hyperionLayersRef.current, vesselsRef.current);
    syncOpticalLayer(map, opticalRef.current);
  }, [viewMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    syncGibsLayer(map, imagery);
    syncSatelliteBasemap(map, satelliteRef.current, Boolean(imagery));
    syncHyperionLayers(map, satelliteRef.current, hyperionLayersRef.current, vesselsRef.current);
    syncOpticalLayer(map, opticalRef.current);
  }, [imagery]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    syncSatelliteBasemap(map, satellite, Boolean(imageryRef.current));
    syncHyperionLayers(map, satellite, hyperionLayersRef.current, vesselsRef.current);
    syncOpticalLayer(map, opticalRef.current);
    if (!satellite) return;
    const reapply = () => {
      syncSatelliteBasemap(map, satelliteRef.current, Boolean(imageryRef.current));
      syncHyperionLayers(map, satelliteRef.current, hyperionLayersRef.current, vesselsRef.current);
      syncOpticalLayer(map, opticalRef.current);
    };
    map.on("styledata", reapply);
    map.on("idle", reapply);
    return () => {
      map.off("styledata", reapply);
      map.off("idle", reapply);
    };
  }, [satellite, hyperionLayers, vessels, optical]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    applyLayerVisibility(map, layers, Boolean(focusedCityId), clusterRef.current);
    if (satelliteRef.current) {
      syncSatelliteBasemap(map, true, Boolean(imageryRef.current));
      syncHyperionLayers(map, true, hyperionLayersRef.current, vesselsRef.current);
    }
  }, [layers, focusedCityId, satellite]);

  useEffect(() => {
    if (!readyRef.current) return;
    applyMobility(focusedCityId);
  }, [focusedCityId, applyMobility]);

  // Keeps the selection ring in step with selections made from the lists and the search box.
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    const scenario = lastUploadRef.current?.scenario;
    let ring: { lng: number; lat: number; r: number } | null = null;
    if (focusedCityId) {
      const c = getMajorCity(focusedCityId);
      if (c) ring = { ...cityCenter(c), r: 17 };
    } else if (selectedHospitalId) {
      const h = scenario?.hospitals.find((x) => x.id === selectedHospitalId);
      if (h) ring = { lng: h.position.lng, lat: h.position.lat, r: 15 };
      else if (clusterSelRef.current) return;
    } else if (selectedRegionId) {
      const r = scenario?.regions.find((x) => x.id === selectedRegionId);
      if (r) ring = { lng: r.position.lng, lat: r.position.lat, r: 30 };
    } else if (clusterSelRef.current) {
      return;
    }
    if (ring) {
      clusterSelRef.current = false;
      cluster.setRing("select", ring.lng, ring.lat, ring.r);
    } else cluster.setRing("select", 0, 0, null);
  }, [focusedCityId, selectedHospitalId, selectedRegionId]);

  const renderSnapshot = useCallback((scenario: Scenario, snap: WorldSnapshot) => {
    // Keep only the newest step. The map flushes it once the previous tiles have painted.
    pendingUploadRef.current = { scenario, snap };
    flushUploadRef.current();
  }, []);

  const flyTo = useCallback((target: FlyTarget) => {
    cameraRef.current?.fly(target);
  }, []);

  const flyToRegion = useCallback((lng: number, lat: number, zoom = 6) => {
    const map = mapRef.current;
    const camera = cameraRef.current;
    if (!map || !camera) return;
    const here = map.getCenter();
    const far = Math.abs(here.lng - lng) > 6 || Math.abs(here.lat - lat) > 6;
    camera.fly({ lng, lat, zoom: far ? zoom : Math.max(map.getZoom(), zoom), pitch: 0 });
  }, []);

  const flyToCity = useCallback(
    (id: string) => {
      const map = mapRef.current;
      const camera = cameraRef.current;
      const city = getMajorCity(id);
      if (!map || !camera || !city) return;
      applyMobility(id);
      const center = cityCenter(city);
      const threeD = viewModeRef.current === "3d";
      const width = map.getContainer()?.clientWidth || 1280;
      camera.fly({
        lng: center.lng,
        lat: center.lat,
        zoom: cityArrivalZoom(city, width),
        pitch: threeD ? 50 : 0,
        bearing: threeD ? city.streets.bearingDeg : 0,
      });
    },
    [applyMobility]
  );

  const clearCityFocus = useCallback(() => {
    applyMobility(null);
  }, [applyMobility]);

  useImperativeHandle(
    handleRef,
    () => ({
      renderSnapshot,
      flyToRegion,
      flyToCity,
      flyTo,
      clearCityFocus,
      clearSelection,
      selectCountry: (iso) => geoRef.current?.select(iso),
      clearBuilding: () => holoRef.current?.clearSelection(),
      followPerson: (id) => holoRef.current?.setFollow(id),
      camera: () => cameraRef.current,
      project: (lng, lat) => {
        const map = mapRef.current;
        if (!map) return null;
        const point = map.project([lng, lat]);
        return { x: point.x, y: point.y };
      },
      captureView: () => {
        const map = mapRef.current;
        if (!map) return null;
        try {
          return map.getCanvas().toDataURL("image/png");
        } catch {
          return null;
        }
      },
    }),
    [renderSnapshot, flyToRegion, flyToCity, flyTo, clearCityFocus, clearSelection]
  );

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div ref={containerRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      {imagery && compareDate && viewMode === "2d" && (
        <GibsCompare
          main={mapInstance}
          layerId={imagery.layerId}
          date={compareDate}
          maxZoom={imagery.maxZoom}
          split={compareSplit}
        />
      )}
      <div ref={tipRef} className="bastion-map-tip" role="tooltip" aria-hidden>
        <strong data-tip-title />
        <span data-tip-sub />
      </div>
      <p ref={creditRef} className="bastion-aerial-credit">
        Buildings and roads © OpenStreetMap contributors
        via OpenFreeMap. Dots are people on the sidewalk. Green is well. Red has it.
      </p>
    </div>
  );
}

export default memo(PreparednessMap);
