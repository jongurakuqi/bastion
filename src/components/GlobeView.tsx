"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { GlobeMethods } from "react-globe.gl";
import { NODES, countryByIso, type MapNode, type Bloc } from "@/lib/countries";
import type { CelesTrakGroup, OrbitPath, SatelliteCatalogEntry, SatellitePosition } from "@/lib/satellites";
import { clearSatRecCache, propagateCatalog } from "@/lib/satellite-client";
import { satelliteMeshFor } from "@/lib/satellite-mesh";
import { shipMeshFor } from "@/lib/ship-mesh";
import { vesselKindColor, vesselKindLabel } from "@/lib/vessel-styles";
import type { VesselPosition } from "@/lib/marinetraffic";
import type { NexusState } from "@/components/NexusPanel";
import type { TradePartner } from "@/lib/trade";
import type { ChokepointBoard, ChokepointId, ChokepointStatus } from "@/lib/chokepoints";
import { CHOKEPOINT_HUB_ARCS, statusColor } from "@/lib/chokepoints";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

const GEOJSON_URL =
  "https://raw.githubusercontent.com/vasturiano/react-globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson";

const GLOBE_IMG = "//unpkg.com/three-globe/example/img/earth-dark.jpg";
const BUMP_IMG = "//unpkg.com/three-globe/example/img/earth-topology.png";

type Props = {
  selected: MapNode | null;
  onSelect: (n: MapNode | null) => void;
  nexus: NexusState;
  selectedSatellite: SatellitePosition | null;
  onSatelliteSelect: (s: SatellitePosition | null) => void;
  onSatelliteCount: (n: number) => void;
  onSatelliteLoading: (v: boolean) => void;
  onSatelliteLiveUpdate?: (s: SatellitePosition) => void;
  chokeBoard: ChokepointBoard | null;
  selectedChokepointId: ChokepointId | null;
  onChokepointSelect: (id: ChokepointId | null) => void;
  vessels: VesselPosition[];
  selectedVesselId: string | null;
  onVesselSelect: (id: string | null) => void;
};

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
type MapPoint = NodePoint | ChokepointPoint;
type SatObject = SatellitePosition & { objectKind: "satellite"; isSatSelected: boolean };
type VesselObject = VesselPosition & { objectKind: "vessel"; isSelected: boolean };
type GlobeObject = SatObject | VesselObject;

type CorridorPath = {
  pathKind: "corridor";
  id: string;
  status: ChokepointStatus;
  isSelected: boolean;
  points: { lat: number; lng: number; alt: number }[];
};

type GlobePath = (OrbitPath & { pathKind: "orbit"; isSelected: boolean }) | CorridorPath;

