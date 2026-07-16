"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type {
  CircleLayerSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  Popup,
} from "maplibre-gl";

type CirclePaint = CircleLayerSpecification["paint"];
import GlobeHud from "@/components/GlobeHud";
import type { GlobePov } from "@/lib/globe-navigation";
import {
  applyOsirisGlobeProjection,
  mapZoomToGlobeAltitude,
  OSIRIS_LAYER_PAINT,
} from "@/lib/osiris-globe-style";
import { CHOKEPOINT_DEFS, type ChokepointBoard, type ChokepointId } from "@/lib/chokepoints";
import { PORT_DEFS, type PortBoard, type PortId } from "@/lib/ports";
import { chokepointsToGeoJson, portsToGeoJson } from "@/lib/maritime-map-data";
import {
  osirisChokepointsToGeoJson,
  osirisPortsToGeoJson,
  osirisShipsToGeoJson,
  type OsirisMaritimePayload,
} from "@/lib/osiris-naval-intel";
import {
  bindOsirisNavalPopups,
  ensureOsirisNavalLayers,
  OSIRIS_NAVAL_INFRA_LAYER_IDS,
  OSIRIS_SHIP_LAYER_IDS,
  setOsirisNavalLayerData,
  setOsirisNavalLayersVisible,
} from "@/lib/osiris-naval-map-layers";
import { maritimeZonePopupHtml } from "@/lib/maritime-ui";
import type { MaritimeStatus } from "@/lib/maritime-eval";
import { registerPortIcons } from "@/lib/port-map-icons";
import {
  findNearestMaritimeZone,
  type CameraProximityPayload,
} from "@/lib/globe-proximity";
import type { GlobalConflict } from "@/lib/global-conflicts";
import { conflictPopupHtml } from "@/lib/conflict-ui";
import {
  attachConflictLayers,
  CONFLICT_LAYER_IDS,
  pinConflictLayersOnTop,
} from "@/lib/conflict-map-layers";
import { registerChokepointIcons } from "@/lib/choke-map-icons";
import { GLOBE_PERF } from "@/lib/globe-perf";
import {
  fetchGlobalVessels,
  fetchViewportVessels,
  viewportBboxKey,
} from "@/lib/maritime-fleet-client";
import { bboxFromMapBounds, type ViewportBbox } from "@/lib/viewport-ais";
import { loadCountryFeatures } from "@/lib/globe-geo-client";
import type { GlobeLayerFlags } from "@/lib/globe-layer-flags";
import { countryByIso, type Bloc, type MapNode } from "@/lib/countries";
import {
  buildCountryLabelPoints,
  countryLabelsGeoJson,
  featureCentroid,
  canonicalCountryName,
  iso3OfFeature,
  iso3FromCartoName,
  labelTextOfFeature,
  type CountryLabelPoint,
} from "@/lib/country-labels";
import { maritimeRoutesGeoJson } from "@/lib/maritime-routes";
import type { Earthquake } from "@/lib/earthquakes";
import { earthquakesToGeoJson } from "@/lib/earthquakes";
import { earthquakePopupHtml } from "@/lib/earthquake-ui";
import type { EonetEvent } from "@/lib/nasa-earth";
import type { VesselPosition } from "@/lib/marinetraffic";
import type { ShipCategory } from "@/lib/ship-categories";
import {
  shipIconId,
  pinVesselLayersOnTop,
  ensureVesselCircleLayers,
  SHIP_DOT_OVERVIEW_PAINT,
  SHIP_PICK_PAINT,
  VESSEL_LAYER_IDS,
} from "@/lib/ship-icons";
import { circlePolygonGeoJson } from "@/lib/corridor-map-bounds";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import {
  categoryMapColor,
  vesselsForMapView,
} from "@/lib/vessel-map-display";
import {
  attachDayNightLayers,
  refreshDayNightData,
  setDayNightVisible,
} from "@/lib/map-day-night-layers";
import { gdeltEventsToGeoJson, type GdeltEvent } from "@/lib/gdelt-events";
import { OSIRIS_MAP, hideBasemapCountryLabels, satelliteRasterStyle, type OsirisBasemap } from "@/lib/osiris-map-config";
import { createMapPointerIntent } from "@/lib/map-country-intent";
import type { SatellitePosition } from "@/lib/satellites";
import {
  propagateCatalogForGlobe,
} from "@/lib/satellite-client";
import type { SatelliteCatalogEntry } from "@/lib/satellites";

const SatelliteHologramOverlay = dynamic(
  () => import("@/components/SatelliteHologramOverlay"),
  { ssr: false }
);

type Props = {
  layers: GlobeLayerFlags;
  basemap: OsirisBasemap;
  /** OSIRIS uses MapLibre `globe` projection for 3D — not react-globe.gl */
  projection?: "mercator" | "globe";
  /** Toggle: show a persistent radius ring (RD). */
  showRadiusMeasure?: boolean;
  onSelect?: (node: MapNode | null) => void;
  onSatelliteCount?: (n: number) => void;
  onSatelliteLoading?: (v: boolean) => void;
  selectedSatellite?: SatellitePosition | null;
  onSatelliteSelect?: (sat: SatellitePosition | null) => void;
  onSatelliteLiveUpdate?: (sat: SatellitePosition) => void;
  earthEvents?: EonetEvent[];
  earthquakes?: Earthquake[];
  vessels?: VesselPosition[];
  selectedVesselId?: string | null;
  onVesselSelect?: (id: string | null) => void;
  gdeltEvents?: GdeltEvent[];
  onPovSnapshot?: (pov: GlobePov) => void;
  restorePov?: GlobePov | null;
  chokeBoard?: ChokepointBoard | null;
  portBoard?: PortBoard | null;
  navalIntel?: OsirisMaritimePayload | null;
  selectedChokepointId?: ChokepointId | null;
  selectedPortId?: PortId | null;
  onChokepointSelect?: (
    id: ChokepointId | null,
    opts?: { promptCorridor?: boolean }
  ) => void;
  onPortSelect?: (id: PortId | null, opts?: { promptCorridor?: boolean }) => void;
  onCameraProximity?: (payload: CameraProximityPayload) => void;
  suppressProximity?: boolean;
  /** Highlights the selected country polygon on the map. */
  selectedCountryIso?: string | null;
};

const MARITIME_INFRA_LAYER_IDS = [
  "maritime-routes-glow",
  "maritime-routes-line",
  "corridors-glow",
  "corridors-line",
  "ports-glow",
  "ports-icons",
  "choke-glow",
  "choke-icons",
  ...OSIRIS_NAVAL_INFRA_LAYER_IDS,
] as const;

function setLayersVisible(map: MapLibreMap, ids: readonly string[], visible: boolean) {
  for (const id of ids) {
    if (!map.getLayer(id)) continue;
    map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}

function readInitialView(): { center: [number, number]; zoom: number } {
  if (typeof window === "undefined") return { center: [0, 20], zoom: 2.5 };
  const p = new URLSearchParams(window.location.search);
  const lat = Number(p.get("lat"));
  const lon = Number(p.get("lon"));
  const zoom = Number(p.get("zoom"));
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return {
      center: [lon, lat],
      zoom: Number.isFinite(zoom) ? zoom : 2.5,
    };
  }
  return { center: [0, 20], zoom: 2.5 };
}

function corridorGeoJson() {
  const features: GeoJSON.Feature[] = [];
  for (const cp of CHOKEPOINT_DEFS) {
    if (cp.corridor.length < 2) continue;
    features.push({
      type: "Feature",
      properties: { kind: "choke", name: cp.name },
      geometry: {
        type: "LineString",
        coordinates: cp.corridor.map((p) => [p.lng, p.lat]),
      },
    });
  }
  for (const port of PORT_DEFS) {
    if (!port.corridor?.length || port.corridor.length < 2) continue;
    features.push({
      type: "Feature",
      properties: { kind: "port", name: port.name },
      geometry: {
        type: "LineString",
        coordinates: port.corridor.map((p) => [p.lng, p.lat]),
      },
    });
  }
  return { type: "FeatureCollection" as const, features };
}

const CHOKE_LAYER_IDS = ["choke-glow", "choke-icons"] as const;
const PORT_LAYER_IDS = ["ports-glow", "ports-icons"] as const;
const MARITIME_POPUP_LAYER_IDS = [...CHOKE_LAYER_IDS, ...PORT_LAYER_IDS] as const;

type MaritimePin = { kind: "choke" | "port"; id: string };

