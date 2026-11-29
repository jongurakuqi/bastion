"use client";

import { useEffect, useRef } from "react";

import {
  applyRotation,
  clampZoom,
  DEFAULT_ROTATION,
  dragToRotation,
  type Follower,
  graticule,
  type GeoFeature,
  greatCircleArc,
  landDots,
  type LatLng,
  project,
  projectLifted,
  retarget,
  type Rotation,
  rotationFor,
  stepFollower,
  stepInertia,
  toScreen,
  type Velocity,
  ZOOM_STEP,
} from "@/lib/dashboard/globe";
import type { Place, Route } from "@/lib/scenarios/meta";

import s from "./dashboard.module.css";

export type GlobeMarker = LatLng & { id: string };

type Props = {
  markers: readonly GlobeMarker[];
  selectedId: string | null;
  selectedPlaces: readonly Place[];
  routes: readonly Route[];
  /** Places the globe eases towards: the hovered card, else the selection. */
  focus: readonly LatLng[];
  label: string;
};

const ORIENT_KEY = "bastion.dashboard.globe.v1";
const AMBER = "#f0aa3c";
const GRATICULE = graticule(30, 3);

type Live = {
  rotation: Rotation;
  zoom: number;
  follower: Follower;
  velocity: Velocity;
  dragging: boolean;
  last: { x: number; y: number; t: number } | null;
  dots: Float32Array | null;
  dirty: boolean;
};

function readOrientation(): { rotation: Rotation; zoom: number } {
  try {
    const raw = window.localStorage.getItem(ORIENT_KEY);
    if (raw) {
      const v = JSON.parse(raw) as { lon0?: unknown; lat0?: unknown; zoom?: unknown };
      if (typeof v.lon0 === "number" && typeof v.lat0 === "number" && typeof v.zoom === "number") {
        return { rotation: applyRotation({ lon0: v.lon0, lat0: v.lat0 }, 0, 0), zoom: clampZoom(v.zoom) };
      }
    }
  } catch {
    /* blocked storage: defaults */
  }
  return { rotation: DEFAULT_ROTATION, zoom: 1 };
}

