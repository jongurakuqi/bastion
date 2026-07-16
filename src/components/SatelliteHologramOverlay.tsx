"use client";

import { useCallback, useEffect, useRef, useState, memo } from "react";
import dynamic from "next/dynamic";
import { Vector3 } from "three";
import type { Mesh } from "three";
import type { GlobeMethods } from "react-globe.gl";
import type { Map as MapLibreMap } from "maplibre-gl";
import type {
  SatelliteCatalogEntry,
  SatelliteKind,
  SatellitePosition,
} from "@/lib/satellites";
import {
  orbitArcFromEntry,
  propagateCatalogExact,
  type SatelliteOrbitGlobePath,
} from "@/lib/satellite-client";
import { satelliteHologramMeshFor } from "@/lib/satellite-mesh";
import type { SatGlobeObject } from "@/lib/globe-object-keys";
import { GLOBE_PERF } from "@/lib/globe-perf";
import { mapZoomToGlobeAltitude } from "@/lib/osiris-globe-style";
import { satelliteGlobeAltitudeExact } from "@/lib/satellite-globe-altitude";
import {
  ensureHologramSceneLights,
  hologramObjectScale,
} from "@/lib/satellite-hologram-scene";
import { satelliteKindColor, satelliteKindLabel } from "@/lib/satellite-ui";

const Globe = dynamic(() => import("react-globe.gl"), { ssr: false });

const LIVE_PROPAGATE_MS = 100;
const ORBIT_REFRESH_MS = 90_000;
/** Screen-space radius (px) within which a click/tap selects the nearest satellite. */
const PICK_RADIUS_PX = 26;

type GlobeWithDatasets = GlobeMethods & {
  objectsData?: (data: object[]) => void;
  pathsData?: (data: object[]) => void;
  pointsData?: (data: object[]) => void;
  getCoords?: (lat: number, lng: number, alt?: number) => { x: number; y: number; z: number };
};

type Props = {
  map: MapLibreMap | null;
  active: boolean;
  catalog: SatelliteCatalogEntry[];
  selectedNoradId: number | null;
  onLivePositions?: (live: SatellitePosition[]) => void;
  onSelect?: (sat: SatellitePosition | null) => void;
};

type CardInfo = { name: string; noradId: number; kind?: SatelliteKind };

function syncMapCameraToGlobe(map: MapLibreMap, g: GlobeMethods) {
  const c = map.getCenter();
  const alt = mapZoomToGlobeAltitude(map.getZoom());
  g.pointOfView({ lat: c.lat, lng: c.lng, altitude: alt }, 0);
  const controls = g.controls() as {
    enabled: boolean;
    azimuthAngle?: number;
    polarAngle?: number;
    update?: () => void;
  };
  controls.enabled = false;
  const bearingRad = (map.getBearing() * Math.PI) / 180;
  const pitchRad = (map.getPitch() * Math.PI) / 180;
  if (typeof controls.azimuthAngle === "number") {
    controls.azimuthAngle = -bearingRad;
  }
  if (typeof controls.polarAngle === "number") {
    controls.polarAngle = Math.min(
      Math.PI - 0.04,
      Math.max(0.04, Math.PI / 2 - pitchRad * 0.82)
    );
  }
  controls.update?.();
}

/** Project a satellite's true 3D position to overlay pixel coords (matches what the eye sees). */
function projectSatToScreen(
  g: GlobeWithDatasets,
  lat: number,
  lng: number,
  alt: number,
  w: number,
  h: number,
  globeRadius: number
): { sx: number; sy: number; visible: boolean } {
  const getCoords = g.getCoords;
  const camera = g.camera?.();
  if (!getCoords || !camera) return { sx: 0, sy: 0, visible: false };
  const c = getCoords(lat, lng, alt);
  const world = new Vector3(c.x, c.y, c.z);
  const camSpace = world.clone().applyMatrix4(camera.matrixWorldInverse);
  if (camSpace.z >= 0) return { sx: 0, sy: 0, visible: false }; // behind camera
  // Hidden behind the globe?
  const cp = camera.position;
  const dx = c.x - cp.x;
  const dy = c.y - cp.y;
  const dz = c.z - cp.z;
  const a = dx * dx + dy * dy + dz * dz;
  const b = 2 * (cp.x * dx + cp.y * dy + cp.z * dz);
  const cc = cp.x * cp.x + cp.y * cp.y + cp.z * cp.z - globeRadius * globeRadius;
  const disc = b * b - 4 * a * cc;
  if (disc > 0) {
    const t = (-b - Math.sqrt(disc)) / (2 * a);
    if (t > 0.0005 && t < 0.999) return { sx: 0, sy: 0, visible: false };
  }
  const ndc = world.project(camera);
  return {
    sx: (ndc.x * 0.5 + 0.5) * w,
    sy: (-ndc.y * 0.5 + 0.5) * h,
    visible: ndc.z < 1,
  };
}