function maritimeFromFeature(f: GeoJSON.Feature) {
  const props = f.properties as Record<string, string | number>;
  const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
  return {
    kind: props.kind as "choke" | "port",
    id: String(props.id ?? f.id),
    name: String(props.name),
    lat,
    lng,
    status: (props.status as MaritimeStatus) || "NORMAL",
    stress: Number(props.stress) || 0,
    vesselCount: Number(props.vesselCount) || 0,
    trafficCount: Number(props.trafficCount) || 0,
    news72h: Number(props.news72h) || 0,
    draftRestrictionPct: Number(props.draftRestrictionPct) || 0,
  };
}

function earthEventsGeoJson(events: EonetEvent[]) {
  return {
    type: "FeatureCollection" as const,
    features: events.map((ev) => ({
      type: "Feature" as const,
      properties: { title: ev.title, category: ev.category },
      geometry: { type: "Point" as const, coordinates: [ev.lng, ev.lat] },
    })),
  };
}

function vesselsGeoJson(vessels: VesselPosition[], selectedId?: string | null, zoom = 4) {
  const list = vessels;
  return {
    type: "FeatureCollection" as const,
    features: list.map((v) => {
      const live = v as VesselPosition & { liveLat?: number; liveLng?: number };
      const lat = live.liveLat ?? v.lat;
      const lng = live.liveLng ?? v.lng;
      const category = (v.category ?? "other") as ShipCategory;
      return {
        type: "Feature" as const,
        properties: {
          kind: v.kind,
          category,
          id: v.id,
          icon: shipIconId(category),
          color: categoryMapColor(category),
          heading: v.heading ?? v.course ?? 0,
          selected: selectedId === v.id,
        },
        geometry: { type: "Point" as const, coordinates: [lng, lat] },
      };
    }),
  };
}

const COUNTRY_FILL_ZOOM = 3.5;
const CARTO_COUNTRY_LAYERS = ["place_country_1", "place_country_2"] as const;
const COUNTRY_LABEL_FONT = ["Montserrat Medium", "Open Sans Bold", "Noto Sans Regular"] as const;

function emitCountryPick(
  feat: GeoJSON.Feature,
  onSel: (node: MapNode | null) => void
) {
  let iso = iso3OfFeature(feat);
  if (!iso && feat.properties?.iso3) {
    iso = String(feat.properties.iso3).toUpperCase();
  }
  if (!iso) return;
  const known = countryByIso(iso);
  const geom = feat.geometry;
  const c =
    geom?.type === "Point" && Array.isArray(geom.coordinates)
      ? { lat: geom.coordinates[1] as number, lng: geom.coordinates[0] as number }
      : featureCentroid(feat);
  const p = feat.properties ?? {};
  const fallback = labelTextOfFeature(feat) || iso;
  const displayName = canonicalCountryName(iso, known?.name || fallback);
  onSel({
    id: `poly:${iso}`,
    name: displayName,
    iso3: iso,
    countryName: displayName,
    lat: c.lat,
    lng: c.lng,
    region: known?.region || String(p.CONTINENT || "—"),
    bloc: (known?.bloc || "OTHER") as Bloc,
    kind: "country",
  });
}

function bindCountryLayerCursors(
  map: MapLibreMap,
  handlers: {
    onFillEnter: () => void;
    onFillLeave: () => void;
    onLabelEnter: () => void;
    onLabelLeave: () => void;
  }
) {
  for (const [layer, enter, leave] of [
    ["countries-fill", handlers.onFillEnter, handlers.onFillLeave],
    ["country-labels-hit", handlers.onLabelEnter, handlers.onLabelLeave],
    ["country-labels", handlers.onLabelEnter, handlers.onLabelLeave],
    ...CARTO_COUNTRY_LAYERS.map((id) => [id, handlers.onLabelEnter, handlers.onLabelLeave] as const),
  ] as const) {
    if (!map.getLayer(layer)) continue;
    map.off("mouseenter", layer, enter);
    map.off("mouseleave", layer, leave);
    map.on("mouseenter", layer, enter);
    map.on("mouseleave", layer, leave);
  }
}

function bindCartoCountryLabelPick(
  map: MapLibreMap,
  onCartoClick: (e: MapLayerMouseEvent) => void,
  onCursorEnter: () => void,
  onCursorLeave: () => void
) {
  for (const layerId of CARTO_COUNTRY_LAYERS) {
    if (!map.getLayer(layerId)) continue;
    map.off("mousedown", layerId, stopMapDrag);
    map.off("touchstart", layerId, stopMapDrag);
    map.off("click", layerId, onCartoClick);
    map.off("mouseenter", layerId, onCursorEnter);
    map.off("mouseleave", layerId, onCursorLeave);
    map.on("mousedown", layerId, stopMapDrag);
    map.on("touchstart", layerId, stopMapDrag);
    map.on("click", layerId, onCartoClick);
    map.on("mouseenter", layerId, onCursorEnter);
    map.on("mouseleave", layerId, onCursorLeave);
  }
}

function addCountryLabelSymbolLayer(map: MapLibreMap) {
  if (map.getLayer("country-labels")) return;
  map.addLayer({
    id: "country-labels",
    type: "symbol",
    source: "country-labels",
    layout: {
      "text-field": ["get", "label"],
      "text-size": [
        "interpolate",
        ["linear"],
        ["zoom"],
        2,
        9,
        4,
        10,
        6,
        11,
        10,
        12,
      ],
      "text-letter-spacing": 0.04,
      "text-font": [...COUNTRY_LABEL_FONT],
      "text-allow-overlap": false,
      "text-optional": true,
      "text-padding": 2,
      "symbol-sort-key": ["get", "rank"],
    },
    paint: {
      "text-color": "rgba(235,242,250,0.92)",
      "text-halo-color": "rgba(0,0,0,0.85)",
      "text-halo-width": 1.2,
      "text-opacity": 0.9,
    },
  });
}

function bindCountryLabelPick(
  map: MapLibreMap,
  onLabelHit: (e: MapLayerMouseEvent) => void
) {
  if (!map.getLayer("country-labels-hit")) return;
  map.off("mousedown", "country-labels-hit", stopMapDrag);
  map.off("click", "country-labels-hit", onLabelHit);
  map.on("mousedown", "country-labels-hit", stopMapDrag);
  map.on("click", "country-labels-hit", onLabelHit);
  map.on("touchstart", "country-labels-hit", stopMapDrag);
}

function stopMapDrag(e: { preventDefault: () => void }) {
  e.preventDefault();
}