function cssVar(el: Element, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

export default function PreviewGlobe({ markers, selectedId, selectedPlaces, routes, focus, label }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef<Live>({
    rotation: DEFAULT_ROTATION,
    zoom: 1,
    follower: retarget(null),
    velocity: { vLon: 0, vLat: 0 },
    dragging: false,
    last: null,
    dots: null,
    dirty: true,
  });
  const props = useRef({ markers, selectedId, selectedPlaces, routes });
  const kick = useRef<() => void>(() => {});
  const reduced = useRef(false);

  useEffect(() => {
    props.current = { markers, selectedId, selectedPlaces, routes };
    live.current.dirty = true;
    kick.current();
  }, [markers, selectedId, selectedPlaces, routes]);

  useEffect(() => {
    const L = live.current;
    if (L.dragging) return;
    const target = focus.length ? rotationFor(focus) : null;
    L.velocity = { vLon: 0, vLat: 0 };
    if (target && reduced.current) {
      L.rotation = target;
      L.follower = retarget(null);
      L.dirty = true;
    } else {
      L.follower = retarget(target, L.follower.targetZoom);
    }
    kick.current();
  }, [focus]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const L = live.current;
    const saved = readOrientation();
    L.rotation = saved.rotation;
    L.zoom = saved.zoom;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    reduced.current = motion.matches;
    const onMotion = () => {
      reduced.current = motion.matches;
    };
    motion.addEventListener("change", onMotion);

    let raf = 0;
    let prev = 0;
    let saveTimer = 0;

    const persist = () => {
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(ORIENT_KEY, JSON.stringify({ ...L.rotation, zoom: L.zoom }));
        } catch {
          /* ignore */
        }
      }, 400);
    };

    const draw = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      const radius = Math.min(w, h) * 0.42 * L.zoom;
      const accent = cssVar(canvas, "--bx-accent", "#5fe3c8");
      const text = cssVar(canvas, "--bx-text", "#eef4f3");
      const lit = cssVar(canvas, "--bx-globe-lit", "rgba(95,227,200,0.10)");
      const shade = cssVar(canvas, "--bx-globe-shade", "rgba(95,227,200,0.02)");
      const edge = cssVar(canvas, "--bx-globe-edge", "#2b3b41");
      const grid = cssVar(canvas, "--bx-globe-grid", edge);
      const land = cssVar(canvas, "--bx-globe-land", accent);
      const labelOn = cssVar(canvas, "--bx-globe-label-on", text);
      const onLight = document.documentElement.getAttribute("data-theme") === "light";
      const r = L.rotation;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      const grad = ctx.createRadialGradient(cx - radius * 0.32, cy - radius * 0.36, radius * 0.08, cx, cy, radius);
      grad.addColorStop(0, lit);
      grad.addColorStop(1, shade);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.clip();

      ctx.strokeStyle = grid;
      ctx.globalAlpha = onLight ? 0.7 : 0.5;
      ctx.lineWidth = 0.6;
      for (const line of GRATICULE) {
        ctx.beginPath();
        let pen = false;
        for (const p of line) {
          const q = project(p, r);
          if (!q.visible) {
            pen = false;
            continue;
          }
          const { sx, sy } = toScreen(q, cx, cy, radius);
          if (pen) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
          pen = true;
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      if (L.dots) {
        ctx.fillStyle = land;
        const d = L.dots;
        const size = Math.max(0.8, (onLight ? 1.25 : 1.1) * L.zoom);
        for (let k = 0; k < d.length; k += 2) {
          const q = project({ lat: d[k]!, lng: d[k + 1]! }, r);
          if (!q.visible) continue;
          ctx.globalAlpha = onLight ? 0.4 + 0.6 * q.z : 0.12 + 0.4 * q.z;
          const { sx, sy } = toScreen(q, cx, cy, radius);
          ctx.fillRect(sx - size / 2, sy - size / 2, size, size);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      const P = props.current;
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = AMBER;
      ctx.lineWidth = 1.4;
      for (const route of P.routes) {
        const a = P.selectedPlaces[route.from];
        const b = P.selectedPlaces[route.to];
        if (!a || !b) continue;
        ctx.beginPath();
        let pen = false;
        for (const p of greatCircleArc(a, b)) {
          const q = projectLifted(p, r);
          if (!q.visible) {
            pen = false;
            continue;
          }
          const { sx, sy } = toScreen(q, cx, cy, radius);
          if (pen) ctx.lineTo(sx, sy);
          else ctx.moveTo(sx, sy);
          pen = true;
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      for (const m of P.markers) {
        if (m.id === P.selectedId) continue;
        const q = project(m, r);
        if (!q.visible) continue;
        const { sx, sy } = toScreen(q, cx, cy, radius);
        ctx.fillStyle = land;
        ctx.globalAlpha = onLight ? 0.75 + 0.25 * q.z : 0.5 + 0.5 * q.z;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
      const labelled: { x: number; y: number }[] = [];
      P.selectedPlaces.forEach((p, idx) => {
        const q = project(p, r);
        if (!q.visible) return;
        const { sx, sy } = toScreen(q, cx, cy, radius);
        ctx.fillStyle = AMBER;
        ctx.beginPath();
        ctx.arc(sx, sy, idx === 0 ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = AMBER;
        ctx.globalAlpha = 0.4;
        ctx.beginPath();
        ctx.arc(sx, sy, idx === 0 ? 9 : 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (labelled.some((l) => Math.abs(l.x - sx) < 70 && Math.abs(l.y - sy) < 14)) return;
        labelled.push({ x: sx, y: sy });
        const name = p.name.toUpperCase();
        const width = ctx.measureText(name).width;
        const left = sx + 8 + width > w - 4;
        const onDisc = (sx - cx) * (sx - cx) + (sy - cy) * (sy - cy) <= radius * radius;
        ctx.fillStyle = onDisc ? labelOn : text;
        ctx.fillText(name, left ? sx - 8 - width : sx + 8, sy - 6);
      });
    };

    const frame = (t: number) => {
      raf = 0;
      const dt = prev ? Math.min(0.05, (t - prev) / 1000) : 1 / 60;
      prev = t;
      let moving = false;
      if (!L.dragging) {
        if (L.velocity.vLon || L.velocity.vLat) {
          const step = stepInertia(L.rotation, L.velocity, dt);
          L.rotation = step.rotation;
          L.velocity = step.velocity;
          moving = step.moving;
          if (!moving) persist();
        } else if (L.follower.target || L.follower.targetZoom !== null) {
          const step = stepFollower(L.rotation, L.zoom, L.follower, dt);
          L.rotation = step.rotation;
          L.zoom = step.zoom;
          L.follower = step.follower;
          moving = step.moving;
          if (!moving) persist();
        }
      }
      if (moving || L.dirty) {
        L.dirty = false;
        draw();
      }
      if (moving) raf = requestAnimationFrame(frame);
      else prev = 0;
    };

    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const onDown = (e: PointerEvent) => {
      canvas.setPointerCapture(e.pointerId);
      L.dragging = true;
      L.velocity = { vLon: 0, vLat: 0 };
      L.follower = retarget(null, L.follower.targetZoom);
      L.last = { x: e.clientX, y: e.clientY, t: performance.now() };
    };
    const onMove = (e: PointerEvent) => {
      if (!L.dragging || !L.last) return;
      const now = performance.now();
      const radius = Math.min(canvas.clientWidth, canvas.clientHeight) * 0.42 * L.zoom;
      const d = dragToRotation(e.clientX - L.last.x, e.clientY - L.last.y, radius);
      L.rotation = applyRotation(L.rotation, d.dLon, d.dLat);
      const dt = Math.max(1, now - L.last.t) / 1000;
      L.velocity = { vLon: d.dLon / dt, vLat: d.dLat / dt };
      L.last = { x: e.clientX, y: e.clientY, t: now };
      L.dirty = true;
      kick.current();
    };
    const onUp = (e: PointerEvent) => {
      if (!L.dragging) return;
      L.dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      const stale = !L.last || performance.now() - L.last.t > 80;
      if (reduced.current || stale) L.velocity = { vLon: 0, vLat: 0 };
      L.last = null;
      persist();
      kick.current();
    };
    const onDouble = () => {
      const P = props.current;
      L.velocity = { vLon: 0, vLat: 0 };
      L.follower = retarget(P.selectedPlaces.length ? rotationFor(P.selectedPlaces) : DEFAULT_ROTATION, 1);
      kick.current();
    };
    const onWheel = (e: WheelEvent) => {
      // A plain wheel scrolls the preview. Pinch, and Ctrl or Command plus wheel, zoom the globe.
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const next = clampZoom((L.follower.targetZoom ?? L.zoom) * (e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP));
      L.follower = retarget(L.follower.target, next);
      kick.current();
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("dblclick", onDouble);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    const resize = new ResizeObserver(() => {
      L.dirty = true;
      kick.current();
    });
    resize.observe(canvas);

    const landUrl = new URL("/data/geo/countries-110.json", window.location.origin).href;
    const applyDots = (dots: Float32Array, via: string) => {
      if (L.dots) return;
      L.dots = dots;
      canvas.dataset.landDots = `${via}:${dots.length / 2}`;
      L.dirty = true;
      kick.current();
    };
    // The worker keeps this off the first paint. If it never answers, the same function runs here.
    const giveUp = window.setTimeout(() => {
      if (L.dots) return;
      void fetch(landUrl)
        .then((r) => r.json())
        .then((geo: { features: GeoFeature[] }) => applyDots(landDots(geo.features, 2.2), "main"))
        .catch(() => {
          canvas.dataset.landDots = "failed";
        });
    }, 1200);
    const worker = new Worker(new URL("../../lib/dashboard/land-dots.worker.ts", import.meta.url));
    worker.onmessage = (ev: MessageEvent<{ ok: boolean; dots?: Float32Array }>) => {
      window.clearTimeout(giveUp);
      if (ev.data.ok && ev.data.dots) applyDots(ev.data.dots, "worker");
      else canvas.dataset.landDots = "failed";
      worker.terminate();
    };
    worker.onerror = () => {
      /* the timer above covers a worker that never starts */
    };
    worker.postMessage({ url: landUrl, stepDeg: 2.2 });

    const theme = new MutationObserver(() => {
      L.dirty = true;
      kick.current();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    kick.current();
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(saveTimer);
      window.clearTimeout(giveUp);
      motion.removeEventListener("change", onMotion);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("dblclick", onDouble);
      canvas.removeEventListener("wheel", onWheel);
      resize.disconnect();
      theme.disconnect();
      worker.terminate();
    };
  }, []);

  const zoomBy = (k: number) => {
    const L = live.current;
    L.follower = retarget(L.follower.target, clampZoom((L.follower.targetZoom ?? L.zoom) * k));
    kick.current();
  };

  const recenter = () => {
    const L = live.current;
    L.velocity = { vLon: 0, vLat: 0 };
    L.follower = retarget(selectedPlaces.length ? rotationFor(selectedPlaces) : DEFAULT_ROTATION, 1);
    kick.current();
  };

  return (
    <div className={s.globeWrap}>
      <canvas ref={canvasRef} className={s.globe} role="img" aria-label={label} />
      <div className={s.globeControls}>
        <button type="button" className={s.globeBtn} onClick={() => zoomBy(ZOOM_STEP)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className={s.globeBtn} onClick={() => zoomBy(1 / ZOOM_STEP)} aria-label="Zoom out">
          -
        </button>
        <button type="button" className={s.globeBtn} onClick={recenter} aria-label="Recenter on selection">
          ◎
        </button>
      </div>
    </div>
  );
}