type ArcDatum = {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  chokeStatus?: ChokepointStatus;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Feature = any;

const HUBS: Record<string, [number, number]> = {
  NYC: [40.71, -74.01], LON: [51.5, -0.13], FRA: [50.11, 8.68],
  TOK: [35.68, 139.69], SIN: [1.35, 103.82], SHA: [31.23, 121.47],
  DXB: [25.2, 55.27], HKG: [22.32, 114.17], SYD: [-33.87, 151.21], SAO: [-23.55, -46.63],
};
const HUB_PAIRS = [
  ["NYC", "LON"], ["LON", "FRA"], ["FRA", "DXB"], ["DXB", "SIN"], ["SIN", "HKG"],
  ["HKG", "SHA"], ["SHA", "TOK"], ["TOK", "SYD"], ["NYC", "SAO"], ["LON", "NYC"],
  ["SIN", "TOK"], ["FRA", "SHA"], ["NYC", "TOK"], ["LON", "SIN"],
  ["NYC", "DXB"], ["LON", "DXB"], ["DXB", "LON"], ["SYD", "SIN"], ["SAO", "NYC"],
];
const HUB_ARCS: ArcDatum[] = HUB_PAIRS.map(([a, b]) => ({
  startLat: HUBS[a][0], startLng: HUBS[a][1], endLat: HUBS[b][0], endLng: HUBS[b][1],
}));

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

function regionColor(v: number | undefined, hovered: boolean, isSelected: boolean): string {
  if (isSelected) return "rgba(55, 115, 175, 0.38)";
  if (hovered) return "rgba(45, 85, 125, 0.28)";
  if (v === undefined) return "rgba(28, 42, 58, 0.16)";
  let r: number, g: number, b: number;
  if (v < -1) [r, g, b] = [120, 55, 55];
  else if (v < 1) [r, g, b] = [110, 75, 45];
  else if (v < 3) [r, g, b] = [95, 90, 45];
  else if (v < 5) [r, g, b] = [50, 95, 65];
  else [r, g, b] = [40, 105, 90];
  return `rgba(${r},${g},${b},0.24)`;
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

function corridorColor(status: ChokepointStatus, selected: boolean): [string, string, string] {
  const palette: Record<ChokepointStatus, string> = {
    NORMAL: "52,211,153",
    WATCH: "251,191,36",
    ALERT: "248,113,113",
  };
  const rgb = palette[status];
  const mid = selected ? 0.92 : status === "NORMAL" ? 0.25 : 0.78;
  return [
    `rgba(${rgb},0.05)`,
    `rgba(${rgb},${mid})`,
    `rgba(${rgb},0.05)`,
  ];
}

export default function GlobeView({
  selected,
  onSelect,
  nexus,
  selectedSatellite,
  onSatelliteSelect,
  onSatelliteCount,
  onSatelliteLoading,
  onSatelliteLiveUpdate,
  chokeBoard,
  selectedChokepointId,
  onChokepointSelect,
  vessels,
  selectedVesselId,
  onVesselSelect,
}: Props) {
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const catalogRef = useRef<SatelliteCatalogEntry[]>([]);
  const selectedNoradRef = useRef<number | null>(null);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const [dims, setDims] = useState({ w: 800, h: 600 });
  const [features, setFeatures] = useState<Feature[]>([]);
  const [metric, setMetric] = useState<Record<string, number>>({});
  const [hover, setHover] = useState<Feature | null>(null);
  const [tradePartners, setTradePartners] = useState<TradePartner[]>([]);
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
  const [orbitPaths, setOrbitPaths] = useState<OrbitPath[]>([]);
  const [selectedOrbit, setSelectedOrbit] = useState<OrbitPath | null>(null);

  const stopRotation = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    g.controls().autoRotate = false;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      if (!selected && !selectedSatellite && globeRef.current) {
        globeRef.current.controls().autoRotate = true;
      }
    }, 50000);
  }, [selected, selectedSatellite]);

  const loadSatellites = useCallback(async () => {
    if (!nexus.showSatellites) {
      setSatellites([]);
      setOrbitPaths([]);
      catalogRef.current = [];
      clearSatRecCache();
      setCatalogVersion(0);
      onSatelliteCount(0);
      return;
    }
    onSatelliteLoading(true);
    try {
      const orbitsQ = nexus.showOrbits ? "all" : "0";
      const res = await fetch(`/api/satellites?group=${nexus.group}&orbits=${orbitsQ}`);
      if (!res.ok) throw new Error("satellites fetch failed");
      const data = (await res.json()) as {
        satellites: SatellitePosition[];
        orbits: OrbitPath[];
        catalog: SatelliteCatalogEntry[];
      };
      catalogRef.current = data.catalog || [];
      clearSatRecCache();
      setSatellites(propagateCatalog(catalogRef.current));
      setOrbitPaths(data.orbits || []);
      setCatalogVersion((v) => v + 1);
      onSatelliteCount(catalogRef.current.length || data.satellites?.length || 0);
    } catch {
      setSatellites([]);
      setOrbitPaths([]);
      catalogRef.current = [];
      onSatelliteCount(0);
    } finally {
      onSatelliteLoading(false);
    }
  }, [nexus.showSatellites, nexus.showOrbits, nexus.group, onSatelliteCount, onSatelliteLoading]);

  useEffect(() => {
    selectedNoradRef.current = selectedSatellite?.noradId ?? null;
  }, [selectedSatellite]);

  useEffect(() => {
    if (!nexus.showSatellites || catalogVersion === 0) return;
    const tick = () => {
      const live = propagateCatalog(catalogRef.current);
      setSatellites(live);
      const norad = selectedNoradRef.current;
      if (norad && onSatelliteLiveUpdate) {
        const match = live.find((s) => s.noradId === norad);
        if (match) onSatelliteLiveUpdate(match);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [nexus.showSatellites, nexus.group, catalogVersion, onSatelliteLiveUpdate]);

  useEffect(() => {
    loadSatellites();
    if (!nexus.showSatellites) return;
    const id = setInterval(loadSatellites, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, [loadSatellites, nexus.showSatellites]);

  useEffect(() => {
    if (!selectedSatellite) {
      setSelectedOrbit(null);
      return;
    }
    let cancelled = false;
    const group = (selectedSatellite.group || nexus.group) as CelesTrakGroup;
    fetch(`/api/satellites?group=${group}&norad=${selectedSatellite.noradId}`)
      .then((r) => r.json())
      .then((j) => {
        if (!cancelled && j.orbit) setSelectedOrbit(j.orbit as OrbitPath);
      })
      .catch(() => !cancelled && setSelectedOrbit(null));
    return () => {
      cancelled = true;
    };
  }, [selectedSatellite, nexus.group]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setDims({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setDims({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let on = true;
    fetch(GEOJSON_URL)
      .then((r) => r.json())
      .then((geo) => on && setFeatures((geo.features || []).filter((f: Feature) => isoOf(f) !== "ATA")))
      .catch(() => {});
    fetch("/api/world-metrics?metric=gdpGrowth")
      .then((r) => r.json())
      .then((j) => on && setMetric(j.values || {}))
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
    g.controls().autoRotate = !selected && !selectedSatellite && !selectedChokepointId;
    if (selectedSatellite) {
      g.pointOfView(
        { lat: selectedSatellite.lat, lng: selectedSatellite.lng, altitude: 1.65 },
        1100
      );
    } else if (selectedChokepointId && chokeBoard) {
      const cp = chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId);
      if (cp) {
        g.pointOfView({ lat: cp.lat, lng: cp.lng, altitude: 1.35 }, 1000);
      }
    } else if (selected) {
      g.pointOfView({ lat: selected.lat, lng: selected.lng, altitude: 2.05 }, 1200);
    }
  }, [selected, selectedSatellite, selectedChokepointId, chokeBoard]);

  const nodePoints = useMemo<NodePoint[]>(
    () =>
      NODES.map((n) => ({
        ...n,
        pointKind: "node" as const,
        isSelected:
          selected != null &&
          selected.iso3 === n.iso3 &&
          (selected.kind === "city" ? selected.name === n.name : n.kind === "country"),
      })),
    [selected]
  );

  const chokepointPoints = useMemo<ChokepointPoint[]>(() => {
    if (!chokeBoard) return [];
    return chokeBoard.chokepoints.map((c) => ({
      pointKind: "chokepoint" as const,
      id: c.id,
      name: c.name,
      lat: c.lat,
      lng: c.lng,
      status: c.status,
      isSelected: selectedChokepointId === c.id,
    }));
  }, [chokeBoard, selectedChokepointId]);

  const allPoints = useMemo<MapPoint[]>(
    () => [...nodePoints, ...chokepointPoints],
    [nodePoints, chokepointPoints]
  );

  const satObjects = useMemo<SatObject[]>(
    () =>
      nexus.showSatellites
        ? satellites.map((s) => ({
            ...s,
            objectKind: "satellite" as const,
            isSatSelected: selectedSatellite?.noradId === s.noradId,
          }))
        : [],
    [satellites, nexus.showSatellites, selectedSatellite]
  );

  const vesselObjects = useMemo<VesselObject[]>(() => {
    let list = vessels;
    const max = 160;
    if (list.length > max) {
      const focus = selectedChokepointId
        ? list.filter((v) => v.chokepointId === selectedChokepointId)
        : [];
      const tankers = list.filter(
        (v) => v.kind === "tanker" || v.kind === "lng"
      );
      const pool = [...new Map([...focus, ...tankers, ...list].map((v) => [v.id, v])).values()];
      const step = pool.length / max;
      list = Array.from({ length: max }, (_, i) => pool[Math.floor(i * step)]);
    }
    return list.map((v) => ({
      ...v,
      objectKind: "vessel" as const,
      isSelected: selectedVesselId === v.id,
    }));
  }, [vessels, selectedChokepointId, selectedVesselId]);

  const globeObjects = useMemo<GlobeObject[]>(
    () => [...vesselObjects, ...satObjects],
    [vesselObjects, satObjects]
  );

  const objectThreeObject = useCallback((d: object) => {
    const o = d as GlobeObject;
    if (o.objectKind === "vessel") {
      return shipMeshFor(o.kind, o.isSelected);
    }
    return satelliteMeshFor(o.kind, o.isSatSelected);
  }, []);

  const rings = useMemo(() => {
    const out: { lat: number; lng: number }[] = [];
    if (selectedSatellite) {
      out.push({ lat: selectedSatellite.lat, lng: selectedSatellite.lng });
    } else if (selectedChokepointId && chokeBoard) {
      const cp = chokeBoard.chokepoints.find((c) => c.id === selectedChokepointId);
      if (cp) out.push({ lat: cp.lat, lng: cp.lng });
    } else if (selected) {
      out.push({ lat: selected.lat, lng: selected.lng });
    }
    for (const cp of chokeBoard?.chokepoints ?? []) {
      if (cp.status === "NORMAL" && cp.id !== selectedChokepointId) continue;
      if (selectedChokepointId === cp.id) continue;
      out.push({ lat: cp.lat, lng: cp.lng });
    }
    return out;
  }, [selected, selectedSatellite, selectedChokepointId, chokeBoard]);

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
    const paths: GlobePath[] = [];

    for (const cp of chokeBoard?.chokepoints ?? []) {
      const isSel = cp.id === selectedChokepointId;
      paths.push({
        pathKind: "corridor",
        id: cp.id,
        status: cp.status,
        isSelected: isSel,
        points: cp.corridor.map((p) => ({
          ...p,
          alt: isSel ? 0.05 : cp.status === "ALERT" ? 0.04 : 0.028,
        })),
      });
    }

    if (!nexus.showSatellites) return paths;
    const seen = new Set<number>();

    if (selectedOrbit) {
      paths.push({ ...selectedOrbit, pathKind: "orbit", isSelected: true });
      seen.add(selectedOrbit.noradId);
    }

    if (nexus.showOrbits) {
      for (const p of orbitPaths) {
        if (seen.has(p.noradId)) continue;
        paths.push({ ...p, pathKind: "orbit", isSelected: false });
        seen.add(p.noradId);
      }
    }

    return paths;
  }, [
    chokeBoard,
    selectedChokepointId,
    nexus.showSatellites,
    nexus.showOrbits,
    orbitPaths,
    selectedOrbit,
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
    }));
  }, [selectedChokepointId, chokeBoard]);

  const arcsData = useMemo(() => {
    const base = tradeArcs.length > 0 ? [...HUB_ARCS, ...tradeArcs] : HUB_ARCS;
    return [...base, ...chokeArcs];
  }, [tradeArcs, chokeArcs]);

  const handlePolygonClick = (feat: Feature) => {
    stopRotation();
    onSatelliteSelect(null);
    onChokepointSelect(null);
    const iso = isoOf(feat);
    if (!iso) return;
    const known = countryByIso(iso);
    const c = centroid(feat);
    const p = feat.properties ?? {};
    onSelect({
      id: `poly:${iso}`,
      name: known?.name || p.ADMIN || p.NAME || iso,
      iso3: iso,
      countryName: known?.name || p.ADMIN || p.NAME || iso,
      lat: c.lat,
      lng: c.lng,
      region: known?.region || p.CONTINENT || "—",
      bloc: (known?.bloc || "OTHER") as Bloc,
      kind: "country",
    });
  };

  const handlePointClick = (d: object) => {
    stopRotation();
    if (isChokepointPoint(d)) {
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(null);
      onChokepointSelect(selectedChokepointId === d.id ? null : d.id);
      return;
    }
    if (isNodePoint(d)) {
      onChokepointSelect(null);
      onVesselSelect(null);
      onSatelliteSelect(null);
      onSelect(d);
    }
  };

  const handleObjectClick = (d: object) => {
    stopRotation();
    const o = d as GlobeObject;
    if (o.objectKind === "vessel") {
      onChokepointSelect(o.chokepointId);
      onSatelliteSelect(null);
      onSelect(null);
      onVesselSelect(selectedVesselId === o.id ? null : o.id);
      return;
    }
    onChokepointSelect(null);
    onVesselSelect(null);
    onSatelliteSelect({
      id: o.id,
      name: o.name,
      noradId: o.noradId,
      lat: o.lat,
      lng: o.lng,
      altKm: o.altKm,
      velocityKmS: o.velocityKmS,
      group: o.group || nexus.group,
    });
  };

  const handleGlobeReady = useCallback(() => {
    const g = globeRef.current;
    if (!g) return;
    const controls = g.controls();
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.22;
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 130;
    controls.maxDistance = 420;
    g.pointOfView({ altitude: 2.2 });
    controls.addEventListener("start", stopRotation);

    const mat = (g as unknown as { globeMaterial?: () => Record<string, unknown> }).globeMaterial?.();
    if (mat) {
      mat.bumpScale = 8;
      mat.shininess = 4;
      import("three").then(({ Color }) => {
        mat.color = new Color(0x182030);
        mat.emissiveIntensity = 0;
        mat.needsUpdate = true;
      }).catch(() => {});
    }
  }, [stopRotation]);

  return (
    <div ref={wrapRef} className="globe-tactical absolute inset-0 touch-none">
      <Globe
        ref={globeRef}
        width={dims.w}
        height={dims.h}
        onGlobeReady={handleGlobeReady}
        backgroundColor="rgba(2,4,8,1)"
        globeImageUrl={GLOBE_IMG}
        bumpImageUrl={BUMP_IMG}
        showAtmosphere
        atmosphereColor="#7eb8ff"
        atmosphereAltitude={0.12}
        showGraticules={false}
        polygonsData={features}
        polygonAltitude={(d) => {
          const iso = isoOf(d as Feature);
          if (selected?.iso3 === iso) return 0.035;
          return hover === d ? 0.028 : 0.006;
        }}
        polygonCapColor={(d) => {
          const iso = isoOf(d as Feature);
          return regionColor(metric[iso], hover === d, selected?.iso3 === iso);
        }}
        polygonSideColor={() => "rgba(80,120,160,0.12)"}
        polygonStrokeColor={(d) => {
          const iso = isoOf(d as Feature);
          return selected?.iso3 === iso
            ? "rgba(110,170,230,0.55)"
            : "rgba(70,100,130,0.22)";
        }}
        polygonsTransitionDuration={500}
        onPolygonHover={(d) => setHover((d as Feature) ?? null)}
        onPolygonClick={(d) => handlePolygonClick(d as Feature)}
        polygonLabel={(d) => {
          const f = d as Feature;
          const iso = isoOf(f);
          const v = metric[iso];
          const p = f.properties ?? {};
          return `<div style="font-family:monospace;background:rgba(4,8,14,0.94);border:1px solid rgba(110,160,210,0.4);padding:6px 10px;color:#b8c8d8;font-size:11px;border-radius:2px">
            <div style="color:#7eb8ff;letter-spacing:0.08em;font-weight:600">${p.ADMIN || p.NAME || iso}</div>
            <div style="opacity:0.75;margin-top:2px">GDP growth: ${v === undefined ? "n/a" : v.toFixed(1) + "%"}</div>
            <div style="opacity:0.45;font-size:10px;margin-top:3px">click for Supernova Wisdom</div>
          </div>`;
        }}
        pathsData={pathsData}
        pathPoints="points"
        pathPointLat="lat"
        pathPointLng="lng"
        pathPointAlt="alt"
        pathColor={(d: object) => {
          const p = d as GlobePath;
          if (p.pathKind === "corridor") {
            return corridorColor(p.status, p.isSelected);
          }
          return p.isSelected
            ? ["rgba(167,139,250,0.05)", "rgba(196,181,253,0.95)", "rgba(167,139,250,0.05)"]
            : ["rgba(120,140,180,0.02)", "rgba(150,170,200,0.35)", "rgba(120,140,180,0.02)"];
        }}
        pathStroke={(d: object) => {
          const p = d as GlobePath;
          if (p.pathKind === "corridor") {
            if (p.isSelected) return 1.45;
            if (p.status === "ALERT") return 1.15;
            if (p.status === "WATCH") return 0.85;
            return 0.35;
          }
          return p.isSelected ? 1.1 : 0.35;
        }}
        pathDashLength={0.55}
        pathDashGap={0.12}
        pathDashAnimateTime={(d: object) =>
          (d as GlobePath).pathKind === "corridor" ? 6000 : 12000
        }
        arcsData={arcsData}
        arcStartLat="startLat"
        arcStartLng="startLng"
        arcEndLat="endLat"
        arcEndLng="endLng"
        arcColor={(d: object) => {
          const arc = d as ArcDatum;
          if (arc.chokeStatus) {
            const rgb =
              arc.chokeStatus === "ALERT"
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
          return ARC_GREY;
        }}
        arcStroke={(d: object) => ((d as ArcDatum).chokeStatus ? 0.5 : 0.22)}
        arcAltitudeAutoScale={0.48}
        arcDashLength={0.55}
        arcDashGap={1.4}
        arcDashInitialGap={() => Math.random() * 4}
        arcDashAnimateTime={() => 4200}
        objectsData={globeObjects}
        objectLat="lat"
        objectLng="lng"
        objectAltitude={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "vessel") return 0.014;
          return satAlt(o.altKm);
        }}
        objectRotation={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "vessel") {
            const h = o.heading ?? o.course ?? 0;
            return { y: h, z: 4 };
          }
          return { y: (o.noradId * 37) % 360, x: 12 };
        }}
        objectThreeObject={objectThreeObject}
        objectLabel={(d) => {
          const o = d as GlobeObject;
          if (o.objectKind === "vessel") {
            const color = vesselKindColor(o.kind);
            const label = vesselKindLabel(o.kind);
            return `<div style="font-family:monospace;background:rgba(6,10,18,0.92);border:1px solid ${color}88;padding:4px 10px;color:#e2e8f0;font-size:10px;border-radius:999px;white-space:nowrap;pointer-events:none">
              <span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${color};margin-right:6px;vertical-align:middle"></span>
              <span style="color:${color};font-weight:600;letter-spacing:0.04em">${label}</span>
            </div>`;
          }
          return `<div style="font-family:monospace;background:rgba(8,6,18,0.94);border:1px solid rgba(167,139,250,0.45);padding:5px 9px;color:#d8d0e8;font-size:11px;border-radius:2px;max-width:220px">
            <div style="color:#c4b5fd;font-weight:600">${o.name}</div>
            <div style="opacity:0.75;margin-top:2px">NORAD ${o.noradId} · ${Math.round(o.altKm)} km</div>
            <div style="opacity:0.5;font-size:10px;margin-top:2px">click for full trajectory</div>
          </div>`;
        }}
        onObjectClick={handleObjectClick}
        pointsData={allPoints}
        pointLat="lat"
        pointLng="lng"
        pointAltitude={(d) => {
          const p = d as MapPoint;
          if (isChokepointPoint(p)) {
            if (p.isSelected) return 0.08;
            return p.status === "ALERT" ? 0.065 : p.status === "WATCH" ? 0.055 : 0.04;
          }
          if (p.isSelected) return 0.06;
          return p.kind === "city" ? 0.035 : 0.02;
        }}
        pointRadius={(d) => {
          const p = d as MapPoint;
          if (isChokepointPoint(p)) {
            if (p.isSelected) return 0.32;
            return p.status === "ALERT" ? 0.26 : p.status === "WATCH" ? 0.22 : 0.16;
          }
          if (p.isSelected) return 0.2;
          return p.kind === "city" ? 0.1 : 0.14;
        }}
        pointColor={(d) => {
          const p = d as MapPoint;
          if (isChokepointPoint(p)) {
            if (p.isSelected) return "#fef3c7";
            return statusColor(p.status);
          }
          if (p.isSelected) return "#93c5fd";
          return p.kind === "city" ? "#6eb5ff" : "#4a8fc9";
        }}
        pointResolution={16}
        pointLabel={(d) => {
          const p = d as MapPoint;
          if (isChokepointPoint(p)) {
            const c = statusColor(p.status);
            return `<div style="font-family:monospace;background:rgba(6,10,16,0.94);border:1px solid ${c}88;padding:6px 10px;color:#e2e8f0;font-size:11px;border-radius:3px;max-width:240px">
              <div style="color:${c};font-weight:700;letter-spacing:0.06em">⬡ CHOKEPOINT · ${p.status}</div>
              <div style="margin-top:3px;font-size:12px">${p.name}</div>
              <div style="opacity:0.55;font-size:10px;margin-top:3px">click for corridor intel</div>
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
          const ring = d as { lat: number; lng: number };
          const cp = chokeBoard?.chokepoints.find(
            (c) => Math.abs(c.lat - ring.lat) < 0.01 && Math.abs(c.lng - ring.lng) < 0.01
          );
          if (cp) return `${statusColor(cp.status)}99`;
          return selectedSatellite ? "rgba(167,139,250,0.6)" : "rgba(100,170,255,0.55)";
        }}
        ringMaxRadius={selectedChokepointId ? 4.2 : 3.2}
        ringPropagationSpeed={2.2}
        ringRepeatPeriod={selectedChokepointId ? 900 : 1200}
      />
    </div>
  );
}
