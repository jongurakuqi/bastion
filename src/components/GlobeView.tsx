"use client";

import { useCallback, useEffect, useMemo, useRef, useState, memo } from "react";
import dynamic from "next/dynamic";
import type { GlobeMethods } from "react-globe.gl";
import { NODES, countryByIso, displayNameForIso3, type MapNode, type Bloc } from "@/lib/countries";
import type { SatelliteCatalogEntry, SatellitePosition } from "@/lib/satellites";
import { clearSatRecCache, propagateCatalogForGlobe } from "@/lib/satellite-client";
import {
  applySatelliteMeshAppearance,
  satelliteMeshFor,
} from "@/lib/satellite-mesh";
import { applyShipMeshAppearance, shipMeshFor } from "@/lib/ship-mesh";
import { vesselKindColor, vesselKindLabel } from "@/lib/vessel-styles";
import type { VesselPosition } from "@/lib/marinetraffic";
import type { GlobeLayerFlags } from "@/lib/globe-layer-flags";
import { loadCountryFeatures } from "@/lib/globe-geo-client";
import {
  buildCountryLabelPoints,
  pickGlobeCountryLabels,
} from "@/lib/country-labels";
import { applyGlobeControls } from "@/lib/globe-controls-setup";
import {
  GLOBE_NAV,
  readInitialGlobePov,
  syncGlobePovToUrl,
  type GlobePov,
} from "@/lib/globe-navigation";
import {
  GLOBE_PERF,
  LOD,
  cameraLodBucket,
  shouldShowAllCorridors,
  shouldShowCityNodes,
  shouldShowCountryPolygons,
  shouldShowHubArcs,
  shouldShowMaritimeMarkers,
  shouldShowSatelliteMeshes,
  shouldShowVesselMeshes,
  heatSampleStride,
} from "@/lib/globe-perf";
import { rafThrottle, throttleMs } from "@/lib/globe-interaction-perf";
import type { TradePartner } from "@/lib/trade";
import type { ChokepointBoard, ChokepointId, ChokepointStatus } from "@/lib/chokepoints";
import { CHOKEPOINT_HUB_ARCS, statusColor as chokeStatusColor } from "@/lib/chokepoints";
import type { PortBoard, PortId, PortStatus } from "@/lib/ports";
import { PORT_HUB_ARCS } from "@/lib/ports";
import { statusColor as portStatusColor } from "@/lib/ports";
import {
  findNearestMaritimeZone,
  type CameraProximityPayload,
} from "@/lib/globe-proximity";
import type { Earthquake } from "@/lib/earthquakes";
import {
  earthquakeMagnitudeColor,
  formatEarthquakeTitle,
} from "@/lib/earthquakes";
import { earthquakePopupHtml } from "@/lib/earthquake-ui";
import type { EonetEvent } from "@/lib/nasa-earth";
import { globeImageUrlForMode, GLOBE_BUMP_URL, type GlobeImageryMode } from "@/lib/globe-imagery";
import {
  applyGlobeSphereMaterial,
  countryPolygonLabelHtml,
  globeAtmosphere,
  GLOBE_LABEL_COLORS,
  nationAltitude,
  nationCapColor,
  nationSideColor,
  nationStrokeColor,
  type NationPaintState,
} from "@/lib/globe-appearance";
import type { ClimatePack } from "@/lib/climate/types";
import {
  tempAnomalyColor,
  waterRestrictionColor,
  waterRingMaxRadius,
  waterRingRepeatPeriod,
  interpolateTrack,
} from "@/lib/climate";
import {
  climateCapColor,
  climatePolygonToFeature,
  cycloneConeToFeature,
  isClimateFeature,
} from "@/lib/climate/globe-features";
import {
  dayNightGlobePolygon,
  dayNightTerminatorPath,
  isDayNightFeature,
} from "@/lib/day-night";
import { instantiateCycloneMesh } from "@/lib/climate/cyclone-mesh";
import { GLOBAL_CONFLICTS, CONFLICT_COLORS, type GlobalConflict } from "@/lib/global-conflicts";
import {
  applyConflictMeshAppearance,
  instantiateConflictMesh,
} from "@/lib/conflict-mesh";
import { GlobeMeshPool } from "@/lib/globe-mesh-pool";
import { activeGlobeMeshKeys, globeObjectMeshKey } from "@/lib/globe-object-keys";
import {
  getMaritimeRouteArcs,
  OSIRIS_MARITIME_ARC_COLOR,
  maritimeArcStroke,
} from "@/lib/maritime-routes";
import {
  conflictById,
  conflictPopupHtml,
  mergeGlobeLabels,
  pickGlobeConflictLabels,
} from "@/lib/conflict-ui";
import ConflictDetailCard from "@/components/ConflictDetailCard";
import EarthquakeDetailCard from "@/components/EarthquakeDetailCard";
import GlobeHud from "@/components/GlobeHud";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

/** Objects layer is driven imperatively via pushGlobeObjects — stable empty prop avoids React churn. */
const EMPTY_GLOBE_OBJECTS: object[] = [];

type Props = {
  selected: MapNode | null;
  onSelect: (n: MapNode | null) => void;
  layers: GlobeLayerFlags;
  selectedSatellite: SatellitePosition | null;
  onSatelliteSelect: (s: SatellitePosition | null) => void;
  onSatelliteCount: (n: number) => void;
  onSatelliteLoading: (v: boolean) => void;
  onSatelliteLiveUpdate?: (s: SatellitePosition) => void;
  chokeBoard: ChokepointBoard | null;
  selectedChokepointId: ChokepointId | null;
  onChokepointSelect: (
    id: ChokepointId | null,
    opts?: { promptCorridor?: boolean }
  ) => void;
  portBoard: PortBoard | null;
  selectedPortId: PortId | null;
  onPortSelect: (id: PortId | null, opts?: { promptCorridor?: boolean }) => void;
  vessels: VesselPosition[];
  selectedVesselId: string | null;
  onVesselSelect: (id: string | null) => void;
  suppressProximity?: boolean;
  onCameraProximity?: (payload: CameraProximityPayload) => void;
  /** Increment to pull camera back after leaving corridor map (avoids instant re-entry). */
  zoomOutToken?: number;
  earthEvents?: EonetEvent[];
  earthquakes?: Earthquake[];
  earthquakesLoading?: boolean;
  /** GDELT incidents (2D map; optional on 3D). */
  gdeltEvents?: import("@/lib/gdelt-events").GdeltEvent[];
  climatePack?: ClimatePack | null;
  /** Open country street MapLibre overlay (Option A hybrid). */
  onExploreStreets?: (node: MapNode) => void;
  /** Latest camera POV for restore after street mode. */
  onPovSnapshot?: (pov: import("@/lib/globe-navigation").GlobePov) => void;
  /** When set, fly globe back to this POV (street mode exit). */
  restorePov?: import("@/lib/globe-navigation").GlobePov | null;
};

const WATER_RING_CHOKE_IDS = new Set<ChokepointId>(["panama", "suez"]);

type NodePoint = MapNode & { pointKind: "node"; isSelected: boolean };
type ChokepointPoint = {
  pointKind: "chokepoint";
  id: ChokepointId;
  name: string;
  lat: number;
  lng: number;
  status: ChokepointStatus;
  isSelected: boolean;
};
type PortPoint = {
  pointKind: "port";
  id: PortId;
  name: string;
  lat: number;
  lng: number;
  status: PortStatus;
  isSelected: boolean;
};
type EarthEventPoint = {
  pointKind: "earthEvent";
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
};
type EarthquakePoint = {
  pointKind: "earthquake";
  id: string;
  title: string;
  place: string;
  lat: number;
  lng: number;
  magnitude: number;
  depth: number;
  url: string;
  time: number;
};
type MapPoint =
  | NodePoint
  | ChokepointPoint
  | PortPoint
  | EarthEventPoint
  | EarthquakePoint;
type SatObject = SatellitePosition & { objectKind: "satellite"; isSatSelected: boolean };
type VesselObject = VesselPosition & { objectKind: "vessel"; isSelected: boolean };
type ConflictObject = GlobalConflict & {
  objectKind: "conflict";
};

type GlobeObject = SatObject | VesselObject | CycloneObject | ConflictObject;

type CorridorPath = {
  pathKind: "corridor";
  id: string;
  status: ChokepointStatus | PortStatus;
  zoneKind: "chokepoint" | "port";
  isSelected: boolean;
  points: { lat: number; lng: number; alt: number }[];
};

type CycloneTrackPath = {
  pathKind: "cycloneTrack";
  id: string;
  points: { lat: number; lng: number; alt: number }[];
};

type TerminatorPath = {
  pathKind: "terminator";
  id: string;
  points: { lat: number; lng: number; alt: number }[];
};

type GlobePath = CorridorPath | CycloneTrackPath | TerminatorPath;

type GlobeRing = {
  lat: number;
  lng: number;
  ringKind?: "water" | "pulse" | "conflict";
  draftRestrictionPct?: number;
  conflictColor?: string;
};

type CycloneObject = {
  objectKind: "cyclone";
  id: string;
  name: string;
  lat: number;
  lng: number;
};

type GlobeWithObjects = GlobeMethods & {
  objectsData?: (data: object[]) => void;
  polygonCapColor?: (fn: (d: object) => string) => unknown;
  polygonStrokeColor?: (fn: (d: object) => string) => unknown;
  polygonAltitude?: (fn: (d: object) => number) => unknown;
  polygonSideColor?: (fn: (d: object) => string) => unknown;
  labelColor?: (fn: (d: object) => string) => unknown;
};