function SatelliteHologramOverlay({
  map,
  active,
  catalog,
  selectedNoradId,
  onLivePositions,
  onSelect,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const cardAltRef = useRef<HTMLSpanElement>(null);
  const cardVelRef = useRef<HTMLSpanElement>(null);
  const cardPosRef = useRef<HTMLSpanElement>(null);
  const [dims, setDims] = useState({ w: 0, h: 0 });
  const globeRef = useRef<GlobeMethods | undefined>(undefined);
  const globeReadyRef = useRef(false);
  const catalogRef = useRef(catalog);
  const selectedNoradRef = useRef(selectedNoradId);
  const onLiveRef = useRef(onLivePositions);
  const onSelectRef = useRef(onSelect);
  const mapZoomRef = useRef(2.2);
  const lastScaleZoomRef = useRef(-99);
  const globeRadiusRef = useRef(100);
  const meshByNoradRef = useRef<Map<number, import("three").Object3D>>(new Map());
  const occludeTickRef = useRef(0);
  const [cardInfo, setCardInfo] = useState<CardInfo | null>(null);
  // Stable data-object identities (keyed by NORAD) — mutate in place so globe.gl
  // reuses each mesh and only repositions it (smooth orbital motion, no rebuilds).
  const objMapRef = useRef<Map<number, SatGlobeObject>>(new Map());
  const liveRef = useRef<SatGlobeObject[]>([]);
  const [objects, setObjects] = useState<SatGlobeObject[]>([]);
  const [orbits, setOrbits] = useState<SatelliteOrbitGlobePath[]>([]);
  catalogRef.current = catalog;
  selectedNoradRef.current = selectedNoradId;
  onLiveRef.current = onLivePositions;
  onSelectRef.current = onSelect;

  const refreshOrbits = useCallback(() => {
    const sel = selectedNoradRef.current;
    if (!active || sel == null) {
      setOrbits([]);
      return;
    }
    const entry = catalogRef.current.find((c) => c.noradId === sel);
    const arc = entry ? orbitArcFromEntry(entry, new Date(), 94, 60, sel) : null;
    setOrbits(arc ? [arc] : []);
  }, [active]);

  const applyLive = useCallback((live: SatellitePosition[]) => {
    const map = objMapRef.current;
    const sel = selectedNoradRef.current;
    const seen = new Set<number>();
    for (const s of live) {
      seen.add(s.noradId);
      const existing = map.get(s.noradId);
      if (existing) {
        existing.lat = s.lat;
        existing.lng = s.lng;
        existing.altKm = s.altKm;
        existing.velocityKmS = s.velocityKmS;
        existing.headingDeg = s.headingDeg;
      } else {
        map.set(s.noradId, {
          ...s,
          objectKind: "satellite",
          isSatSelected: sel === s.noradId,
        });
      }
    }
    if (map.size > seen.size) {
      for (const id of [...map.keys()]) if (!seen.has(id)) map.delete(id);
    }
    const arr = [...map.values()];
    liveRef.current = arr;
    onLiveRef.current?.(live);
    setObjects(arr);
  }, []);

  useEffect(() => {
    if (!map) return;
    const syncZoom = () => {
      mapZoomRef.current = map.getZoom();
    };
    syncZoom();
    map.on("zoom", syncZoom);
    map.on("moveend", syncZoom);
    return () => {
      map.off("zoom", syncZoom);
      map.off("moveend", syncZoom);
    };
  }, [map]);

  // Re-anchor the selected satellite's orbit arc + rebuild its mesh styling.
  useEffect(() => {
    refreshOrbits();
    const map = objMapRef.current;
    let changed = false;
    for (const [id, obj] of map) {
      const shouldSel = id === selectedNoradId;
      if (obj.isSatSelected !== shouldSel) {
        map.set(id, { ...obj, isSatSelected: shouldSel }); // bump identity → mesh rebuild
        changed = true;
      }
    }
    if (changed) {
      const arr = [...map.values()];
      liveRef.current = arr;
      setObjects(arr);
    }
    if (selectedNoradId == null) {
      setCardInfo(null);
    } else {
      const live = map.get(selectedNoradId);
      const cat = catalogRef.current.find((c) => c.noradId === selectedNoradId);
      setCardInfo({
        name: live?.name ?? cat?.name ?? `NORAD ${selectedNoradId}`,
        noradId: selectedNoradId,
        kind: live?.kind,
      });
    }
  }, [selectedNoradId, refreshOrbits]);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(refreshOrbits, ORBIT_REFRESH_MS);
    return () => clearInterval(id);
  }, [active, refreshOrbits]);

  useEffect(() => {
    if (!active || catalog.length === 0) {
      objMapRef.current.clear();
      liveRef.current = [];
      setObjects([]);
      setOrbits([]);
      onLiveRef.current?.([]);
      return;
    }
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      if (now - last >= LIVE_PROPAGATE_MS) {
        last = now;
        applyLive(propagateCatalogExact(catalogRef.current, new Date()));
      }
      raf = requestAnimationFrame(loop);
    };
    applyLive(propagateCatalogExact(catalogRef.current, new Date()));
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active, catalog, applyLive]);

  const positionCard = useCallback(() => {
    const card = cardRef.current;
    const host = hostRef.current;
    const g = globeRef.current as GlobeWithDatasets | undefined;
    if (!card || !host || !g) return;
    const norad = selectedNoradRef.current;
    const sat =
      norad != null ? liveRef.current.find((s) => s.noradId === norad) : undefined;
    if (!sat) {
      card.style.display = "none";
      return;
    }
    const proj = projectSatToScreen(
      g,
      sat.lat,
      sat.lng,
      satelliteGlobeAltitudeExact(sat.altKm),
      host.clientWidth,
      host.clientHeight,
      globeRadiusRef.current
    );
    if (!proj.visible) {
      card.style.display = "none";
      return;
    }
    card.style.display = "block";
    card.style.left = `${proj.sx}px`;
    card.style.top = `${proj.sy}px`;
    if (cardAltRef.current)
      cardAltRef.current.textContent = `${Math.round(sat.altKm).toLocaleString()} km`;
    if (cardVelRef.current)
      cardVelRef.current.textContent =
        sat.velocityKmS != null ? `${sat.velocityKmS.toFixed(2)} km/s` : "—";
    if (cardPosRef.current)
      cardPosRef.current.textContent = `${sat.lat.toFixed(2)}°, ${sat.lng.toFixed(2)}°`;
  }, []);

  // Keep holograms eye-catching at any zoom: 3D perspective shrinks far objects,
  // so re-scale them when the map zoom changes (cheap, only on change).
  const rescaleForZoom = useCallback(() => {
    const z = mapZoomRef.current;
    if (Math.abs(z - lastScaleZoomRef.current) < 0.04) return;
    lastScaleZoomRef.current = z;
    const scene = globeRef.current?.scene();
    scene?.traverse((obj) => {
      const u = obj.userData;
      if (u?.hologram) {
        obj.scale.setScalar(
          hologramObjectScale(z, u.altKm ?? 550, !!u.selected) * (u.kindMul ?? 0.84)
        );
      }
    });
  }, []);

  // Hide satellites on the far side of the globe so the scene reads correctly
  // (showGlobe is false, so there is no depth buffer to occlude them for us).
  const cullOccluded = useCallback(() => {
    const g = globeRef.current as GlobeWithDatasets | undefined;
    const getCoords = g?.getCoords;
    const cam = g?.camera?.();
    if (!g || !getCoords || !cam) return;
    const R = globeRadiusRef.current;
    const cx = cam.position.x;
    const cy = cam.position.y;
    const cz = cam.position.z;
    const cc = cx * cx + cy * cy + cz * cz - R * R;
    for (const sat of liveRef.current) {
      const mesh = meshByNoradRef.current.get(sat.noradId);
      if (!mesh) continue;
      const p = getCoords(sat.lat, sat.lng, satelliteGlobeAltitudeExact(sat.altKm));
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dz = p.z - cz;
      const a = dx * dx + dy * dy + dz * dz;
      const b = 2 * (cx * dx + cy * dy + cz * dz);
      const disc = b * b - 4 * a * cc;
      let occluded = false;
      if (disc > 0) {
        const t = (-b - Math.sqrt(disc)) / (2 * a);
        if (t > 0.0005 && t < 0.999) occluded = true;
      }
      if (mesh.visible === occluded) mesh.visible = !occluded;
    }
  }, []);

  useEffect(() => {
    if (!map || !active) return;
    let raf = 0;
    const loop = () => {
      if (map && globeRef.current) {
        syncMapCameraToGlobe(map, globeRef.current);
        rescaleForZoom();
        const now = performance.now();
        if (now - occludeTickRef.current > 80) {
          occludeTickRef.current = now;
          cullOccluded();
        }
        positionCard();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [map, active, positionCard, rescaleForZoom, cullOccluded]);

  const pickNearestSat = useCallback(
    (clientX: number, clientY: number): SatGlobeObject | null => {
      const g = globeRef.current as GlobeWithDatasets | undefined;
      const host = hostRef.current;
      if (!g || !host) return null;
      const rect = host.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let best: SatGlobeObject | null = null;
      let bestD = PICK_RADIUS_PX;
      for (const sat of liveRef.current) {
        const proj = projectSatToScreen(
          g,
          sat.lat,
          sat.lng,
          satelliteGlobeAltitudeExact(sat.altKm),
          rect.width,
          rect.height,
          globeRadiusRef.current
        );
        if (!proj.visible) continue;
        const d = Math.hypot(proj.sx - px, proj.sy - py);
        if (d < bestD) {
          bestD = d;
          best = sat;
        }
      }
      return best;
    },
    []
  );

  // Click/tap a hologram (or near it) to select — works against what is drawn,
  // regardless of how high the satellite floats above its ground track.
  useEffect(() => {
    if (!map || !active) return;
    const container = map.getContainer();
    let hovering = false;
    let lastMove = 0;
    const select = (clientX: number, clientY: number, ev: Event) => {
      const sat = pickNearestSat(clientX, clientY);
      if (!sat) return false;
      ev.stopPropagation();
      ev.stopImmediatePropagation();
      ev.preventDefault();
      const { objectKind: _ok, isSatSelected: _sel, ...pos } = sat;
      void _ok;
      void _sel;
      onSelectRef.current?.(pos);
      return true;
    };
    const onClick = (ev: MouseEvent) => {
      select(ev.clientX, ev.clientY, ev);
    };
    const onMove = (ev: MouseEvent) => {
      const now = performance.now();
      if (now - lastMove < 60) return;
      lastMove = now;
      const hit = !!pickNearestSat(ev.clientX, ev.clientY);
      const canvas = map.getCanvas();
      if (hit) {
        canvas.style.cursor = "pointer";
        hovering = true;
      } else if (hovering) {
        canvas.style.cursor = "";
        hovering = false;
      }
    };
    container.addEventListener("click", onClick, true);
    container.addEventListener("mousemove", onMove);
    return () => {
      container.removeEventListener("click", onClick, true);
      container.removeEventListener("mousemove", onMove);
    };
  }, [map, active, pickNearestSat]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setDims({ w: el.clientWidth, h: el.clientHeight });
    });
    ro.observe(el);
    setDims({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const handleGlobeReady = useCallback(() => {
    const g = globeRef.current;
    if (!g || !map) return;
    globeReadyRef.current = true;
    ensureHologramSceneLights(g);
    const gd = g as GlobeWithDatasets;
    if (typeof gd.getGlobeRadius === "function") {
      globeRadiusRef.current = gd.getGlobeRadius();
    }
    g.controls().enabled = false;
    g.controls().autoRotate = false;
    syncMapCameraToGlobe(map, g);
    const canvas = g.renderer().domElement;
    canvas.style.pointerEvents = "none";
    if (catalogRef.current.length > 0) {
      refreshOrbits();
      applyLive(propagateCatalogExact(catalogRef.current, new Date()));
    }
  }, [map, applyLive, refreshOrbits]);

  const objectThreeObject = useCallback((d: object) => {
    const o = d as SatGlobeObject;
    const mesh = satelliteHologramMeshFor(o.kind, o.isSatSelected);
    // Independent geometry so globe.gl's lifecycle never disposes a shared buffer.
    mesh.traverse((child) => {
      const m = child as Mesh;
      if (m.isMesh && m.geometry) m.geometry = m.geometry.clone();
    });
    const kindMul =
      o.kind === "iss" ? 1.08 : o.kind === "station" ? 0.94 : 0.84;
    mesh.userData.hologram = true;
    mesh.userData.altKm = o.altKm;
    mesh.userData.selected = o.isSatSelected;
    mesh.userData.kindMul = kindMul;
    mesh.scale.setScalar(
      hologramObjectScale(mapZoomRef.current, o.altKm, o.isSatSelected) * kindMul
    );
    meshByNoradRef.current.set(o.noradId, mesh);
    return mesh;
  }, []);

  const objectAltitude = useCallback(
    (d: object) => satelliteGlobeAltitudeExact((d as SatGlobeObject).altKm),
    []
  );
  const objectRotation = useCallback((d: object) => {
    const yaw = (d as SatGlobeObject).headingDeg ?? 0;
    return { y: yaw, x: 14, z: 0 };
  }, []);
  const pathColor = useCallback(
    (p: object) =>
      (p as SatelliteOrbitGlobePath).isSelected
        ? "rgba(94, 234, 212, 0.8)"
        : "rgba(0, 229, 255, 0.45)",
    []
  );
  const pathStroke = useCallback(
    (p: object) => ((p as SatelliteOrbitGlobePath).isSelected ? 1 : 0.5),
    []
  );

  if (!active) return null;

  const cardColor = satelliteKindColor(cardInfo?.kind);

  return (
    <div
      ref={hostRef}
      className="satellite-hologram-overlay pointer-events-none absolute inset-0 z-[18]"
    >
      {cardInfo && (
        <div
          key={cardInfo.noradId}
          ref={cardRef}
          className="sat-track-card pointer-events-auto absolute z-[19]"
          style={{ display: "none", borderColor: `${cardColor}66` }}
          role="dialog"
          aria-label={`Satellite ${cardInfo.name}`}
        >
          <button
            type="button"
            className="sat-track-close"
            aria-label="Clear satellite"
            onClick={() => onSelectRef.current?.(null)}
          >
            ×
          </button>
          <div className="sat-track-name" style={{ color: cardColor }}>
            {cardInfo.name}
          </div>
          <div className="sat-track-kind">{satelliteKindLabel(cardInfo.kind)}</div>
          <div className="sat-track-grid">
            <span className="sat-track-k">NORAD</span>
            <span className="sat-track-v">{cardInfo.noradId}</span>
            <span className="sat-track-k">ALT</span>
            <span className="sat-track-v" ref={cardAltRef}>
              —
            </span>
            <span className="sat-track-k">VEL</span>
            <span className="sat-track-v" ref={cardVelRef}>
              —
            </span>
            <span className="sat-track-k">POS</span>
            <span className="sat-track-v" ref={cardPosRef}>
              —
            </span>
          </div>
          <span className="sat-track-stem" style={{ background: cardColor }} />
        </div>
      )}
      {dims.w > 0 && (
        <Globe
          ref={globeRef}
          width={dims.w}
          height={dims.h}
          backgroundColor="rgba(0,0,0,0)"
          showGlobe={false}
          showAtmosphere={false}
          showGraticules={false}
          globeCurvatureResolution={GLOBE_PERF.globeCurvatureResolution}
          onGlobeReady={handleGlobeReady}
          pathsData={orbits}
          pathPoints="points"
          pathPointLat="lat"
          pathPointLng="lng"
          pathPointAlt="alt"
          pathColor={pathColor}
          pathStroke={pathStroke}
          pathDashLength={0.28}
          pathDashGap={0.06}
          pathDashAnimateTime={9000}
          pathTransitionDuration={0}
          objectsData={objects}
          objectLat="lat"
          objectLng="lng"
          objectAltitude={objectAltitude}
          objectRotation={objectRotation}
          objectThreeObject={objectThreeObject}
        />
      )}
    </div>
  );
}

export default memo(SatelliteHologramOverlay);