export default function FlatMapView({
  layers,
  basemap,
  projection = "mercator",
  showRadiusMeasure = false,
  onSelect,
  onSatelliteCount,
  onSatelliteLoading,
  selectedSatellite = null,
  onSatelliteSelect,
  onSatelliteLiveUpdate,
  earthEvents = [],
  earthquakes = [],
  vessels = [],
  selectedVesselId = null,
  onVesselSelect,
  gdeltEvents = [],
  onPovSnapshot,
  restorePov = null,
  chokeBoard = null,
  portBoard = null,
  navalIntel = null,
  selectedChokepointId = null,
  selectedPortId = null,
  onChokepointSelect,
  onPortSelect,
  onCameraProximity,
  suppressProximity = false,
  selectedCountryIso = null,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const catalogRef = useRef<SatelliteCatalogEntry[]>([]);
  const satLiveRef = useRef<SatellitePosition[]>([]);
  const [satCatalog, setSatCatalog] = useState<SatelliteCatalogEntry[]>([]);
  const satelliteHandlersRef = useRef(false);
  const onSatelliteSelectRef = useRef(onSatelliteSelect);
  onSatelliteSelectRef.current = onSatelliteSelect;
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const showRadiusMeasureRef = useRef(showRadiusMeasure);
  showRadiusMeasureRef.current = showRadiusMeasure;
  const pinnedConflictRef = useRef<string | null>(null);
  const pinnedEarthquakeRef = useRef<string | null>(null);
  const hoverConflictIdRef = useRef<string | null>(null);
  const earthquakeHandlersRef = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const basemapRef = useRef(basemap);
  const conflictHandlersRef = useRef(false);
  const osirisNavalHandlersRef = useRef(false);
  const maritimeHandlersRef = useRef(false);
  const vesselHandlersRef = useRef(false);
  const onVesselSelectRef = useRef(onVesselSelect);
  onVesselSelectRef.current = onVesselSelect;
  const selectedVesselIdRef = useRef(selectedVesselId);
  selectedVesselIdRef.current = selectedVesselId;
  const [viewportVessels, setViewportVessels] = useState<VesselPosition[]>([]);
  const [overviewVessels, setOverviewVessels] = useState<VesselPosition[]>([]);
  const [viewBbox, setViewBbox] = useState<ViewportBbox | null>(null);
  const [mapZoom, setMapZoom] = useState(2);
  const viewportFetchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const viewportBboxKeyRef = useRef<string | null>(null);
  const viewportFetchGenRef = useRef(0);
  const overviewFetchGenRef = useRef(0);
  const pinnedMaritimeRef = useRef<MaritimePin | null>(null);
  const hoverMaritimeRef = useRef<MaritimePin | null>(null);
  const onChokepointSelectRef = useRef(onChokepointSelect);
  const onPortSelectRef = useRef(onPortSelect);
  const onCameraProximityRef = useRef(onCameraProximity);
  const suppressProximityRef = useRef(suppressProximity);
  const proximityLastEmitRef = useRef(0);
  const proximityLastKeyRef = useRef("");
  const lastMaritimeClickRef = useRef<{ at: number; key: string }>({ at: 0, key: "" });
  onChokepointSelectRef.current = onChokepointSelect;
  onPortSelectRef.current = onPortSelect;
  onCameraProximityRef.current = onCameraProximity;
  suppressProximityRef.current = suppressProximity;
  const chokeBoardRef = useRef(chokeBoard);
  const portBoardRef = useRef(portBoard);
  chokeBoardRef.current = chokeBoard;
  portBoardRef.current = portBoard;
  const countryHandlersRef = useRef(false);
  const countryLabelPointsRef = useRef<CountryLabelPoint[]>([]);
  const pointerIntentRef = useRef(createMapPointerIntent());
  const countryPickHandlerRef = useRef<((e: MapLayerMouseEvent) => void) | null>(null);
  const countryLabelHitHandlerRef = useRef<(e: MapLayerMouseEvent) => void>(() => {});
  countryLabelHitHandlerRef.current = (e) => {
    const f = e.features?.[0];
    const onSel = onSelectRef.current;
    if (f && onSel) {
      emitCountryPick(f, onSel);
      pointerIntentRef.current.reset();
    }
  };
  const cartoCountryClickHandlerRef = useRef<(e: MapLayerMouseEvent) => void>(() => {});
  cartoCountryClickHandlerRef.current = (e) => {
    const onSel = onSelectRef.current;
    if (!onSel) return;
    const name = e.features?.[0]?.properties?.name_en;
    if (typeof name !== "string") return;
    const iso = iso3FromCartoName(name, countryLabelPointsRef.current);
    if (!iso) return;
    const pt = countryLabelPointsRef.current.find((p) => p.iso3 === iso);
    emitCountryPick(
      {
        type: "Feature",
        properties: { iso3: iso, label: pt?.text ?? name.toUpperCase() },
        geometry: {
          type: "Point",
          coordinates: [pt?.lng ?? e.lngLat.lng, pt?.lat ?? e.lngLat.lat],
        },
      },
      onSel
    );
    pointerIntentRef.current.reset();
  };
  const prevHighlightIsoRef = useRef<string | null>(null);
  const selectedCountryIsoRef = useRef(selectedCountryIso);
  selectedCountryIsoRef.current = selectedCountryIso;
  const countryCursorHandlersRef = useRef({
    onFillEnter: () => {
      const map = mapRef.current;
      if (map && onSelectRef.current && map.getZoom() >= COUNTRY_FILL_ZOOM) {
        map.getCanvas().style.cursor = "pointer";
      }
    },
    onFillLeave: () => {
      const map = mapRef.current;
      if (map) map.getCanvas().style.cursor = "";
    },
    onLabelEnter: () => {
      const map = mapRef.current;
      if (map && onSelectRef.current) map.getCanvas().style.cursor = "pointer";
    },
    onLabelLeave: () => {
      const map = mapRef.current;
      if (map) map.getCanvas().style.cursor = "";
    },
  });
  const [mapReady, setMapReady] = useState(false);
  const [hudPov, setHudPov] = useState<GlobePov>(() => ({ lat: 20, lng: 10, altitude: 2.12 }));
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [autoRotateOn, setAutoRotateOn] = useState(false);
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  const isGlobe = projection === "globe";

  const corridorGeo = useMemo(() => corridorGeoJson(), []);
  const chokeGeo = useMemo(() => chokepointsToGeoJson(chokeBoard), [chokeBoard]);
  const portGeo = useMemo(() => portsToGeoJson(portBoard), [portBoard]);
  const osirisChokeGeo = useMemo(() => osirisChokepointsToGeoJson(navalIntel), [navalIntel]);
  const osirisPortGeo = useMemo(() => osirisPortsToGeoJson(navalIntel), [navalIntel]);
  const osirisShipGeo = useMemo(
    () =>
      vessels.length > 50
        ? { type: "FeatureCollection" as const, features: [] }
        : osirisShipsToGeoJson(navalIntel),
    [navalIntel, vessels.length]
  );
  const maritimeGeo = useMemo(() => maritimeRoutesGeoJson(), []);
  const earthGeo = useMemo(
    () => earthEventsGeoJson(earthEvents),
    [earthEvents]
  );
  const earthquakeGeo = useMemo(
    () => earthquakesToGeoJson(earthquakes),
    [earthquakes]
  );
  const displayVessels = useMemo(() => {
    if (!layers.showShips) return [];
    // Prefer densest available feed (Axiom global from parent or local overview pull).
    const source =
      overviewVessels.length > vessels.length
        ? overviewVessels
        : vessels.length > 0
          ? vessels
          : overviewVessels;
    return vesselsForMapView(source, mapZoom, viewBbox);
  }, [vessels, overviewVessels, viewBbox, mapZoom, layers.showShips]);

  const vesselGeo = useMemo(
    () => vesselsGeoJson(displayVessels, selectedVesselId, mapZoom),
    [displayVessels, selectedVesselId, mapZoom]
  );
  const gdeltGeo = useMemo(() => gdeltEventsToGeoJson(gdeltEvents), [gdeltEvents]);
  const [cablesGeo, setCablesGeo] = useState<GeoJSON.FeatureCollection | null>(null);

  const loadSatellites = useCallback(async () => {
    if (!layers.showSatellites) {
      catalogRef.current = [];
      setSatCatalog([]);
      onSatelliteCount?.(0);
      return;
    }
    onSatelliteLoading?.(true);
    try {
      const res = await fetch("/api/satellites?group=all");
      if (!res.ok) throw new Error("satellites");
      const data = (await res.json()) as { catalog: SatelliteCatalogEntry[] };
      catalogRef.current = data.catalog ?? [];
      setSatCatalog(catalogRef.current);
      onSatelliteCount?.(catalogRef.current.length);
    } catch {
      catalogRef.current = [];
      setSatCatalog([]);
      onSatelliteCount?.(0);
    } finally {
      onSatelliteLoading?.(false);
    }
  }, [layers.showSatellites, onSatelliteCount, onSatelliteLoading]);

  useEffect(() => {
    void loadSatellites();
  }, [loadSatellites]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;

    let cancelled = false;
    const initial = readInitialView();

    (async () => {
      const maplibregl = (await import("maplibre-gl")).default;
      await import("maplibre-gl/dist/maplibre-gl.css");
      if (cancelled || !hostRef.current) return;

      const isMobileMap =
        typeof window !== "undefined" &&
        (window.innerWidth < 768 ||
          (window.innerHeight < 500 && window.innerWidth < 1024));

      const map = new maplibregl.Map({
        container: host,
        style: basemap === "satellite" ? satelliteRasterStyle() : OSIRIS_MAP.darkStyle,
        center: initial.center,
        zoom: isGlobe ? Math.max(initial.zoom, 1.8) : initial.zoom,
        minZoom: OSIRIS_MAP.minZoom,
        maxZoom: OSIRIS_MAP.maxZoom,
        pitch: isGlobe ? (isMobileMap ? 0 : 20) : 0,
        bearing: 0,
        maxPitch: isGlobe ? 85 : 0,
        attributionControl: false,
        cooperativeGestures: false,
      });

      mapRef.current = map;
      const mapHostEl = host;
      const onDragStart = () => mapHostEl.classList.add("map-navigating");
      const onDragEnd = () => mapHostEl.classList.remove("map-navigating");
      map.on("dragstart", onDragStart);
      map.on("dragend", onDragEnd);
      map.on("zoomstart", onDragStart);
      map.on("zoomend", onDragEnd);
      map.on("rotatestart", onDragStart);
      map.on("rotateend", onDragEnd);
      popupRef.current = new maplibregl.Popup({
        closeButton: true,
        maxWidth: "420px",
        offset: 14,
        className: "conflict-popup",
      });

      if (!isGlobe || isMobileMap) {
        map.addControl(
          new maplibregl.NavigationControl({ showCompass: !isMobileMap }),
          isMobileMap ? "top-right" : "bottom-right"
        );
      }

      pointerIntentRef.current.attach(map);
      if (!countryPickHandlerRef.current) {
        const intent = pointerIntentRef.current;
        countryPickHandlerRef.current = (e: MapLayerMouseEvent) => {
          const onSel = onSelectRef.current;
          const m = mapRef.current;
          if (!onSel || !m) return;
          if (intent.shouldIgnoreClick(m)) {
            intent.reset();
            return;
          }
          const blockLayers = [
            ...MARITIME_POPUP_LAYER_IDS,
            ...VESSEL_LAYER_IDS,
            "conflict-icons",
            "earthquakes-layer",
            "satellites-layer",
          ].filter((id) => Boolean(m.getLayer(id)));
          if (m.queryRenderedFeatures(e.point, { layers: blockLayers }).length > 0) {
            intent.reset();
            return;
          }
          if (m.getZoom() < COUNTRY_FILL_ZOOM) {
            intent.reset();
            return;
          }
          const fillLayers = ["countries-fill"].filter((id) => Boolean(m.getLayer(id)));
          const fillHit =
            fillLayers.length > 0
              ? m.queryRenderedFeatures(e.point, { layers: fillLayers })[0]
              : undefined;
          if (fillHit) emitCountryPick(fillHit, onSel);
          intent.reset();
        };
        map.on("click", countryPickHandlerRef.current);
      }

      const syncUrl = () => {
        const c = map.getCenter();
        const z = map.getZoom();
        const url = new URL(window.location.href);
        url.searchParams.set("lat", c.lat.toFixed(4));
        url.searchParams.set("lon", c.lng.toFixed(4));
        url.searchParams.set("zoom", z.toFixed(2));
        if (projectionRef.current === "globe") url.searchParams.set("view", "3d");
        window.history.replaceState({}, "", url);
      };

      const emitCameraProximity = (pov: GlobePov) => {
        if (projectionRef.current !== "globe") return;
        if (suppressProximityRef.current || !onCameraProximityRef.current) return;
        const now = Date.now();
        if (now - proximityLastEmitRef.current < GLOBE_PERF.proximityMs) return;
        const key = `${pov.lat.toFixed(2)}:${pov.lng.toFixed(2)}:${pov.altitude.toFixed(2)}`;
        if (key === proximityLastKeyRef.current) return;
        proximityLastKeyRef.current = key;
        proximityLastEmitRef.current = now;
        const chokes = chokeBoardRef.current?.chokepoints ?? CHOKEPOINT_DEFS;
        const ports = portBoardRef.current?.ports ?? PORT_DEFS;
        onCameraProximityRef.current({
          lat: pov.lat,
          lng: pov.lng,
          altitude: pov.altitude,
          nearest: findNearestMaritimeZone(pov.lat, pov.lng, chokes, ports),
        });
      };

      const syncHudPov = () => {
        const c = map.getCenter();
        const alt = mapZoomToGlobeAltitude(map.getZoom());
        const pov = { lat: c.lat, lng: c.lng, altitude: alt };
        setHudPov(pov);
        onPovSnapshot?.(pov);
        emitCameraProximity(pov);
      };

      const syncCountryLabels = () => {
        const m = mapRef.current;
        if (!m?.getSource("country-labels")) return;
        const src = m.getSource("country-labels") as GeoJSONSource;
        src.setData(
          countryLabelsGeoJson(countryLabelPointsRef.current, m.getZoom())
        );
      };

      const attachOverlays = () => {
        if (!mapRef.current) return;

        hideBasemapCountryLabels(map);

        const clearMaritimeStates = (pin: MaritimePin | null) => {
          if (!pin) return;
          const source = pin.kind === "choke" ? "chokepoints" : "ports";
          map.setFeatureState({ source, id: pin.id }, { hover: false, selected: false });
        };

        registerChokepointIcons(map);
        registerPortIcons(map);

        if (!map.getSource("maritime-routes")) {
          map.addSource("maritime-routes", { type: "geojson", data: maritimeGeo });
          map.addLayer({
            id: "maritime-routes-glow",
            type: "line",
            source: "maritime-routes",
            paint: {
              "line-color": "rgba(56,189,248,0.45)",
              "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                1.5,
                0.6,
                4,
                1.8,
                8,
                2.8,
                14,
                4,
              ],
              "line-opacity": [
                "interpolate",
                ["linear"],
                ["zoom"],
                1.5,
                0.35,
                4,
                0.55,
                8,
                0.7,
              ],
              "line-blur": 1.8,
            },
          });
          map.addLayer({
            id: "maritime-routes-line",
            type: "line",
            source: "maritime-routes",
            paint: {
              "line-color": "rgba(125,211,252,0.75)",
              "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                1.5,
                0.35,
                4,
                0.9,
                8,
                1.4,
                14,
                2,
              ],
              "line-opacity": 0.82,
            },
          });
        }

        if (!map.getSource("countries")) {
          void loadCountryFeatures().then((features) => {
            if (!mapRef.current || map.getSource("countries")) return;
            const normalized = features.map((f) => {
              const iso3 = iso3OfFeature(f);
              return {
                ...f,
                properties: { ...(f.properties ?? {}), iso3 },
              };
            });
            map.addSource("countries", {
              type: "geojson",
              data: { type: "FeatureCollection", features: normalized },
              promoteId: "iso3",
            });
            map.addLayer({
              id: "countries-fill",
              type: "fill",
              source: "countries",
              paint: {
                "fill-color": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  "rgba(94,234,212,0.22)",
                  "#7eb8ff",
                ],
                "fill-opacity": isGlobe
                  ? [
                      "case",
                      ["boolean", ["feature-state", "selected"], false],
                      0.14,
                      0.02,
                    ]
                  : [
                      "case",
                      ["boolean", ["feature-state", "selected"], false],
                      0.12,
                      [
                        "interpolate",
                        ["linear"],
                        ["zoom"],
                        2,
                        0.04,
                        8,
                        0.01,
                        12,
                        0,
                      ],
                    ],
              },
            });
            map.addLayer({
              id: "countries-border",
              type: "line",
              source: "countries",
              paint: {
                "line-color": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  "rgba(94,234,212,0.8)",
                  "rgba(200,215,230,0.28)",
                ],
                "line-width": [
                  "case",
                  ["boolean", ["feature-state", "selected"], false],
                  1.3,
                  ["interpolate", ["linear"], ["zoom"], 2, 0.45, 8, 0.3, 12, 0.12],
                ],
              },
            });

            countryLabelPointsRef.current = buildCountryLabelPoints(normalized);
            if (!map.getSource("country-labels")) {
              map.addSource("country-labels", {
                type: "geojson",
                data: countryLabelsGeoJson(
                  countryLabelPointsRef.current,
                  map.getZoom()
                ),
              });
              addCountryLabelSymbolLayer(map);
              map.addLayer({
                id: "country-labels-hit",
                type: "circle",
                source: "country-labels",
                paint: {
                  "circle-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    1.5,
                    12,
                    3,
                    16,
                    6,
                    20,
                    10,
                    24,
                  ],
                  "circle-color": "#ffffff",
                  "circle-opacity": 0,
                },
              });
              syncCountryLabels();
            }

            pinConflictLayersOnTop(map);
            for (const id of ["country-labels", "country-labels-hit"] as const) {
              if (!map.getLayer(id)) continue;
              try {
                map.moveLayer(id);
              } catch {
                /* already top */
              }
            }
            bindCountryLayerCursors(map, countryCursorHandlersRef.current);
            bindCountryLabelPick(map, countryLabelHitHandlerRef.current);
            bindCartoCountryLabelPick(
              map,
              cartoCountryClickHandlerRef.current,
              countryCursorHandlersRef.current.onLabelEnter,
              countryCursorHandlersRef.current.onLabelLeave
            );
            const iso = selectedCountryIsoRef.current;
            if (iso) {
              try {
                map.setFeatureState({ source: "countries", id: iso }, { selected: true });
                prevHighlightIsoRef.current = iso;
              } catch {
                /* polygon may not exist for this iso */
              }
            }
          });
        }

        if (!map.getSource("corridors")) {
          map.addSource("corridors", { type: "geojson", data: corridorGeo });
          map.addLayer({
            id: "corridors-glow",
            type: "line",
            source: "corridors",
            paint: {
              "line-color": "rgba(56,189,248,0.55)",
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 1.5, 8, 3, 14, 5],
              "line-blur": 2,
            },
          });
          map.addLayer({
            id: "corridors-line",
            type: "line",
            source: "corridors",
            paint: {
              "line-color": "rgba(125,211,252,0.85)",
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.8, 8, 1.4, 14, 2.2],
            },
          });
        }

        if (!map.getSource("ports")) {
          map.addSource("ports", { type: "geojson", data: portGeo, promoteId: "id" });
          map.addLayer({
            id: "ports-glow",
            type: "circle",
            source: "ports",
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 8, 5, 14, 10, 22],
              "circle-color": ["get", "color"],
              "circle-opacity": 0.12,
              "circle-blur": 0.9,
            } as CirclePaint,
          });
          map.addLayer({
            id: "ports-icons",
            type: "symbol",
            source: "ports",
            layout: {
              "icon-image": ["get", "iconId"],
              "icon-size": [
                "interpolate",
                ["linear"],
                ["zoom"],
                1,
                0.78,
                5,
                0.92,
                10,
                1.05,
              ],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "icon-pitch-alignment": "viewport",
              "icon-rotation-alignment": "viewport",
              "text-field": ["upcase", ["get", "name"]],
              "text-size": ["interpolate", ["linear"], ["zoom"], 1, 7, 4, 9, 8, 11],
              "text-offset": [0, 1.4],
              "text-anchor": "top",
              "text-letter-spacing": 0.08,
              "text-allow-overlap": false,
              "text-optional": true,
              "text-pitch-alignment": "viewport",
            },
            paint: {
              "text-color": ["get", "color"],
              "text-halo-color": "#000000",
              "text-halo-width": 1.4,
              "text-opacity": 0.92,
            },
          });
        }

        if (!map.getSource("chokepoints")) {
          map.addSource("chokepoints", { type: "geojson", data: chokeGeo, promoteId: "id" });
          map.addLayer({
            id: "choke-glow",
            type: "circle",
            source: "chokepoints",
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 12, 5, 20, 10, 30],
              "circle-color": ["get", "color"],
              "circle-opacity": 0.16,
              "circle-blur": 1.2,
            } as CirclePaint,
          });
          map.addLayer({
            id: "choke-icons",
            type: "symbol",
            source: "chokepoints",
            layout: {
              "icon-image": ["get", "iconId"],
              "icon-size": [
                "interpolate",
                ["linear"],
                ["zoom"],
                1,
                0.72,
                5,
                0.9,
                10,
                1.05,
              ],
              "icon-allow-overlap": true,
              "icon-ignore-placement": true,
              "icon-pitch-alignment": "viewport",
              "icon-rotation-alignment": "viewport",
              "text-field": ["upcase", ["get", "name"]],
              "text-size": ["interpolate", ["linear"], ["zoom"], 1, 7, 4, 9, 8, 11],
              "text-offset": [0, 1.35],
              "text-anchor": "top",
              "text-letter-spacing": 0.08,
              "text-allow-overlap": false,
              "text-optional": true,
              "text-pitch-alignment": "viewport",
            },
            paint: {
              "text-color": ["get", "color"],
              "text-halo-color": "#000000",
              "text-halo-width": 1.4,
              "text-opacity": 0.92,
            },
          });
        }

        ensureOsirisNavalLayers(map);
        if (!osirisNavalHandlersRef.current && popupRef.current) {
          bindOsirisNavalPopups(map, popupRef.current);
          osirisNavalHandlersRef.current = true;
        }

        if (map.getSource("chokepoints") && map.getSource("ports")) {
          const setMaritimeHover = (pin: MaritimePin | null) => {
            const prev = hoverMaritimeRef.current;
            if (prev && (!pin || prev.kind !== pin.kind || prev.id !== pin.id)) {
              clearMaritimeStates(prev);
            }
            hoverMaritimeRef.current = pin;
            if (pin) {
              const source = pin.kind === "choke" ? "chokepoints" : "ports";
              map.setFeatureState({ source, id: pin.id }, { hover: true });
            }
          };

          const showMaritimePopup = (f: GeoJSON.Feature, pin: boolean) => {
            if (!popupRef.current) return;
            const zone = maritimeFromFeature(f);
            popupRef.current
              .setLngLat([zone.lng, zone.lat])
              .setHTML(maritimeZonePopupHtml(zone, { showClose: pin }))
              .addTo(map);
            popupRef.current
              .getElement()
              ?.querySelector(".conflict-popup-close")
              ?.addEventListener("click", () => {
                popupRef.current?.remove();
                const pinned = pinnedMaritimeRef.current;
                if (pinned) {
                  clearMaritimeStates(pinned);
                  pinnedMaritimeRef.current = null;
                  onChokepointSelectRef.current?.(null);
                  onPortSelectRef.current?.(null);
                }
              });
          };

          const onMaritimePick = (e: { features?: GeoJSON.Feature[] }) => {
            const f = e.features?.[0];
            if (!f?.id) return;
            const zone = maritimeFromFeature(f);
            const pin: MaritimePin = { kind: zone.kind, id: zone.id };

            if (pinnedConflictRef.current) {
              map.setFeatureState(
                { source: "conflicts", id: pinnedConflictRef.current },
                { hover: false, selected: false }
              );
              pinnedConflictRef.current = null;
            }

            const prev = pinnedMaritimeRef.current;
            if (prev && (prev.kind !== pin.kind || prev.id !== pin.id)) {
              clearMaritimeStates(prev);
            }
            pinnedMaritimeRef.current = pin;
            const source = pin.kind === "choke" ? "chokepoints" : "ports";
            map.setFeatureState({ source, id: pin.id }, { selected: true, hover: true });

            showMaritimePopup(f, true);
          };

          if (!maritimeHandlersRef.current) {
            maritimeHandlersRef.current = true;
            for (const layerId of MARITIME_POPUP_LAYER_IDS) {
              map.on("click", layerId, onMaritimePick);
              map.on("mouseenter", layerId, (e) => {
                map.getCanvas().style.cursor = "pointer";
                const f = e.features?.[0];
                if (!f?.id) return;
                const zone = maritimeFromFeature(f);
                const pin: MaritimePin = { kind: zone.kind, id: zone.id };
                setMaritimeHover(pin);
                const pinned = pinnedMaritimeRef.current;
                if (!pinned || pinned.kind !== pin.kind || pinned.id !== pin.id) {
                  showMaritimePopup(f, false);
                }
              });
              map.on("mouseleave", layerId, () => {
                map.getCanvas().style.cursor = "";
                setMaritimeHover(null);
                if (!pinnedMaritimeRef.current) popupRef.current?.remove();
              });
            }

            map.on("click", (e) => {
              const dismissBlockLayers = [
                ...MARITIME_POPUP_LAYER_IDS,
                ...VESSEL_LAYER_IDS,
              ].filter((id) => Boolean(map.getLayer(id)));
              const hits = map.queryRenderedFeatures(e.point, {
                layers: dismissBlockLayers,
              });
              if (hits.length === 0 && pinnedMaritimeRef.current) {
                clearMaritimeStates(pinnedMaritimeRef.current);
                pinnedMaritimeRef.current = null;
                onChokepointSelectRef.current?.(null);
                onPortSelectRef.current?.(null);
                if (!pinnedConflictRef.current && !pinnedEarthquakeRef.current) {
                  popupRef.current?.remove();
                }
              }
            });
          }
        }

        const hadConflictLayers = Boolean(map.getLayer("conflict-icons"));
        attachConflictLayers(map);
        if (!hadConflictLayers) conflictHandlersRef.current = false;

        if (map.getSource("conflicts")) {
          const clearConflictStates = (id: string | null) => {
            if (!id) return;
            map.setFeatureState({ source: "conflicts", id }, { hover: false, selected: false });
          };

          const setConflictHover = (id: string | null) => {
            const prev = hoverConflictIdRef.current;
            if (prev && prev !== id) clearConflictStates(prev);
            hoverConflictIdRef.current = id;
            if (id) map.setFeatureState({ source: "conflicts", id }, { hover: true });
          };

          const showConflictPopup = (f: GeoJSON.Feature, pin: boolean) => {
            if (!popupRef.current) return;
            const props = f.properties as GlobalConflict & { color: string };
            const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
            popupRef.current
              .setLngLat([lng, lat])
              .setHTML(
                conflictPopupHtml(
                  {
                    name: props.name,
                    lat,
                    lng,
                    severity: props.severity,
                    summary: props.summary,
                  },
                  { showClose: pin }
                )
              )
              .addTo(map);
            popupRef.current
              .getElement()
              ?.querySelector(".conflict-popup-close")
              ?.addEventListener("click", () => {
                popupRef.current?.remove();
                const pinId = pinnedConflictRef.current;
                if (pinId) {
                  clearConflictStates(pinId);
                  pinnedConflictRef.current = null;
                }
              });
          };

          const onConflictPick = (e: { features?: GeoJSON.Feature[] }) => {
            const f = e.features?.[0];
            if (!f?.id) return;
            const id = String(f.id);
            if (pinnedMaritimeRef.current) {
              clearMaritimeStates(pinnedMaritimeRef.current);
              pinnedMaritimeRef.current = null;
              onChokepointSelectRef.current?.(null);
              onPortSelectRef.current?.(null);
            }
            const prev = pinnedConflictRef.current;
            if (prev && prev !== id) clearConflictStates(prev);
            pinnedConflictRef.current = id;
            map.setFeatureState({ source: "conflicts", id }, { selected: true, hover: true });
            showConflictPopup(f, true);
            map.flyTo({
              center: (f.geometry as GeoJSON.Point).coordinates as [number, number],
              zoom: Math.max(map.getZoom(), 4.2),
              duration: 900,
            });
          };

          if (!conflictHandlersRef.current) {
            conflictHandlersRef.current = true;
            for (const layerId of CONFLICT_LAYER_IDS) {
              map.on("click", layerId, onConflictPick);
              map.on("mouseenter", layerId, (e) => {
                map.getCanvas().style.cursor = "pointer";
                const f = e.features?.[0];
                if (!f?.id) return;
                const id = String(f.id);
                setConflictHover(id);
                if (pinnedConflictRef.current !== id) showConflictPopup(f, false);
              });
              map.on("mouseleave", layerId, () => {
                map.getCanvas().style.cursor = "";
                setConflictHover(null);
                if (!pinnedConflictRef.current) popupRef.current?.remove();
              });
            }

            map.on("click", (e) => {
              const hits = map.queryRenderedFeatures(e.point, { layers: [...CONFLICT_LAYER_IDS] });
              if (hits.length === 0 && pinnedConflictRef.current) {
                clearConflictStates(pinnedConflictRef.current);
                pinnedConflictRef.current = null;
                popupRef.current?.remove();
              }
            });
          }
        }

        if (!map.getSource("earthquakes")) {
          map.addSource("earthquakes", {
            type: "geojson",
            data: earthquakeGeo,
            promoteId: "id",
          });
          map.addLayer({
            id: "earthquakes-glow",
            type: "circle",
            source: "earthquakes",
            paint: OSIRIS_LAYER_PAINT.eqGlow as CirclePaint,
          });
          map.addLayer({
            id: "earthquakes-layer",
            type: "circle",
            source: "earthquakes",
            paint: OSIRIS_LAYER_PAINT.eqDot as CirclePaint,
          });
          map.addLayer({
            id: "earthquakes-labels",
            type: "symbol",
            source: "earthquakes",
            minzoom: 2,
            layout: {
              "text-field": ["get", "title"],
              "text-size": ["interpolate", ["linear"], ["zoom"], 2, 9, 6, 11],
              "text-offset": [0, 1.2],
              "text-anchor": "top",
              "text-allow-overlap": false,
              "text-optional": true,
            },
            paint: {
              "text-color": ["get", "color"],
              "text-halo-color": "#000000",
              "text-halo-width": 1.2,
            },
          });

          const eqLayerIds = [
            "earthquakes-glow",
            "earthquakes-layer",
            "earthquakes-labels",
          ] as const;

          const showEqPopup = (f: GeoJSON.Feature, pin: boolean) => {
            if (!popupRef.current) return;
            const props = f.properties as {
              title: string;
              place: string;
              magnitude: number;
              depth: number;
              url: string;
              time: number;
            };
            const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
            popupRef.current
              .setLngLat([lng, lat])
              .setHTML(
                earthquakePopupHtml(
                  {
                    magnitude: props.magnitude,
                    place: props.place,
                    lat,
                    lng,
                    depth: props.depth,
                    url: props.url,
                    time: props.time,
                  },
                  { showClose: pin }
                )
              )
              .addTo(map);
            popupRef.current
              .getElement()
              ?.querySelector(".conflict-popup-close")
              ?.addEventListener("click", () => {
                popupRef.current?.remove();
                const id = pinnedEarthquakeRef.current;
                if (id) {
                  map.setFeatureState(
                    { source: "earthquakes", id },
                    { selected: false }
                  );
                  pinnedEarthquakeRef.current = null;
                }
              });
          };

          const onEqPick = (e: { features?: GeoJSON.Feature[] }) => {
            const f = e.features?.[0];
            if (!f?.id) return;
            const id = String(f.id);
            const prev = pinnedEarthquakeRef.current;
            if (prev && prev !== id) {
              map.setFeatureState(
                { source: "earthquakes", id: prev },
                { selected: false }
              );
            }
            pinnedEarthquakeRef.current = id;
            map.setFeatureState(
              { source: "earthquakes", id },
              { selected: true }
            );
            showEqPopup(f, true);
            map.flyTo({
              center: (f.geometry as GeoJSON.Point).coordinates as [number, number],
              zoom: Math.max(map.getZoom(), 4),
              duration: 900,
            });
          };

          if (!earthquakeHandlersRef.current) {
            earthquakeHandlersRef.current = true;
            for (const layerId of eqLayerIds) {
              map.on("click", layerId, onEqPick);
              map.on("mouseenter", layerId, (e) => {
                map.getCanvas().style.cursor = "pointer";
                const f = e.features?.[0];
                if (!f?.id) return;
                if (pinnedEarthquakeRef.current !== String(f.id)) {
                  showEqPopup(f, false);
                }
              });
              map.on("mouseleave", layerId, () => {
                map.getCanvas().style.cursor = "";
                if (!pinnedEarthquakeRef.current) popupRef.current?.remove();
              });
            }
          }
        }

        if (!map.getSource("earth-events") && layers.showEarthEvents) {
          map.addSource("earth-events", { type: "geojson", data: earthGeo });
          map.addLayer({
            id: "earth-events-glow",
            type: "circle",
            source: "earth-events",
            paint: OSIRIS_LAYER_PAINT.earthEventGlow as CirclePaint,
          });
          map.addLayer({
            id: "earth-events",
            type: "circle",
            source: "earth-events",
            paint: OSIRIS_LAYER_PAINT.earthEventDot as CirclePaint,
          });
        }

        ensureVesselCircleLayers(map, {
          sourceId: "vessels",
          layerId: "vessels-layer",
          pickId: "vessels-pick",
          paint: SHIP_DOT_OVERVIEW_PAINT,
          pickPaint: SHIP_PICK_PAINT,
          emptyData: vesselGeo as GeoJSON.FeatureCollection,
        });
        const vesselsSrc = map.getSource("vessels") as import("maplibre-gl").GeoJSONSource | undefined;
        vesselsSrc?.setData(vesselGeo as never);
        pinVesselLayersOnTop(map);
        if (!vesselHandlersRef.current) {
          vesselHandlersRef.current = true;
          const onVesselPick = (e: {
            features?: import("maplibre-gl").MapGeoJSONFeature[];
            preventDefault?: () => void;
          }) => {
            if (!layersRef.current.showShips) return;
            e.preventDefault?.();
            const id = String(e.features?.[0]?.properties?.id ?? "");
            if (!id) return;
            const next = selectedVesselIdRef.current === id ? null : id;
            if (next && pinnedMaritimeRef.current) {
              clearMaritimeStates(pinnedMaritimeRef.current);
              pinnedMaritimeRef.current = null;
              popupRef.current?.remove();
            }
            onVesselSelectRef.current?.(next);
          };
          map.on("click", "vessels-pick", onVesselPick);
          map.on("touchend", "vessels-pick", onVesselPick);
          map.on("mouseenter", "vessels-pick", () => {
            map.getCanvas().style.cursor = "pointer";
          });
          map.on("mouseleave", "vessels-pick", () => {
            map.getCanvas().style.cursor = "";
          });
        }

        if (!map.getSource("satellites")) {
          map.addSource("satellites", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          map.addLayer({
            id: "satellites-glow",
            type: "circle",
            source: "satellites",
            paint: (isGlobe
              ? {
                  "circle-radius": 0,
                  "circle-opacity": 0,
                }
              : OSIRIS_LAYER_PAINT.satGlow) as CirclePaint,
          });
          map.addLayer({
            id: "satellites-layer",
            type: "circle",
            source: "satellites",
            paint: (isGlobe
              ? {
                  /* Invisible hit disc — 3D mesh is the only visible satellite form. */
                  "circle-radius": [
                    "interpolate",
                    ["linear"],
                    ["zoom"],
                    1,
                    6,
                    8,
                    10,
                  ],
                  "circle-opacity": 0,
                  "circle-stroke-width": 0,
                }
              : OSIRIS_LAYER_PAINT.satDot) as CirclePaint,
          });
          if (isGlobe && !satelliteHandlersRef.current) {
            satelliteHandlersRef.current = true;
            const onSatPick = (e: MapLayerMouseEvent) => {
              if (!layersRef.current.showSatellites) return;
              const feat = e.features?.[0];
              const noradId = Number(feat?.properties?.noradId);
              if (!Number.isFinite(noradId)) return;
              const sat = satLiveRef.current.find((s) => s.noradId === noradId);
              if (!sat) return;
              onSatelliteSelectRef.current?.({
                id: sat.id,
                name: sat.name,
                noradId: sat.noradId,
                lat: sat.lat,
                lng: sat.lng,
                altKm: sat.altKm,
                velocityKmS: sat.velocityKmS,
                group: sat.group,
              });
            };
            map.on("click", "satellites-layer", onSatPick);
            map.on("mouseenter", "satellites-layer", () => {
              map.getCanvas().style.cursor = "pointer";
            });
            map.on("mouseleave", "satellites-layer", () => {
              map.getCanvas().style.cursor = "";
            });
          }
        }

        if (!map.getSource("radius-measure")) {
          map.addSource("radius-measure", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          map.addLayer({
            id: "radius-measure-fill",
            type: "fill",
            source: "radius-measure",
            paint: {
              "fill-color": "rgba(148, 163, 184, 0.02)",
              "fill-outline-color": "rgba(148, 163, 184, 0.18)",
            } as unknown as Record<string, unknown>,
          });
          map.addLayer({
            id: "radius-measure-line",
            type: "line",
            source: "radius-measure",
            paint: {
              "line-color": "rgba(148, 163, 184, 0.22)",
              "line-width": 1,
              "line-dasharray": [3, 3],
            } as unknown as Record<string, unknown>,
          });
        }

        if (!map.getSource("submarine-cables")) {
          map.addSource("submarine-cables", {
            type: "geojson",
            data: { type: "FeatureCollection", features: [] },
          });
          map.addLayer({
            id: "submarine-cables-glow",
            type: "line",
            source: "submarine-cables",
            paint: {
              "line-color": "rgba(167,139,250,0.35)",
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 1.2, 6, 2.4, 12, 4],
              "line-blur": 1.5,
              "line-opacity": 0.55,
            },
          });
          map.addLayer({
            id: "submarine-cables-line",
            type: "line",
            source: "submarine-cables",
            paint: {
              "line-color": "rgba(196,181,253,0.82)",
              "line-width": ["interpolate", ["linear"], ["zoom"], 2, 0.4, 6, 0.9, 12, 1.6],
              "line-opacity": 0.88,
            },
          });
        }

        if (!map.getSource("gdelt-incidents")) {
          map.addSource("gdelt-incidents", {
            type: "geojson",
            data: gdeltGeo,
          });
          map.addLayer({
            id: "gdelt-incidents-glow",
            type: "circle",
            source: "gdelt-incidents",
            paint: OSIRIS_LAYER_PAINT.gdeltGlow as CirclePaint,
          });
          map.addLayer({
            id: "gdelt-incidents-layer",
            type: "circle",
            source: "gdelt-incidents",
            paint: OSIRIS_LAYER_PAINT.gdeltDot as CirclePaint,
          });
        }

        attachDayNightLayers(map);

        setLayersVisible(map, MARITIME_INFRA_LAYER_IDS, layers.showMaritime);
        setLayersVisible(map, [...VESSEL_LAYER_IDS], layers.showShips);
        setLayersVisible(map, [...OSIRIS_SHIP_LAYER_IDS], layers.showShips);
        setLayersVisible(map, ["radius-measure-fill", "radius-measure-line"], showRadiusMeasureRef.current);
        setLayersVisible(map, ["submarine-cables-glow", "submarine-cables-line"], layers.showCables);
        setLayersVisible(map, ["gdelt-incidents-glow", "gdelt-incidents-layer"], layers.showGlobalIncidents);
        setLayersVisible(map, [...CONFLICT_LAYER_IDS], layers.showConflicts);
        setDayNightVisible(map, layers.showDayNight);
        pinConflictLayersOnTop(map);
        pinVesselLayersOnTop(map);

        bindCartoCountryLabelPick(
          map,
          cartoCountryClickHandlerRef.current,
          countryCursorHandlersRef.current.onLabelEnter,
          countryCursorHandlersRef.current.onLabelLeave
        );

        setMapReady(true);
      };

      const onMapReady = () => {
        attachOverlays();
        if (projectionRef.current === "globe") {
          applyOsirisGlobeProjection(map);
        }
        syncUrl();
        syncHudPov();
      };

      map.on("load", onMapReady);
      map.on("style.load", onMapReady);
      map.on("mousemove", (e) => {
        if (projectionRef.current !== "globe") return;
        setCursorCoords({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });
      const syncZoomState = () => {
        setMapZoom(map.getZoom());
        const bbox = bboxFromMapBounds(map.getBounds());
        if (bbox) setViewBbox(bbox);
      };
      map.on("moveend", () => {
        syncUrl();
        syncCountryLabels();
        syncZoomState();
        if (projectionRef.current === "globe") syncHudPov();
      });
      map.on("zoomend", () => {
        syncCountryLabels();
        syncZoomState();
      });
      map.on("load", syncZoomState);

      const syncRadiusMeasure = () => {
        const src = map.getSource("radius-measure") as GeoJSONSource | undefined;
        if (!src) return;
        if (!showRadiusMeasureRef.current) {
          src.setData({ type: "FeatureCollection", features: [] } as never);
          return;
        }
        const c = map.getCenter();
        src.setData(
          {
            type: "FeatureCollection",
            features: [circlePolygonGeoJson(c.lat, c.lng, MARITIME_AIS_RADIUS_KM)],
          } as never
        );
      };
      map.on("moveend", syncRadiusMeasure);
      map.on("zoomend", syncRadiusMeasure);
      map.on("load", syncRadiusMeasure);
      map.on("style.load", syncRadiusMeasure);
    })();

    return () => {
      cancelled = true;
      popupRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- single init per mount; data via setData
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const eqSrc = map.getSource("earthquakes") as GeoJSONSource | undefined;
    eqSrc?.setData(
      layers.showEarthquakes
        ? earthquakeGeo
        : { type: "FeatureCollection", features: [] }
    );
  }, [mapReady, earthquakeGeo, layers.showEarthquakes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const evSrc = map.getSource("earth-events") as GeoJSONSource | undefined;
    evSrc?.setData(layers.showEarthEvents ? earthGeo : { type: "FeatureCollection", features: [] });
  }, [mapReady, earthGeo, layers.showEarthEvents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const vSrc = map.getSource("vessels") as GeoJSONSource | undefined;
    vSrc?.setData(vesselGeo);
  }, [mapReady, vesselGeo]);

  const refreshViewportVessels = useCallback(() => {
    const map = mapRef.current;
    if (!map || !layersRef.current.showShips) {
      setViewportVessels([]);
      return;
    }

    const bbox = bboxFromMapBounds(map.getBounds());
    if (bbox) {
      setViewBbox(bbox);
      setMapZoom(map.getZoom());
    }

    // Global fleet from parent — skip per-viewport API when we already have worldwide AIS.
    if (vessels.length >= 40) {
      setViewportVessels([]);
      return;
    }

    if (!bbox) return;
    const key = viewportBboxKey(bbox);
    if (key === viewportBboxKeyRef.current) return;
    viewportBboxKeyRef.current = key;

    const gen = ++viewportFetchGenRef.current;
    void fetchViewportVessels(bbox).then(({ vessels: list }) => {
      if (gen !== viewportFetchGenRef.current) return;
      setViewportVessels(list);
    });
  }, [vessels.length]);

  useEffect(() => {
    if (!mapReady || !layers.showShips) {
      setViewportVessels([]);
      setOverviewVessels([]);
      viewportBboxKeyRef.current = null;
      return;
    }

    const pullOverview = () => {
      const gen = ++overviewFetchGenRef.current;
      void fetchGlobalVessels().then(({ vessels: list }) => {
        if (gen !== overviewFetchGenRef.current) return;
        if (list.length > 0) setOverviewVessels(list);
      });
    };

    pullOverview();
    const id = window.setInterval(pullOverview, 90_000);
    return () => {
      window.clearInterval(id);
      overviewFetchGenRef.current += 1;
    };
  }, [mapReady, layers.showShips]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    setLayersVisible(map, [...CONFLICT_LAYER_IDS], layers.showConflicts);
    if (layers.showConflicts) pinConflictLayersOnTop(map);
  }, [mapReady, layers.showConflicts]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    setLayersVisible(map, ["radius-measure-fill", "radius-measure-line"], showRadiusMeasure);
    const src = map.getSource("radius-measure") as GeoJSONSource | undefined;
    if (!src) return;
    if (!showRadiusMeasure) {
      src.setData({ type: "FeatureCollection", features: [] } as never);
      return;
    }
    const c = map.getCenter();
    src.setData(
      {
        type: "FeatureCollection",
        features: [circlePolygonGeoJson(c.lat, c.lng, MARITIME_AIS_RADIUS_KM)],
      } as never
    );
  }, [mapReady, showRadiusMeasure]);

  useEffect(() => {
    if (!layers.showCables) return;
    let cancelled = false;
    fetch("/data/submarine-cables.json")
      .then((r) => r.json())
      .then((data: GeoJSON.FeatureCollection) => {
        if (!cancelled) setCablesGeo(data);
      })
      .catch(() => {
        if (!cancelled) setCablesGeo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [layers.showCables]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const src = map.getSource("submarine-cables") as GeoJSONSource | undefined;
    src?.setData(
      layers.showCables && cablesGeo
        ? cablesGeo
        : { type: "FeatureCollection", features: [] }
    );
    setLayersVisible(
      map,
      ["submarine-cables-glow", "submarine-cables-line"],
      layers.showCables && Boolean(cablesGeo)
    );
  }, [mapReady, layers.showCables, cablesGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const src = map.getSource("gdelt-incidents") as GeoJSONSource | undefined;
    src?.setData(
      layers.showGlobalIncidents
        ? gdeltGeo
        : { type: "FeatureCollection", features: [] }
    );
    setLayersVisible(
      map,
      ["gdelt-incidents-glow", "gdelt-incidents-layer"],
      layers.showGlobalIncidents
    );
  }, [mapReady, gdeltGeo, layers.showGlobalIncidents]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    setLayersVisible(map, MARITIME_INFRA_LAYER_IDS, layers.showMaritime);
    setLayersVisible(map, [...VESSEL_LAYER_IDS], layers.showShips);
    setLayersVisible(map, [...OSIRIS_SHIP_LAYER_IDS], layers.showShips);
    if (layers.showShips) pinVesselLayersOnTop(map);
  }, [mapReady, layers.showMaritime, layers.showShips]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    const chokeSrc = map.getSource("chokepoints") as GeoJSONSource | undefined;
    chokeSrc?.setData(chokeGeo);
    const portSrc = map.getSource("ports") as GeoJSONSource | undefined;
    portSrc?.setData(portGeo);
  }, [mapReady, chokeGeo, portGeo]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    if (!map.getSource("osiris-choke")) ensureOsirisNavalLayers(map);
    setOsirisNavalLayerData(map, osirisChokeGeo, osirisPortGeo, osirisShipGeo);
    setOsirisNavalLayersVisible(map, {
      showMaritime: layers.showMaritime,
      showShips: layers.showShips,
    });
  }, [mapReady, osirisChokeGeo, osirisPortGeo, osirisShipGeo, layers.showMaritime, layers.showShips]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    setDayNightVisible(map, layers.showDayNight);
    if (!layers.showDayNight) return;
    refreshDayNightData(map);
    const id = setInterval(() => refreshDayNightData(map), 30_000);
    return () => clearInterval(id);
  }, [mapReady, layers.showDayNight]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map?.getSource("countries")) return;

    const prev = prevHighlightIsoRef.current;
    if (prev) {
      try {
        map.setFeatureState({ source: "countries", id: prev }, { selected: false });
      } catch {
        /* polygon may not exist for this iso */
      }
    }

    if (selectedCountryIso) {
      try {
        map.setFeatureState(
          { source: "countries", id: selectedCountryIso },
          { selected: true }
        );
      } catch {
        /* polygon may not exist for this iso */
      }
    }

    prevHighlightIsoRef.current = selectedCountryIso ?? null;
  }, [mapReady, selectedCountryIso]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (basemapRef.current === basemap) return;
    basemapRef.current = basemap;
    conflictHandlersRef.current = false;
    maritimeHandlersRef.current = false;
    countryHandlersRef.current = false;
    map.setStyle(basemap === "satellite" ? satelliteRasterStyle() : OSIRIS_MAP.darkStyle);
  }, [basemap, mapReady]);

  const applySatelliteHitLayer = useCallback(
    (live: SatellitePosition[]) => {
      const map = mapRef.current;
      if (!map?.getSource("satellites")) return;
      satLiveRef.current = live;
      const src = map.getSource("satellites") as GeoJSONSource | undefined;
      src?.setData({
        type: "FeatureCollection",
        features: live.map((s) => ({
          type: "Feature",
          properties: { name: s.name, noradId: s.noradId, kind: s.kind },
          geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        })),
      });
      if (selectedSatellite) {
        const match = live.find((s) => s.noradId === selectedSatellite.noradId);
        if (match) onSatelliteLiveUpdate?.(match);
      }
    },
    [selectedSatellite, onSatelliteLiveUpdate]
  );

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map?.getSource("satellites")) return;

    if (!layers.showSatellites) {
      satLiveRef.current = [];
      const src = map.getSource("satellites") as GeoJSONSource | undefined;
      src?.setData({ type: "FeatureCollection", features: [] });
      return;
    }

    if (isGlobe) return;

    const tick = () => {
      applySatelliteHitLayer(propagateCatalogForGlobe(catalogRef.current, new Date()));
    };
    tick();
    const id = setInterval(tick, GLOBE_PERF.satelliteTickMs);
    return () => clearInterval(id);
  }, [mapReady, layers.showSatellites, isGlobe, applySatelliteHitLayer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || !restorePov) return;
    const zoom = Math.log(2.85 / Math.max(restorePov.altitude, 0.12)) / Math.log(1.42);
    map.flyTo({
      center: [restorePov.lng, restorePov.lat],
      zoom,
      pitch: isGlobe ? 20 : 0,
      duration: 1100,
    });
  }, [restorePov, mapReady, isGlobe]);

  const mapZoomStep = useCallback((delta: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ zoom: map.getZoom() + delta, duration: 350 });
  }, []);

  const resetGlobeView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [10, 22],
      zoom: 2.2,
      pitch: isGlobe ? 20 : 0,
      bearing: 0,
      duration: 900,
    });
  }, [isGlobe]);

  return (
    <>
      <div
        ref={hostRef}
        className={`osiris-map-console absolute inset-0 h-full w-full touch-none ${
          isGlobe ? "osiris-globe-map" : ""
        }`}
        aria-label={isGlobe ? "3D globe map" : "2D map"}
      />
      {isGlobe && mapReady && layers.showSatellites && (
        <SatelliteHologramOverlay
          map={mapRef.current}
          active={layers.showSatellites}
          catalog={satCatalog}
          selectedNoradId={selectedSatellite?.noradId ?? null}
          onLivePositions={applySatelliteHitLayer}
          onSelect={(sat) => onSatelliteSelectRef.current?.(sat)}
        />
      )}
      {isGlobe && mapReady && (
        <GlobeHud
          pov={hudPov}
          cursor={cursorCoords}
          autoRotate={autoRotateOn}
          isDragging={false}
          onToggleRotate={() => setAutoRotateOn((v) => !v)}
          onResetView={resetGlobeView}
          onZoomIn={() => mapZoomStep(0.45)}
          onZoomOut={() => mapZoomStep(-0.45)}
        />
      )}
    </>
  );
}