function cycloneObjectsForPack(
  pack: ClimatePack | null | undefined,
  phase: number
): CycloneObject[] {
  if (!pack?.cyclones.length) return [];
  return pack.cyclones
    .map((c) => {
      const pos = interpolateTrack(c.track, phase);
      if (!pos) return null;
      return {
        objectKind: "cyclone" as const,
        id: c.id,
        name: c.name,
        lat: pos.lat,
        lng: pos.lng,
      };
    })
    .filter((x): x is CycloneObject => x != null);
}

type ArcDatum = {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  chokeStatus?: ChokepointStatus | PortStatus;
  zoneKind?: "chokepoint" | "port";
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Feature = any;

const ARC_GREY = [
  "rgba(160,180,200,0.02)",
  "rgba(190,210,230,0.45)",
  "rgba(160,180,200,0.02)",
] as [string, string, string];

function isoOf(feat: Feature): string {
  const p = feat?.properties ?? {};
  const a3 = p.ISO_A3 && p.ISO_A3 !== "-99" ? p.ISO_A3 : p.ADM0_A3 || p.SOV_A3;
  return (a3 || "").toUpperCase();
}

function centroid(feat: Feature): { lat: number; lng: number } {
  const coords = feat?.geometry?.coordinates;
  let sx = 0, sy = 0, n = 0;
  const walk = (arr: unknown): void => {
    if (Array.isArray(arr) && typeof arr[0] === "number") {
      sx += arr[0] as number;
      sy += arr[1] as number;
      n++;
    } else if (Array.isArray(arr)) arr.forEach(walk);
  };
  walk(coords);
  return n ? { lat: sy / n, lng: sx / n } : { lat: 0, lng: 0 };
}

function nationState(
  iso: string,
  hoverIso: string | null,
  selectedIso: string | undefined,
  conflictLayer: boolean
): NationPaintState {
  return {
    hovered: hoverIso === iso,
    selected: selectedIso === iso,
    conflictLayer,
  };
}

function coordsForIso(iso3: string, features: Feature[]): { lat: number; lng: number } | null {
  const known = countryByIso(iso3);
  if (known) return { lat: known.lat, lng: known.lng };
  const feat = features.find((f) => isoOf(f) === iso3);
  return feat ? centroid(feat) : null;
}

function satAlt(altKm: number): number {
  return Math.min(0.55, Math.max(0.02, altKm / 6371));
}

function isNodePoint(d: object): d is NodePoint {
  return (d as MapPoint).pointKind === "node";
}

function isChokepointPoint(d: object): d is ChokepointPoint {
  return (d as MapPoint).pointKind === "chokepoint";
}

function isPortPoint(d: object): d is PortPoint {
  return (d as MapPoint).pointKind === "port";
}

function isEarthEventPoint(d: object): d is EarthEventPoint {
  return (d as MapPoint).pointKind === "earthEvent";
}

function isEarthquakePoint(d: object): d is EarthquakePoint {
  return (d as MapPoint).pointKind === "earthquake";
}

function zoneStatusColor(status: ChokepointStatus | PortStatus, kind: "chokepoint" | "port"): string {
  if (kind === "port" && status === "NORMAL") return "#64748b";
  return kind === "chokepoint" ? chokeStatusColor(status) : portStatusColor(status);
}

function corridorColor(
  status: ChokepointStatus | PortStatus,
  selected: boolean,
  zoneKind: "chokepoint" | "port"
): [string, string, string] {
  const rgb =
    zoneKind === "port" && status === "NORMAL"
      ? "56,189,248"
      : status === "NORMAL"
        ? "52,211,153"
        : status === "WATCH"
          ? "251,191,36"
          : "248,113,113";
  const mid = selected ? 0.92 : status === "NORMAL" ? 0.25 : 0.78;
  return [`rgba(${rgb},0.05)`, `rgba(${rgb},${mid})`, `rgba(${rgb},0.05)`];
}

function GlobeView({
  selected,
  onSelect,
  layers,
  selectedSatellite,
  onSatelliteSelect,
  onSatelliteCount,
  onSatelliteLoading,
  onSatelliteLiveUpdate,
  chokeBoard,
  selectedChokepointId,
  onChokepointSelect,
  portBoard,
  selectedPortId,
  onPortSelect,
  vessels,
  selectedVesselId,
  onVesselSelect,
  suppressProximity,
  onCameraProximity,
  zoomOutToken = 0,
  earthEvents = [],
  earthquakes = [],
  climatePack = null,
  onExploreStreets,
  onPovSnapshot,
  restorePov = null,
}: Props) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catalogRef = useRef<SatelliteCatalogEntry[]>([]);
  const selectedNoradRef = useRef<number | null>(null);
  const liveUpdateRef = useRef(onSatelliteLiveUpdate);
  liveUpdateRef.current = onSatelliteLiveUpdate;
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [dayNightTick, setDayNightTick] = useState(0);
  const [cursorCoords, setCursorCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [autoRotateOn, setAutoRotateOn] = useState(true);
  const [hudPov, setHudPov] = useState<GlobePov>(() => readInitialGlobePov());
  const shiftHeldRef = useRef(false);
  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [features, setFeatures] = useState<Feature[]>([]);
  const hoverIsoRef = useRef<string | null>(null);
  const selectedIsoRef = useRef<string | undefined>(undefined);
  const showConflictsRef = useRef(layers.showConflicts);
  showConflictsRef.current = layers.showConflicts;
  selectedIsoRef.current = selected?.iso3;
  const [hoveredPointKey, setHoveredPointKey] = useState<string | null>(null);
  const [selectedConflictId, setSelectedConflictId] = useState<string | null>(null);
  const [pinnedEarthquakeId, setPinnedEarthquakeId] = useState<string | null>(null);
  const [cameraAlt, setCameraAlt] = useState(GLOBE_NAV.defaultAltitude);
  const initialPovRef = useRef(readInitialGlobePov());
  const urlSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [tradePartners, setTradePartners] = useState<TradePartner[]>([]);
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
  const catalogSigRef = useRef("");
  const proximityLastEmit = useRef(0);
  const proximityLastKey = useRef("");
  const lastPolygonClickRef = useRef<{ at: number; iso: string }>({ at: 0, iso: "" });
  const cameraAltRef = useRef(GLOBE_NAV.defaultAltitude);
  const lodBucketRef = useRef(cameraLodBucket(GLOBE_NAV.defaultAltitude));
  const cyclonePhaseRef = useRef(0);
  const climatePackRef = useRef(climatePack);
  climatePackRef.current = climatePack;
  const vesselObjectsRef = useRef<VesselObject[]>([]);
  const satObjectsRef = useRef<SatObject[]>([]);
  const satPositionsRef = useRef<SatellitePosition[]>([]);
  const conflictObjectsRef = useRef<ConflictObject[]>([]);
  const meshPoolRef = useRef(new GlobeMeshPool());
  const satLiveLastNotify = useRef(0);
  const lastPointClickRef = useRef({ at: 0, key: "" });
  const schedulePolygonPaintRef = useRef<() => void>(() => {});
  const hudPovRef = useRef<GlobePov>(readInitialGlobePov());
  const pushHudThrottled = useRef(throttleMs(GLOBE_PERF.hudUpdateMs));
  const pushCursorThrottled = useRef(throttleMs(GLOBE_PERF.cursorUpdateMs));

  const stopRotation = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    g.controls().autoRotate = false;
    setAutoRotateOn(false);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      if (
        !selected &&
        !selectedSatellite &&
        !selectedChokepointId &&
        !selectedPortId &&
        !selectedConflictId &&
        globeRef.current
      ) {
        globeRef.current.controls().autoRotate = true;
        setAutoRotateOn(true);
      }
    }, GLOBE_NAV.idleResumeMs);
  }, [selected, selectedSatellite, selectedChokepointId, selectedPortId, selectedConflictId]);

  const loadSatellites = useCallback(async () => {
    if (!layers.showSatellites) {
      setSatellites([]);
      catalogRef.current = [];
      clearSatRecCache();
      setCatalogVersion(0);
      onSatelliteCount(0);
      return;
    }
    onSatelliteLoading(true);
    try {
      const res = await fetch("/api/satellites?group=all");
      if (!res.ok) throw new Error("satellites fetch failed");
      const data = (await res.json()) as {
        satellites: SatellitePosition[];
        catalog: SatelliteCatalogEntry[];
      };
      catalogRef.current = data.catalog || [];
      const sig = catalogRef.current.map((e) => e.noradId).join(",");
      if (sig !== catalogSigRef.current) {
        catalogSigRef.current = sig;
        clearSatRecCache();
      }
      const live = propagateCatalogForGlobe(catalogRef.current);
      satPositionsRef.current = live;
      setSatellites(live);
      setCatalogVersion((v) => v + 1);
      onSatelliteCount(catalogRef.current.length || data.satellites?.length || 0);
    } catch {
      setSatellites([]);
      catalogRef.current = [];
      onSatelliteCount(0);
    } finally {
      onSatelliteLoading(false);
    }
  }, [layers.showSatellites, onSatelliteCount, onSatelliteLoading]);

  useEffect(() => {
    selectedNoradRef.current = selectedSatellite?.noradId ?? null;
  }, [selectedSatellite]);

  const buildGlobeObjectList = useCallback((): GlobeObject[] => {
    const cyclones = layers.showCyclones
      ? cycloneObjectsForPack(climatePackRef.current, cyclonePhaseRef.current)
      : [];
    const sats =
      layers.showSatellites && shouldShowSatelliteMeshes(cameraAltRef.current)
        ? satObjectsRef.current
        : [];
    const ships =
      layers.showShips && shouldShowVesselMeshes(cameraAltRef.current)
        ? vesselObjectsRef.current
        : [];
    return [
      ...conflictObjectsRef.current,
      ...cyclones,
      ...ships,
      ...sats,
    ];
  }, [layers.showCyclones, layers.showSatellites, layers.showShips]);

  const pushGlobeObjects = useCallback(() => {
    const data = buildGlobeObjectList();
    meshPoolRef.current.sync(activeGlobeMeshKeys(data));
    const g = globeRef.current as GlobeWithObjects | undefined;
    g?.objectsData?.(data);
  }, [buildGlobeObjectList]);

  useEffect(() => {
    if (!layers.showSatellites || catalogVersion === 0) return;
    const tick = () => {
      const live = propagateCatalogForGlobe(catalogRef.current);
      satPositionsRef.current = live;
      const norad = selectedNoradRef.current;
      satObjectsRef.current = live.map((s) => ({
        ...s,
        objectKind: "satellite" as const,
        isSatSelected: norad === s.noradId,
      }));
      if (shouldShowSatelliteMeshes(cameraAltRef.current)) pushGlobeObjects();
      if (norad) {
        const match = live.find((s) => s.noradId === norad);
        if (match) {
          const now = Date.now();
          if (now - satLiveLastNotify.current >= GLOBE_PERF.satelliteLiveNotifyMs) {
            satLiveLastNotify.current = now;
            liveUpdateRef.current?.(match);
          }
        }
      }
    };
    tick();
    const id = setInterval(tick, GLOBE_PERF.satelliteTickMs);
    return () => clearInterval(id);
  }, [layers.showSatellites, catalogVersion, pushGlobeObjects]);

  useEffect(() => {
    loadSatellites();
    if (!layers.showSatellites) return;
    const id = setInterval(loadSatellites, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, [loadSatellites, layers.showSatellites]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDims({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setDims({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const proximityRef = useRef(onCameraProximity);
  proximityRef.current = onCameraProximity;

  const pushHudState = useCallback((lat: number, lng: number, altitude: number) => {
    hudPovRef.current = { lat, lng, altitude };
    pushHudThrottled.current(() => setHudPov(hudPovRef.current));
  }, []);

  /** React LOD only on bucket change — never re-render the full tree every orbit frame. */
  const syncCameraLod = useCallback((altitude: number) => {
    cameraAltRef.current = altitude;
    const bucket = cameraLodBucket(altitude);
    if (bucket !== lodBucketRef.current) {
      lodBucketRef.current = bucket;
      setCameraAlt(altitude);
      pushGlobeObjects();
    }
  }, [pushGlobeObjects]);

  const polygonCapColorAccessor = useCallback((d: object) => {
    const feat = d as Feature;
    if (isDayNightFeature(feat)) return "rgba(3,6,18,0.82)";
    const layer = feat?.properties?._climateLayer as string | undefined;
    if (layer) return climateCapColor(layer);
    const iso = isoOf(feat);
    return nationCapColor(
      nationState(iso, hoverIsoRef.current, selectedIsoRef.current, showConflictsRef.current)
    );
  }, []);

  const polygonStrokeColorAccessor = useCallback((d: object) => {
    const feat = d as Feature;
    if (isDayNightFeature(feat)) return "rgba(94,234,212,0.18)";
    const layer = feat?.properties?._climateLayer as string | undefined;
    if (layer === "ice") return "rgba(200,220,255,0.4)";
    if (layer === "fog") return "rgba(160,170,185,0.32)";
    if (layer === "cycloneCone") return "rgba(249,115,22,0.45)";
    const iso = isoOf(feat);
    return nationStrokeColor(
      nationState(iso, hoverIsoRef.current, selectedIsoRef.current, showConflictsRef.current)
    );
  }, []);

  const polygonSideColorAccessor = useCallback((d: object) => {
    const feat = d as Feature;
    if (isClimateFeature(feat)) return "rgba(100,130,160,0.1)";
    if (isDayNightFeature(feat)) return "rgba(40,60,90,0.12)";
    const iso = isoOf(feat);
    return nationSideColor(
      nationState(iso, hoverIsoRef.current, selectedIsoRef.current, showConflictsRef.current)
    );
  }, []);

  const polygonAltitudeAccessor = useCallback((d: object) => {
    const feat = d as Feature;
    if (isDayNightFeature(feat)) return 0.02;
    if (isClimateFeature(feat)) return 0.005;
    const iso = isoOf(feat);
    return nationAltitude(
      nationState(iso, hoverIsoRef.current, selectedIsoRef.current, showConflictsRef.current)
    );
  }, []);

  const labelColorAccessor = useCallback((d: object) => {
    const lbl = d as { color?: string; iso3?: string };
    if (lbl.iso3 && selectedIsoRef.current === lbl.iso3) {
      return GLOBE_LABEL_COLORS.countrySelected;
    }
    if (lbl.iso3 && hoverIsoRef.current === lbl.iso3) {
      return GLOBE_LABEL_COLORS.countryHover;
    }
    return lbl.color ?? GLOBE_LABEL_COLORS.country;
  }, []);

  const refreshGlobePolygonPaint = useCallback(() => {
    const g = globeRef.current as GlobeWithObjects | undefined;
    if (!g?.polygonCapColor) return;
    g.polygonCapColor?.(polygonCapColorAccessor);
    g.polygonStrokeColor?.(polygonStrokeColorAccessor);
    g.polygonSideColor?.(polygonSideColorAccessor);
    g.polygonAltitude?.(polygonAltitudeAccessor);
    g.labelColor?.(labelColorAccessor);
  }, [
    polygonCapColorAccessor,
    polygonStrokeColorAccessor,
    polygonSideColorAccessor,
    polygonAltitudeAccessor,
    labelColorAccessor,
  ]);

  const handlePolygonHover = useCallback((d: object | null) => {
    const feat = d as Feature | null;
    const iso = feat ? isoOf(feat) : null;
    if (iso === hoverIsoRef.current) return;
    hoverIsoRef.current = iso;
    schedulePolygonPaintRef.current();
  }, []);

  useEffect(() => {
    schedulePolygonPaintRef.current = rafThrottle(refreshGlobePolygonPaint);
  }, [refreshGlobePolygonPaint]);

  useEffect(() => {
    selectedIsoRef.current = selected?.iso3;
    refreshGlobePolygonPaint();
  }, [selected?.iso3, layers.showConflicts, refreshGlobePolygonPaint]);

  const applyRotateSpeed = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    g.controls().rotateSpeed = shiftHeldRef.current
      ? GLOBE_NAV.rotateSpeedFast
      : GLOBE_NAV.rotateSpeed;
  }, []);

  const zoomGlobe = useCallback(
    (factor: number) => {
      const g = globeRef.current;
      if (!g) return;
      stopRotation();
      const pov = g.pointOfView();
      const alt = Math.min(
        GLOBE_NAV.maxAltitude,
        Math.max(GLOBE_NAV.minAltitude, pov.altitude * factor)
      );
      g.pointOfView({ lat: pov.lat, lng: pov.lng, altitude: alt }, GLOBE_NAV.flyDurationMs);
      syncCameraLod(alt);
      pushHudState(pov.lat, pov.lng, alt);
      setAutoRotateOn(false);
    },
    [stopRotation, syncCameraLod, pushHudState]
  );

  const resetGlobeView = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    stopRotation();
    const pov = initialPovRef.current;
    g.pointOfView(pov, GLOBE_NAV.flyDurationMs);
    syncCameraLod(pov.altitude);
    pushHudState(pov.lat, pov.lng, pov.altitude);
    setAutoRotateOn(false);
  }, [stopRotation, syncCameraLod, pushHudState]);

  const toggleAutoRotate = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls();
    const next = !controls.autoRotate;
    controls.autoRotate = next;
    setAutoRotateOn(next);
    if (next && resumeTimer.current) {
      clearTimeout(resumeTimer.current);
      resumeTimer.current = null;
    }
  }, []);

  const pathColor = useCallback((d: object) => {
    const p = d as GlobePath;
    if (p.pathKind === "terminator") {
      return ["rgba(251,191,36,0.15)", "rgba(94,234,212,0.9)", "rgba(251,191,36,0.15)"];
    }
    if (p.pathKind === "cycloneTrack") {
      return ["rgba(249,115,22,0.08)", "rgba(251,146,60,0.75)", "rgba(249,115,22,0.08)"];
    }
    return corridorColor(p.status, p.isSelected, p.zoneKind);
  }, []);

  const pathStroke = useCallback((d: object) => {
    const p = d as GlobePath;
    if (p.pathKind === "terminator") return 1.6;
    if (p.pathKind === "cycloneTrack") return 1.1;
    if (p.isSelected) return 1.65;
    if (p.status === "ALERT") return 1.35;
    if (p.status === "WATCH") return 1.0;
    return 0.55;
  }, []);

  const pathDashLength = useCallback((d: object) => {
    const k = (d as GlobePath).pathKind;
    if (k === "terminator") return 1;
    if (k === "cycloneTrack") return 0.35;
    return 0.55;
  }, []);

  const pathDashAnimateTime = useCallback((d: object) => {
    const p = d as GlobePath;
    if (p.pathKind === "cycloneTrack") return 4000;
    if (p.pathKind === "corridor" && p.isSelected) return 9000;
    return 0;
  }, []);

  const arcColor = useCallback((d: object) => {
    const arc = d as ArcDatum;
    if (arc.chokeStatus) {
      const rgb =
        arc.zoneKind === "port" && arc.chokeStatus === "NORMAL"
          ? "56,189,248"
          : arc.chokeStatus === "ALERT"
            ? "248,113,113"
            : arc.chokeStatus === "WATCH"
              ? "251,191,36"
              : "52,211,153";
      return [
        `rgba(${rgb},0.06)`,
        `rgba(${rgb},0.82)`,
        `rgba(${rgb},0.06)`,
      ] as [string, string, string];
    }
    return OSIRIS_MARITIME_ARC_COLOR;
  }, []);

  const arcStroke = useCallback((d: object) => {
    const arc = d as ArcDatum & { weight?: number };
    if (arc.chokeStatus) return 0.5;
    return maritimeArcStroke(arc.weight ?? 1);
  }, []);

  const arcDashAnimateTime = useCallback((d: object) => {
    const arc = d as ArcDatum;
    if (arc.chokeStatus) return 6500;
    return 7200;
  }, []);

  const arcDashInitialGap = useCallback((d: object) => {
    const arc = d as ArcDatum;
    return (
      (Math.abs(arc.startLat) * 17 +
        Math.abs(arc.startLng) * 31 +
        Math.abs(arc.endLat) * 13) %
      4
    );
  }, []);

  const heatmapColorScale = useMemo(
    () => (t: number) => tempAnomalyColor((t - 0.5) * 4),
    []
  );

  const heatmapColorFn = useCallback(() => heatmapColorScale, [heatmapColorScale]);

  useEffect(() => {
    let on = true;
    loadCountryFeatures()
      .then((feats) => on && setFeatures(feats as Feature[]))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, []);

  useEffect(() => {
    if (!selected || selected.kind === "city") {
      setTradePartners([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/trade/${selected.iso3}`)
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j.topPartners) setTradePartners(j.topPartners);
      })
      .catch(() => !cancelled && setTradePartners([]));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const stop = () => stopRotation();
    el.addEventListener("mousedown", stop);
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("wheel", stop, { passive: true });
    return () => {
      el.removeEventListener("mousedown", stop);
      el.removeEventListener("touchstart", stop);
      el.removeEventListener("wheel", stop);
    };
  }, [stopRotation]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const spin =
      !selected && !selectedSatellite && !selectedChokepointId && !selectedPortId;
    g.controls().autoRotate = spin;
    setAutoRotateOn(spin);
    if (selectedSatellite) {
      g.pointOfView(
        { lat: selectedSatellite.lat, lng: selectedSatellite.lng, altitude: 1.65 },
        1100
      );
    } else if (selectedChokepointId && chokeBoard) {
      const cp = chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId);
      if (cp) {
        g.pointOfView({ lat: cp.lat, lng: cp.lng, altitude: 0.78 }, 900);
      }
    } else if (selectedPortId && portBoard) {
      const port = portBoard.ports.find((p) => p.id === selectedPortId);
      if (port) {
        g.pointOfView({ lat: port.lat, lng: port.lng, altitude: 0.78 }, 900);
      }
    } else if (selected) {
      const alt = selected.kind === "country" ? 0.58 : 1.35;
      g.pointOfView({ lat: selected.lat, lng: selected.lng, altitude: alt }, 1200);
    }
    // Fly camera once per selection — not on every live SGP4 position tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- noradId is the selection key
  }, [selected, selectedSatellite?.noradId, selectedChokepointId, selectedPortId, chokeBoard, portBoard]);

  useEffect(() => {
    if (!zoomOutToken) return;
    const g = globeRef.current;
    if (!g) return;
    const pov = g.pointOfView();
    const lat =
      selectedChokepointId && chokeBoard
        ? chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId)?.lat ?? pov.lat
        : selectedPortId && portBoard
          ? portBoard.ports.find((p) => p.id === selectedPortId)?.lat ?? pov.lat
          : pov.lat;
    const lng =
      selectedChokepointId && chokeBoard
        ? chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId)?.lng ?? pov.lng
        : selectedPortId && portBoard
          ? portBoard.ports.find((p) => p.id === selectedPortId)?.lng ?? pov.lng
          : pov.lng;
    g.pointOfView({ lat, lng, altitude: 1.9 }, 900);
    g.controls().autoRotate = false;
  }, [zoomOutToken, selectedChokepointId, selectedPortId, chokeBoard, portBoard]);

  const nodePoints = useMemo<NodePoint[]>(() => {
    if (!shouldShowCityNodes(cameraAlt)) return [];
    return NODES.filter((n) => n.kind === "city").map((n) => ({
      ...n,
      pointKind: "node" as const,
      isSelected:
        selected != null &&
        selected.kind === "city" &&
        selected.iso3 === n.iso3 &&
        selected.name === n.name,
    }));
  }, [selected, cameraAlt]);

  const countryLabelPoints = useMemo(
    () => (features.length ? buildCountryLabelPoints(features) : []),
    [features]
  );

  const countryLabels = useMemo(
    () => pickGlobeCountryLabels(countryLabelPoints, cameraAlt),
    [countryLabelPoints, cameraAlt]
  );

  const globeLabels = useMemo(() => {
    const conflicts =
      layers.showConflicts && cameraAlt <= LOD.conflictLabelsMaxAltitude
        ? pickGlobeConflictLabels(cameraAlt)
        : [];
    return mergeGlobeLabels(countryLabels, conflicts);
  }, [countryLabels, cameraAlt, layers.showConflicts]);

  const selectedConflict = useMemo(
    () => conflictById(selectedConflictId),
    [selectedConflictId]
  );

  const chokepointPoints = useMemo<ChokepointPoint[]>(() => {
    if (!chokeBoard) return [];
    const list = shouldShowMaritimeMarkers(cameraAlt)
      ? chokeBoard.chokepoints
      : selectedChokepointId
        ? chokeBoard.chokepoints.filter((c) => c.id === selectedChokepointId)
        : [];
    return list.map((c) => ({
      pointKind: "chokepoint" as const,
      id: c.id,
      name: c.name,
      lat: c.lat,
      lng: c.lng,
      status: c.status,
      isSelected: selectedChokepointId === c.id,
    }));
  }, [chokeBoard, selectedChokepointId, cameraAlt]);

  const portPoints = useMemo<PortPoint[]>(() => {
    if (!portBoard) return [];
    const list = shouldShowMaritimeMarkers(cameraAlt)
      ? portBoard.ports
      : selectedPortId
        ? portBoard.ports.filter((p) => p.id === selectedPortId)
        : [];
    return list.map((p) => ({
      pointKind: "port" as const,
      id: p.id,
      name: p.name,
      lat: p.lat,
      lng: p.lng,
      status: p.status,
      isSelected: selectedPortId === p.id,
    }));
  }, [portBoard, selectedPortId, cameraAlt]);

  const earthEventPoints = useMemo<EarthEventPoint[]>(() => {
    if (!layers.showEarthEvents) return [];
    return earthEvents.map((ev) => ({
      pointKind: "earthEvent" as const,
      id: ev.id,
      name: ev.title,
      category: ev.category,
      lat: ev.lat,
      lng: ev.lng,
    }));
  }, [earthEvents, layers.showEarthEvents]);

  const earthquakePoints = useMemo<EarthquakePoint[]>(() => {
    if (!layers.showEarthquakes) return [];
    return earthquakes.map((q) => ({
      pointKind: "earthquake" as const,
      id: q.id,
      title: formatEarthquakeTitle(q.magnitude),
      place: q.place,
      lat: q.lat,
      lng: q.lng,
      magnitude: q.magnitude,
      depth: q.depth,
      url: q.url,
      time: q.time,
    }));
  }, [earthquakes, layers.showEarthquakes]);

  const pinnedEarthquake = useMemo(
    () => earthquakes.find((q) => q.id === pinnedEarthquakeId),
    [earthquakes, pinnedEarthquakeId]
  );

  const globeImageUrl = useMemo(
    () => globeImageUrlForMode(layers.imageryMode),
    [layers.imageryMode]
  );

  useEffect(() => {
    if (!layers.showDayNight) return;
    const id = setInterval(() => setDayNightTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, [layers.showDayNight]);

  useEffect(() => {
    if (!layers.showCyclones || !climatePack?.cyclones.length) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      if (cameraAltRef.current <= LOD.overviewDetailMaxAltitude) {
        if (now - last >= GLOBE_PERF.cycloneAnimMs) {
          last = now;
          cyclonePhaseRef.current = (cyclonePhaseRef.current + 0.012) % 1;
          pushGlobeObjects();
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [layers.showCyclones, climatePack?.cyclones.length, pushGlobeObjects]);

  const climatePolygonFeatures = useMemo(() => {
    if (!climatePack) return [];
    const out: Feature[] = [];
    if (layers.showIceFog) {
      for (const p of climatePack.areaPolygons) {
        out.push(climatePolygonToFeature(p));
      }
    }
    if (layers.showCyclones) {
      for (const c of climatePack.cyclones) {
        out.push(cycloneConeToFeature(c));
      }
    }
    return out;
  }, [climatePack, layers.showIceFog, layers.showCyclones]);

  const dayNightPolygon = useMemo(() => {
    if (!layers.showDayNight) return null;
    void dayNightTick;
    return dayNightGlobePolygon();
  }, [layers.showDayNight, dayNightTick]);

  const countryFeatures = useMemo(
    () => (shouldShowCountryPolygons(cameraAlt) ? features : []),
    [features, cameraAlt]
  );

  const allPolygonFeatures = useMemo(
    () =>
      dayNightPolygon
        ? [...countryFeatures, ...climatePolygonFeatures, dayNightPolygon]
        : [...countryFeatures, ...climatePolygonFeatures],
    [countryFeatures, climatePolygonFeatures, dayNightPolygon]
  );

  const heatmapLayer = useMemo(() => {
    if (!layers.showHeatAnomaly || !climatePack?.tempAnomalies.length) return [];
    const stride = heatSampleStride(cameraAlt);
    const points = climatePack.tempAnomalies
      .filter((_, i) => i % stride === 0)
      .map((p) => ({
        lat: p.lat,
        lng: p.lng,
        weight: Math.min(1, Math.abs(p.tempAnomaly) / 2.8),
      }));
    return [{ id: "temp-anomaly", points }];
  }, [layers.showHeatAnomaly, climatePack, cameraAlt]);

  const allPoints = useMemo<MapPoint[]>(
    () => [
      ...nodePoints,
      ...chokepointPoints,
      ...portPoints,
      ...earthEventPoints,
      ...earthquakePoints,
    ],
    [nodePoints, chokepointPoints, portPoints, earthEventPoints, earthquakePoints]
  );

  const satObjects = useMemo<SatObject[]>(() => {
    if (!layers.showSatellites) return [];
    const live =
      satPositionsRef.current.length > 0 ? satPositionsRef.current : satellites;
    const norad = selectedSatellite?.noradId ?? null;
    return live.map((s) => ({
      ...s,
      objectKind: "satellite" as const,
      isSatSelected: norad === s.noradId,
    }));
  }, [satellites, layers.showSatellites, selectedSatellite]);

  const vesselObjects = useMemo<VesselObject[]>(() => {
    let list = vessels;
    const max = GLOBE_PERF.maxVessels;
    const focusId = selectedChokepointId ?? selectedPortId;
    if (list.length > max) {
      const focus = focusId ? list.filter((v) => v.zoneId === focusId) : [];
      const tankers = list.filter(
        (v) => v.kind === "tanker" || v.kind === "lng"
      );
      const pool = [...new Map([...focus, ...tankers, ...list].map((v) => [v.id, v])).values()];
      const step = pool.length / max;
      list = Array.from({ length: max }, (_, i) => pool[Math.floor(i * step)]);
    }
    return list.map((v) => {
      const live = v as VesselPosition & { liveLat?: number; liveLng?: number };
      return {
        ...v,
        lat: live.liveLat ?? v.lat,
        lng: live.liveLng ?? v.lng,
        objectKind: "vessel" as const,
        isSelected: selectedVesselId === v.id,
      };
    });
  }, [vessels, selectedChokepointId, selectedPortId, selectedVesselId]);

  vesselObjectsRef.current = vesselObjects;
  satObjectsRef.current = satObjects;

  const conflictObjects = useMemo<ConflictObject[]>(() => {
    if (!layers.showConflicts) return [];
    return GLOBAL_CONFLICTS.map((c) => ({ ...c, objectKind: "conflict" as const }));
  }, [layers.showConflicts]);

  conflictObjectsRef.current = conflictObjects;

  useEffect(() => {
    pushGlobeObjects();
  }, [
    pushGlobeObjects,
    conflictObjects,
    vesselObjects,
    satObjects,
    layers.showConflicts,
    layers.showCyclones,
    layers.showSatellites,
    climatePack,
  ]);

  useEffect(() => () => meshPoolRef.current.clear(), []);

  const objectThreeObject = useCallback(
    (d: object) => {
      const o = d as GlobeObject;
      const key = globeObjectMeshKey(o);
      const mesh = meshPoolRef.current.acquire(key, () => {
        if (o.objectKind === "conflict") {
          return instantiateConflictMesh(
            o.severity,
            o.id === selectedConflictId
          );
        }
        if (o.objectKind === "vessel") {
          return shipMeshFor(o.category, o.isSelected);
        }
        if (o.objectKind === "cyclone") {
          return instantiateCycloneMesh() as import("three").Group;
        }
        return satelliteMeshFor(o.kind, o.isSatSelected);
      });
      if (o.objectKind === "conflict") {
        applyConflictMeshAppearance(mesh, o.severity, o.id === selectedConflictId);
      } else if (o.objectKind === "vessel") {
        applyShipMeshAppearance(mesh, o.isSelected);
      } else if (o.objectKind === "satellite") {
        applySatelliteMeshAppearance(mesh, o.isSatSelected, o.kind);
      }
      return mesh;
    },
    [selectedConflictId]
  );

  const rings = useMemo((): GlobeRing[] => {
    const out: GlobeRing[] = [];
    if (layers.showWaterLevels && chokeBoard) {
      for (const cp of chokeBoard.chokepoints) {
        if (!WATER_RING_CHOKE_IDS.has(cp.id)) continue;
        const pct = cp.draftRestrictionPct ?? 0;
        if (pct <= 0) continue;
        out.push({
          lat: cp.lat,
          lng: cp.lng,
          ringKind: "water",
          draftRestrictionPct: pct,
        });
      }
    }
    if (selectedSatellite) {
      out.push({ lat: selectedSatellite.lat, lng: selectedSatellite.lng, ringKind: "pulse" });
    } else if (selectedChokepointId && chokeBoard) {
      const cp = chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId);
      if (cp) out.push({ lat: cp.lat, lng: cp.lng, ringKind: "pulse" });
    } else if (selectedPortId && portBoard) {
      const port = portBoard.ports.find((p) => p.id === selectedPortId);
      if (port) out.push({ lat: port.lat, lng: port.lng, ringKind: "pulse" });
    } else if (selected) {
      out.push({ lat: selected.lat, lng: selected.lng, ringKind: "pulse" });
    } else if (selectedConflict) {
      out.push({
        lat: selectedConflict.lat,
        lng: selectedConflict.lng,
        ringKind: "conflict",
        conflictColor: CONFLICT_COLORS[selectedConflict.severity],
      });
    }
    if (shouldShowMaritimeMarkers(cameraAlt)) {
      for (const cp of chokeBoard?.chokepoints ?? []) {
        if (cp.status === "NORMAL" && cp.id !== selectedChokepointId) continue;
        if (selectedChokepointId === cp.id) continue;
        out.push({ lat: cp.lat, lng: cp.lng, ringKind: "pulse" });
      }
      for (const port of portBoard?.ports ?? []) {
        if (port.status === "NORMAL" && port.id !== selectedPortId) continue;
        if (selectedPortId === port.id) continue;
        out.push({ lat: port.lat, lng: port.lng, ringKind: "pulse" });
      }
    }
    return out;
  }, [
    selected,
    selectedSatellite,
    selectedChokepointId,
    selectedPortId,
    chokeBoard,
    portBoard,
    layers.showWaterLevels,
    cameraAlt,
    selectedConflict,
  ]);

  const tradeArcs = useMemo((): ArcDatum[] => {
    if (!selected || selected.kind === "city") return [];
    const origin = { lat: selected.lat, lng: selected.lng };
    return tradePartners
      .map((p) => {
        if (!p.iso3) return null;
        const dest = coordsForIso(p.iso3, features);
        if (!dest) return null;
        return {
          startLat: origin.lat,
          startLng: origin.lng,
          endLat: dest.lat,
          endLng: dest.lng,
        };
      })
      .filter(Boolean) as ArcDatum[];
  }, [selected, tradePartners, features]);

  const pathsData = useMemo((): GlobePath[] => {
    const showAll = shouldShowAllCorridors(cameraAlt);
    const chokePaths = (chokeBoard?.chokepoints ?? [])
      .filter(
        (cp) =>
          showAll ||
          cp.id === selectedChokepointId ||
          cp.status === "ALERT" ||
          cp.status === "WATCH"
      )
      .map((cp) => {
      const isSel = cp.id === selectedChokepointId;
      return {
        pathKind: "corridor" as const,
        id: cp.id,
        status: cp.status,
        zoneKind: "chokepoint" as const,
        isSelected: isSel,
        points: cp.corridor.map((p) => ({
          ...p,
          alt: isSel ? 0.05 : cp.status === "ALERT" ? 0.04 : 0.028,
        })),
      };
    });
    const portPaths = (portBoard?.ports ?? [])
      .filter(
        (port) =>
          showAll ||
          port.id === selectedPortId ||
          port.status === "ALERT" ||
          port.status === "WATCH"
      )
      .map((port) => {
      const isSel = port.id === selectedPortId;
      return {
        pathKind: "corridor" as const,
        id: port.id,
        status: port.status,
        zoneKind: "port" as const,
        isSelected: isSel,
        points: port.corridor.map((p) => ({
          ...p,
          alt: isSel ? 0.05 : port.status === "ALERT" ? 0.04 : 0.028,
        })),
      };
    });
    const cyclonePaths: CycloneTrackPath[] =
      layers.showCyclones && climatePack
        ? climatePack.cyclones.map((c) => ({
            pathKind: "cycloneTrack" as const,
            id: c.id,
            points: c.track.map((pt) => ({
              lat: pt.lat,
              lng: pt.lng,
              alt: 0.03,
            })),
          }))
        : [];
    const terminator: TerminatorPath[] = layers.showDayNight
      ? [
          {
            pathKind: "terminator",
            id: "day-night",
            points: dayNightTerminatorPath().points,
          },
        ]
      : [];
    void dayNightTick;
    return [...chokePaths, ...portPaths, ...cyclonePaths, ...terminator];
  }, [
    chokeBoard,
    portBoard,
    selectedChokepointId,
    selectedPortId,
    layers.showCyclones,
    layers.showDayNight,
    climatePack,
    cameraAlt,
    dayNightTick,
  ]);

  const chokeArcs = useMemo((): ArcDatum[] => {
    if (!selectedChokepointId || !chokeBoard) return [];
    const cp = chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId);
    if (!cp) return [];
    const hubs = CHOKEPOINT_HUB_ARCS[cp.id] ?? [];
    return hubs.map((h) => ({
      startLat: cp.lat,
      startLng: cp.lng,
      endLat: h.lat,
      endLng: h.lng,
      chokeStatus: cp.status,
      zoneKind: "chokepoint" as const,
    }));
  }, [selectedChokepointId, chokeBoard]);

  const portArcs = useMemo((): ArcDatum[] => {
    if (!selectedPortId || !portBoard) return [];
    const port = portBoard.ports.find((p) => p.id === selectedPortId);
    if (!port) return [];
    const hubs = PORT_HUB_ARCS[port.id] ?? [];
    return hubs.map((h) => ({
      startLat: port.lat,
      startLng: port.lng,
      endLat: h.lat,
      endLng: h.lng,
      chokeStatus: port.status,
      zoneKind: "port" as const,
    }));
  }, [selectedPortId, portBoard]);

  const maritimeArcs = useMemo(() => {
    const hasFocus = Boolean(
      selectedChokepointId || selectedPortId || selected || selectedSatellite
    );
    if (!shouldShowHubArcs(cameraAlt, hasFocus)) return [];
    return getMaritimeRouteArcs().map((a) => ({ ...a }));
  }, [cameraAlt, selectedChokepointId, selectedPortId, selected, selectedSatellite]);

  const arcsData = useMemo(() => {
    return [...maritimeArcs, ...tradeArcs, ...chokeArcs, ...portArcs];
  }, [maritimeArcs, tradeArcs, chokeArcs, portArcs]);

  const handlePolygonClick = (feat: Feature) => {
    stopRotation();
    setSelectedConflictId(null);
    onSatelliteSelect(null);
    onChokepointSelect(null);
    onPortSelect(null);
    const iso = isoOf(feat);
    if (!iso) return;
    const known = countryByIso(iso);
    const c = centroid(feat);
    const p = feat.properties ?? {};
    const fallback = String(p.ADMIN || p.NAME || iso);
    const displayName = displayNameForIso3(iso, known?.name || fallback);
    const node: MapNode = {
      id: `poly:${iso}`,
      name: displayName,
      iso3: iso,
      countryName: displayName,
      lat: c.lat,
      lng: c.lng,
      region: known?.region || p.CONTINENT || "—",
      bloc: (known?.bloc || "OTHER") as Bloc,
      kind: "country",
    };
    const now = Date.now();
    const dbl =
      lastPolygonClickRef.current.iso === iso &&
      now - lastPolygonClickRef.current.at < 450;
    lastPolygonClickRef.current = { at: now, iso };
    onSelect(node);
    if (dbl) onExploreStreets?.(node);
  };

  const flyTo = useCallback(
    (lat: number, lng: number, altitude: number, ms = GLOBE_NAV.flyDurationMs) => {
      const g = globeRef.current;
      if (!g) return;
      g.pointOfView({ lat, lng, altitude }, ms);
      g.controls().autoRotate = false;
      setAutoRotateOn(false);
      syncCameraLod(altitude);
      pushHudState(lat, lng, altitude);
    },
    [syncCameraLod, pushHudState]
  );

  const handlePointClick = (d: object) => {
    stopRotation();
    const now = Date.now();
    let key = "";
    if (isChokepointPoint(d)) key = `choke:${d.id}`;
    else if (isPortPoint(d)) key = `port:${d.id}`;
    else if (isNodePoint(d)) key = `node:${d.id}`;
    const dbl =
      key &&
      lastPointClickRef.current.key === key &&
      now - lastPointClickRef.current.at < 400;
    lastPointClickRef.current = { at: now, key };

    if (isEarthEventPoint(d)) {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(null);
      onChokepointSelect(null);
      onPortSelect(null);
      setPinnedEarthquakeId(null);
      return;
    }
    if (isEarthquakePoint(d)) {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(null);
      onChokepointSelect(null);
      onPortSelect(null);
      setSelectedConflictId(null);
      setPinnedEarthquakeId(d.id);
      flyTo(d.lat, d.lng, 1.05);
      return;
    }
    if (isChokepointPoint(d)) {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(null);
      onPortSelect(null);
      if (dbl) {
        flyTo(d.lat, d.lng, 0.72);
        onChokepointSelect(d.id, { promptCorridor: true });
        return;
      }
      onChokepointSelect(selectedChokepointId === d.id ? null : d.id);
      if (selectedChokepointId !== d.id) flyTo(d.lat, d.lng, 0.95);
      return;
    }
    if (isPortPoint(d)) {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(null);
      onChokepointSelect(null);
      if (dbl) {
        flyTo(d.lat, d.lng, 0.72);
        onPortSelect(d.id, { promptCorridor: true });
        return;
      }
      onPortSelect(selectedPortId === d.id ? null : d.id);
      if (selectedPortId !== d.id) flyTo(d.lat, d.lng, 0.95);
      return;
    }
    if (isNodePoint(d)) {
      onChokepointSelect(null);
      onPortSelect(null);
      onVesselSelect(null);
      onSatelliteSelect(null);
      onSelect(d);
    }
  };

  const handlePathClick = (d: object) => {
    const p = d as GlobePath;
    if (p.pathKind === "terminator" || p.pathKind === "cycloneTrack") return;
    stopRotation();
    onSatelliteSelect(null);
    onSelect(null);
    onVesselSelect(null);
    if (p.zoneKind === "chokepoint") {
      onPortSelect(null);
      onChokepointSelect(p.id as ChokepointId, { promptCorridor: true });
    } else {
      onChokepointSelect(null);
      onPortSelect(p.id as PortId, { promptCorridor: true });
    }
  };

  const handleObjectClick = (d: object) => {
    stopRotation();
    const o = d as GlobeObject;
    if (o.objectKind === "conflict") {
      onSelect(null);
      onChokepointSelect(null);
      onPortSelect(null);
      onVesselSelect(null);
      onSatelliteSelect(null);
      setSelectedConflictId((prev) => (prev === o.id ? null : o.id));
      flyTo(o.lat, o.lng, 0.72);
      return;
    }
    if (o.objectKind === "cyclone") return;
    if (o.objectKind === "vessel") {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(selectedVesselId === o.id ? null : o.id);
      return;
    }
    onChokepointSelect(null);
    onPortSelect(null);
    onVesselSelect(null);
    onSatelliteSelect({
      id: o.id,
      name: o.name,
      noradId: o.noradId,
      lat: o.lat,
      lng: o.lng,
      altKm: o.altKm,
      velocityKmS: o.velocityKmS,
      group: o.group,
    });
  };

  const handleGlobeReady = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls();
    void applyGlobeControls(controls);
    const pov = initialPovRef.current;
    g.pointOfView(pov);
    cameraAltRef.current = pov.altitude;
    lodBucketRef.current = cameraLodBucket(pov.altitude);
    setCameraAlt(pov.altitude);
    controls.addEventListener("start", () => {
      stopRotation();
      setIsDragging(true);
    });
    controls.addEventListener("end", () => setIsDragging(false));
    setAutoRotateOn(controls.autoRotate);

    const mat = (g as unknown as { globeMaterial?: () => Record<string, unknown> }).globeMaterial?.();
    if (mat) {
      void applyGlobeSphereMaterial(mat, layers.imageryMode).catch(() => {});
    }
    hudPovRef.current = pov;
    setHudPov(pov);
    refreshGlobePolygonPaint();
    pushGlobeObjects();
  }, [stopRotation, pushGlobeObjects, layers.imageryMode, refreshGlobePolygonPaint]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g) return;
    const mat = (g as unknown as { globeMaterial?: () => Record<string, unknown> }).globeMaterial?.();
    if (mat) void applyGlobeSphereMaterial(mat, layers.imageryMode).catch(() => {});
  }, [layers.imageryMode]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g || suppressProximity || !proximityRef.current) return;

    let raf = 0;
    const emit = () => {
      const now = Date.now();
      const pov = g.pointOfView();
      pushHudState(pov.lat, pov.lng, pov.altitude);
      if (now - proximityLastEmit.current < GLOBE_PERF.proximityMs) {
        syncCameraLod(pov.altitude);
        return;
      }
      const key = `${pov.lat.toFixed(2)}:${pov.lng.toFixed(2)}:${pov.altitude.toFixed(2)}`;
      if (key === proximityLastKey.current) {
        syncCameraLod(pov.altitude);
        return;
      }
      proximityLastKey.current = key;
      proximityLastEmit.current = now;
      syncCameraLod(pov.altitude);
      const chokes = chokeBoard?.chokepoints ?? [];
      const ports = portBoard?.ports ?? [];
      proximityRef.current?.({
        lat: pov.lat,
        lng: pov.lng,
        altitude: pov.altitude,
        nearest: findNearestMaritimeZone(pov.lat, pov.lng, chokes, ports),
      });
    };

    const onChange = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(emit);
    };

    const onEnd = () => {
      const pov = g.pointOfView();
      syncCameraLod(pov.altitude);
      pushHudState(pov.lat, pov.lng, pov.altitude);
      setAutoRotateOn(g.controls().autoRotate);
      onPovSnapshot?.({ lat: pov.lat, lng: pov.lng, altitude: pov.altitude });
      if (urlSyncTimerRef.current) clearTimeout(urlSyncTimerRef.current);
      urlSyncTimerRef.current = setTimeout(() => {
        syncGlobePovToUrl(pov.lat, pov.lng, pov.altitude);
      }, 400);
    };

    const controls = g.controls();
    controls.addEventListener("change", onChange);
    controls.addEventListener("end", onEnd);
    emit();

    return () => {
      controls.removeEventListener("change", onChange);
      controls.removeEventListener("end", onEnd);
      cancelAnimationFrame(raf);
      if (urlSyncTimerRef.current) clearTimeout(urlSyncTimerRef.current);
    };
  }, [suppressProximity, chokeBoard, portBoard, syncCameraLod, pushHudState, onPovSnapshot]);

  useEffect(() => {
    const g = globeRef.current;
    if (!g || !restorePov) return;
    g.pointOfView(restorePov, 1100);
    g.controls().autoRotate = false;
    setAutoRotateOn(false);
    syncCameraLod(restorePov.altitude);
    pushHudState(restorePov.lat, restorePov.lng, restorePov.altitude);
  }, [restorePov, syncCameraLod, pushHudState]);

  useEffect(() => {
    const host = wrapRef.current;
    if (!host) return;

    const onMove = (e: MouseEvent) => {
      const g = globeRef.current;
      if (!g) return;
      pushCursorThrottled.current(() => {
        const rect = host.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        setCursorCoords(g.toGlobeCoords(x, y));
      });
    };

    host.addEventListener("mousemove", onMove, { passive: true });
    return () => host.removeEventListener("mousemove", onMove);
  }, [dims.w, dims.h]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        shiftHeldRef.current = true;
        applyRotateSpeed();
      }
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        resetGlobeView();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomGlobe(GLOBE_NAV.wheelZoomFactor);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomGlobe(1 / GLOBE_NAV.wheelZoomFactor);
      } else if (e.key === " ") {
        e.preventDefault();
        toggleAutoRotate();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === "Shift") {
        shiftHeldRef.current = false;
        applyRotateSpeed();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [applyRotateSpeed, resetGlobeView, zoomGlobe, toggleAutoRotate]);

  const showGraticules = cameraAlt < 1.88;
  const imageryMode = layers.imageryMode as GlobeImageryMode;
  const atmosphere = globeAtmosphere(imageryMode);
  const showBump = imageryMode === "dark" && cameraAlt < 1.45;

  return (
    <div
      ref={wrapRef}
      tabIndex={0}
      className={`globe-console globe-console--3d globe-imagery-${imageryMode} globe-interactive globe-interactive--3d absolute inset-0 touch-none select-none outline-none ${
        isDragging ? "globe-interactive--dragging" : ""
      }`}
      onDoubleClick={resetGlobeView}
    >
      <GlobeHud
        pov={hudPov}
        cursor={cursorCoords}
        autoRotate={autoRotateOn}
        isDragging={isDragging}
        onToggleRotate={toggleAutoRotate}
        onResetView={resetGlobeView}
        onZoomIn={() => zoomGlobe(GLOBE_NAV.wheelZoomFactor)}
        onZoomOut={() => zoomGlobe(1 / GLOBE_NAV.wheelZoomFactor)}
      />
      <Globe
        ref={globeRef}
        width={dims.w}
        height={dims.h}
        onGlobeReady={handleGlobeReady}
        onGlobeClick={() => {
          stopRotation();
          onSelect(null);
          onChokepointSelect(null);
          onPortSelect(null);
          onSatelliteSelect(null);
          onVesselSelect(null);
          setSelectedConflictId(null);
          setPinnedEarthquakeId(null);
        }}
        backgroundColor="rgba(1,3,8,1)"
        globeCurvatureResolution={GLOBE_PERF.globeCurvatureResolution}
        globeImageUrl={globeImageUrl}
        bumpImageUrl={showBump ? GLOBE_BUMP_URL : undefined}
        showAtmosphere
        atmosphereColor={atmosphere.color}
        atmosphereAltitude={atmosphere.altitude}
        showGraticules={showGraticules}
        polygonsData={allPolygonFeatures}
        polygonAltitude={polygonAltitudeAccessor}
        polygonCapColor={polygonCapColorAccessor}
        polygonSideColor={polygonSideColorAccessor}
        polygonStrokeColor={polygonStrokeColorAccessor}
        polygonsTransitionDuration={0}
        onPolygonHover={(d) => {
          if (d && (isClimateFeature(d as Feature) || isDayNightFeature(d as Feature))) return;
          handlePolygonHover(d);
        }}
        onPolygonClick={(d) => {
          if (d && (isClimateFeature(d as Feature) || isDayNightFeature(d as Feature))) return;
          handlePolygonClick(d as Feature);
        }}
        polygonLabel={(d) => {
          const f = d as Feature;
          if (isDayNightFeature(f)) return "";
          const p = f.properties ?? {};
          const iso3 = isoOf(f);
          const name = String(p.ADMIN || p.NAME || iso3);
          return countryPolygonLabelHtml(name, iso3);
        }}
        pathsData={pathsData}
        onPathClick={handlePathClick}
        pathPoints="points"
        pathPointLat="lat"
        pathPointLng="lng"
        pathPointAlt="alt"
        pathColor={pathColor}
        pathStroke={pathStroke}
        pathDashLength={pathDashLength}
        pathDashGap={0.12}
        pathTransitionDuration={GLOBE_PERF.pathsTransitionMs}
        pathDashAnimateTime={pathDashAnimateTime}
        heatmapsData={heatmapLayer}
        heatmapPoints={(d: object) => (d as { points: object[] }).points}
        heatmapPointLat="lat"
        heatmapPointLng="lng"
        heatmapPointWeight="weight"
        heatmapBandwidth={1.85}
        heatmapColorSaturation={0.42}
        heatmapBaseAltitude={0.008}
        heatmapTopAltitude={0.026}
        heatmapColorFn={heatmapColorFn}
        heatmapsTransitionDuration={GLOBE_PERF.heatmapsTransitionMs}
        arcsData={arcsData}
        arcStartLat="startLat"
        arcStartLng="startLng"
        arcEndLat="endLat"
        arcEndLng="endLng"
        arcColor={arcColor}
        arcStroke={arcStroke}
        arcAltitudeAutoScale={0.48}
        arcDashLength={0.55}
        arcDashGap={1.4}
        arcDashInitialGap={arcDashInitialGap}
        arcDashAnimateTime={arcDashAnimateTime}
        objectsData={EMPTY_GLOBE_OBJECTS}
        objectLat="lat"
        objectLng="lng"
        objectAltitude={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "conflict") {
            return o.id === selectedConflictId ? 0.058 : 0.045;
          }
          if (o.objectKind === "vessel") return 0.014;
          if (o.objectKind === "cyclone") return 0.055;
          return satAlt(o.altKm);
        }}
        objectRotation={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "conflict") return { y: 0 };
          if (o.objectKind === "vessel") {
            const h = o.heading ?? o.course ?? 0;
            return { y: h, z: 4 };
          }
          if (o.objectKind === "cyclone") {
            return { z: cyclonePhaseRef.current * 360 * 2 };
          }
          if (o.objectKind === "satellite") {
            return { y: (o.noradId * 37) % 360, x: 18, z: 6 };
          }
          return { y: 0 };
        }}
        objectThreeObject={objectThreeObject}
        objectLabel={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "conflict") {
            return conflictPopupHtml(o);
          }
          if (o.objectKind === "cyclone") {
            return `<div style="font-family:monospace;background:rgba(12,8,4,0.94);border:1px solid rgba(249,115,22,0.55);padding:6px 10px;color:#fed7aa;font-size:11px;border-radius:3px;max-width:260px">
              <div style="color:#f97316;font-weight:700;letter-spacing:0.06em">CYCLONE</div>
              <div style="margin-top:3px;font-size:12px;color:#e2e8f0">${o.name}</div>
            </div>`;
          }
          if (o.objectKind === "vessel") {
            const color = vesselKindColor(o.kind);
            const label = vesselKindLabel(o.kind);
            return `<div style="font-family:monospace;background:rgba(6,10,18,0.92);border:1px solid ${color}88;padding:4px 10px;color:#e2e8f0;font-size:10px;border-radius:999px;white-space:nowrap;pointer-events:none">
              <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${color};margin-right:6px;vertical-align:middle"></span>
              <span style="color:${color};font-weight:600;letter-spacing:0.04em">${label}</span>
            </div>`;
          }
          return `<div style="font-family:monospace;background:rgba(8,6,18,0.94);border:1px solid rgba(167,139,250,0.45);padding:5px 9px;color:#d8d0e8;font-size:11px;border-radius:2px;max-width:240px">
            <div style="color:#c4b5fd;font-weight:600">${o.name}</div>
            <div style="opacity:0.75;margin-top:2px">NORAD ${o.noradId} · ${Math.round(o.altKm)} km alt</div>
            <div style="opacity:0.65;margin-top:2px;font-size:10px">${Math.abs(o.lat).toFixed(2)}°${o.lat >= 0 ? "N" : "S"}, ${Math.abs(o.lng).toFixed(2)}°${o.lng >= 0 ? "E" : "W"}</div>
            <div style="opacity:0.5;font-size:10px;margin-top:2px">click for live telemetry</div>
          </div>`;
        }}
        onObjectClick={handleObjectClick}
        labelsData={globeLabels}
        labelLat="lat"
        labelLng="lng"
        labelText="text"
        labelSize="size"
        labelColor={labelColorAccessor}
        labelResolution={2}
        labelIncludeDot={false}
        labelAltitude={0.014}
        labelsTransitionDuration={0}
        pointsData={allPoints}
        pointsMerge
        pointsTransitionDuration={GLOBE_PERF.pointsTransitionMs}
        onPointHover={(d: object | null) => {
          if (!d) {
            setHoveredPointKey(null);
            return;
          }
          const p = d as MapPoint;
          if (isChokepointPoint(p)) setHoveredPointKey(`choke:${p.id}`);
          else if (isPortPoint(p)) setHoveredPointKey(`port:${p.id}`);
          else if (isNodePoint(p)) setHoveredPointKey(`node:${p.id}`);
          else if (isEarthEventPoint(p)) setHoveredPointKey(`ev:${p.id}`);
          else if (isEarthquakePoint(p)) setHoveredPointKey(`eq:${p.id}`);
          else setHoveredPointKey(null);
        }}
        pointLat="lat"
        pointLng="lng"
        pointAltitude={0}
        pointRadius={(d) => {
          const p = d as MapPoint;
          const hoverKey = isChokepointPoint(p)
            ? `choke:${p.id}`
            : isPortPoint(p)
              ? `port:${p.id}`
              : isNodePoint(p)
                ? `node:${p.id}`
                : isEarthEventPoint(p)
                  ? `ev:${p.id}`
                  : isEarthquakePoint(p)
                    ? `eq:${p.id}`
                    : "";
          const hovered = hoverKey && hoveredPointKey === hoverKey;
          if (isEarthquakePoint(p)) {
            const base = 0.05 + Math.min(0.06, p.magnitude * 0.012);
            return hovered || pinnedEarthquakeId === p.id ? base + 0.04 : base;
          }
          if (isEarthEventPoint(p)) return hovered ? 0.1 : 0.07;
          if (isChokepointPoint(p)) {
            if (p.isSelected) return 0.12;
            if (hovered) return 0.1;
            return 0.08;
          }
          if (isPortPoint(p)) {
            if (p.isSelected) return 0.1;
            if (hovered) return 0.09;
            return 0.07;
          }
          if (p.isSelected) return 0.1;
          if (hovered) return 0.09;
          return 0.06;
        }}
        pointResolution={GLOBE_PERF.pointResolution}
        pointColor={(d) => {
          const p = d as MapPoint;
          if (isEarthquakePoint(p)) return earthquakeMagnitudeColor(p.magnitude);
          if (isEarthEventPoint(p)) return "#f97316";
          if (isChokepointPoint(p)) {
            if (p.isSelected) return "#fef3c7";
            return chokeStatusColor(p.status);
          }
          if (isPortPoint(p)) {
            if (p.isSelected) return "#cbd5e1";
            return zoneStatusColor(p.status, "port");
          }
          if (p.isSelected) return "#93c5fd";
          return "#7eb8ff";
        }}
        pointLabel={(d) => {
          const p = d as MapPoint;
          if (isEarthquakePoint(p)) {
            return earthquakePopupHtml(p);
          }
          if (isEarthEventPoint(p)) {
            return `<div style="font-family:monospace;background:rgba(12,8,4,0.94);border:1px solid rgba(249,115,22,0.55);padding:6px 10px;color:#fed7aa;font-size:11px;border-radius:3px;max-width:260px">
              <div style="color:#f97316;font-weight:700;letter-spacing:0.06em">EONET · ${p.category}</div>
              <div style="margin-top:3px;font-size:12px;color:#e2e8f0">${p.name}</div>
            </div>`;
          }
          if (isChokepointPoint(p)) {
            const c = chokeStatusColor(p.status);
            const cp = chokeBoard?.chokepoints.find((x) => x.id === p.id);
            const draft =
              layers.showWaterLevels &&
              cp &&
              WATER_RING_CHOKE_IDS.has(cp.id) &&
              (cp.draftRestrictionPct ?? 0) > 0
                ? `<div style="opacity:0.7;font-size:10px;margin-top:2px">Draft restriction ${cp.draftRestrictionPct}%</div>`
                : "";
            return `<div style="font-family:monospace;background:rgba(6,10,16,0.94);border:1px solid ${c}88;padding:6px 10px;color:#e2e8f0;font-size:11px;border-radius:3px;max-width:240px">
              <div style="color:${c};font-weight:700;letter-spacing:0.06em">⬡ CHOKEPOINT · ${p.status}</div>
              <div style="margin-top:3px;font-size:12px">${p.name}</div>
              ${draft}
              <div style="opacity:0.55;font-size:10px;margin-top:3px">click corridor · zoom in for flat detail map</div>
            </div>`;
          }
          if (isPortPoint(p)) {
            const c = zoneStatusColor(p.status, "port");
            return `<div style="font-family:monospace;background:rgba(6,10,16,0.94);border:1px solid ${c}88;padding:6px 10px;color:#e2e8f0;font-size:11px;border-radius:3px;max-width:240px">
              <div style="color:${c};font-weight:700;letter-spacing:0.06em">⚓ PORT · ${p.status}</div>
              <div style="margin-top:3px;font-size:12px">${p.name}</div>
              <div style="opacity:0.55;font-size:10px;margin-top:3px">click harbor · zoom in for flat detail map</div>
            </div>`;
          }
          const tag = p.kind === "city" ? "◆ City" : "▣ Nation";
          const sub = p.kind === "city" ? `${p.countryName} · ${p.iso3}` : p.iso3;
          return `<div style="font-family:monospace;background:rgba(4,8,14,0.92);border:1px solid rgba(110,160,210,0.35);padding:4px 8px;color:#b8c8d8;font-size:11px;border-radius:2px">
            <span style="color:#7eb8ff">${tag}</span> · ${p.name}
            <span style="opacity:0.5"> · ${sub}</span></div>`;
        }}
        onPointClick={handlePointClick}
        ringsData={rings}
        ringColor={(d: object) => {
          const ring = d as GlobeRing;
          if (ring.ringKind === "water" && ring.draftRestrictionPct != null) {
            return waterRestrictionColor(ring.draftRestrictionPct);
          }
          if (ring.ringKind === "conflict" && ring.conflictColor) {
            return `${ring.conflictColor}99`;
          }
          const cp = chokeBoard?.chokepoints.find(
            (c) => Math.abs(c.lat - ring.lat) < 0.01 && Math.abs(c.lng - ring.lng) < 0.01
          );
          if (cp) return `${chokeStatusColor(cp.status)}99`;
          const port = portBoard?.ports.find(
            (p) => Math.abs(p.lat - ring.lat) < 0.01 && Math.abs(p.lng - ring.lng) < 0.01
          );
          if (port) return `${zoneStatusColor(port.status, "port")}99`;
          return selectedSatellite ? "rgba(167,139,250,0.6)" : "rgba(100,170,255,0.55)";
        }}
        ringMaxRadius={(d: object) => {
          const ring = d as GlobeRing;
          if (ring.ringKind === "water" && ring.draftRestrictionPct != null) {
            return waterRingMaxRadius(ring.draftRestrictionPct);
          }
          if (ring.ringKind === "conflict") return 5.2;
          return selectedChokepointId || selectedPortId ? 4.2 : 3.2;
        }}
        ringPropagationSpeed={(d: object) => {
          const ring = d as GlobeRing;
          if (ring.ringKind === "water") return 1.4;
          if (ring.ringKind === "conflict") return 2.8;
          return 2.2;
        }}
        ringRepeatPeriod={(d: object) => {
          const ring = d as GlobeRing;
          if (ring.ringKind === "water" && ring.draftRestrictionPct != null) {
            return waterRingRepeatPeriod(ring.draftRestrictionPct);
          }
          if (ring.ringKind === "conflict") return 700;
          return selectedChokepointId || selectedPortId ? 900 : 1200;
        }}
      />
      {selectedConflict && layers.showConflicts && (
        <ConflictDetailCard
          conflict={selectedConflict}
          onClose={() => setSelectedConflictId(null)}
          className="absolute right-[22%] top-[38%] z-30 max-md:right-4 max-md:top-auto max-md:bottom-24"
        />
      )}
      {pinnedEarthquake && layers.showEarthquakes && (
        <EarthquakeDetailCard
          earthquake={pinnedEarthquake}
          onClose={() => setPinnedEarthquakeId(null)}
          className="absolute left-[min(300px,26vw)] top-[16%] z-30 max-md:inset-x-4 max-md:top-auto max-md:bottom-28"
        />
      )}
    </div>
  );
}

function globePropsEqual(prev: Props, next: Props): boolean {
  if (prev.layers !== next.layers) {
    const a = prev.layers;
    const b = next.layers;
    if (
      a.mapMode !== b.mapMode ||
      a.showSatellites !== b.showSatellites ||
      a.showConflicts !== b.showConflicts ||
      a.imageryMode !== b.imageryMode ||
      a.showEarthEvents !== b.showEarthEvents ||
      a.showEarthquakes !== b.showEarthquakes ||
      a.showMaritime !== b.showMaritime ||
      a.showShips !== b.showShips ||
      a.showCables !== b.showCables ||
      a.showGlobalIncidents !== b.showGlobalIncidents ||
      a.showDayNight !== b.showDayNight ||
      a.showWaterLevels !== b.showWaterLevels ||
      a.showHeatAnomaly !== b.showHeatAnomaly ||
      a.showIceFog !== b.showIceFog ||
      a.showCyclones !== b.showCyclones
    ) {
      return false;
    }
  }
  return (
    prev.selected === next.selected &&
    prev.layers.imageryMode === next.layers.imageryMode &&
    prev.selectedSatellite?.noradId === next.selectedSatellite?.noradId &&
    prev.chokeBoard === next.chokeBoard &&
    prev.portBoard === next.portBoard &&
    prev.selectedChokepointId === next.selectedChokepointId &&
    prev.selectedPortId === next.selectedPortId &&
    prev.vessels === next.vessels &&
    prev.selectedVesselId === next.selectedVesselId &&
    prev.suppressProximity === next.suppressProximity &&
    prev.zoomOutToken === next.zoomOutToken &&
    prev.earthEvents === next.earthEvents &&
    prev.earthquakes === next.earthquakes &&
    prev.climatePack === next.climatePack
  );
}

export default memo(GlobeView, globePropsEqual);
