"use client";

/**
 * Mini-map (bottom-right). A flat world with a box for what the main camera sees.
 * Click to fly there, drag to move the view. The box is moved straight from the
 * camera's `move` feed, never through React state.
 */

import { memo, useEffect, useRef } from "react";

import type { MapCamera } from "./map-camera";

const W = 184;
const H = 112;
/** Mercator world drawn W wide; the picture is cropped to the latitudes people care about. */
const WORLD = W;
const CROP_TOP = 22;

const BASE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/0/0/0";

function lngToX(lng: number) {
  return ((lng + 180) / 360) * WORLD;
}

function latToY(lat: number) {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD - CROP_TOP;
}

function xToLng(x: number) {
  return (x / WORLD) * 360 - 180;
}

function yToLat(y: number) {
  const n = Math.PI - (2 * Math.PI * (y + CROP_TOP)) / WORLD;
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

type Props = { camera: MapCamera | null };

function MiniMap({ camera }: Props) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!camera) return;
    const map = camera.map;
    return camera.subscribe((v) => {
      const rect = rectRef.current;
      const dot = dotRef.current;
      if (!rect || !dot) return;
      let west = -180;
      let east = 180;
      let north = 85;
      let south = -85;
      try {
        const b = map.getBounds();
        west = b.getWest();
        east = b.getEast();
        north = b.getNorth();
        south = b.getSouth();
      } catch {
        /* keep the whole world */
      }
      // The globe sees far more than its bounds say; a box wider than the world means "all of it".
      const wide = !Number.isFinite(west + east) || east - west >= 359 || east < west;
      const x0 = wide ? 0 : lngToX(west);
      const x1 = wide ? W : lngToX(east);
      const y0 = Math.max(0, latToY(north));
      const y1 = Math.min(H, latToY(south));
      rect.style.left = `${x0.toFixed(1)}px`;
      rect.style.top = `${y0.toFixed(1)}px`;
      rect.style.width = `${Math.max(6, x1 - x0).toFixed(1)}px`;
      rect.style.height = `${Math.max(6, y1 - y0).toFixed(1)}px`;
      dot.style.transform = `translate(${lngToX(v.lng).toFixed(1)}px, ${latToY(v.lat).toFixed(1)}px)`;
    });
  }, [camera]);

  const place = (clientX: number, clientY: number) => {
    const box = boxRef.current;
    if (!box) return null;
    const r = box.getBoundingClientRect();
    const x = Math.min(W, Math.max(0, clientX - r.left));
    const y = Math.min(H, Math.max(0, clientY - r.top));
    return { lng: xToLng(x), lat: Math.max(-80, Math.min(80, yToLat(y))) };
  };

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!camera || e.button !== 0) return;
    const el = boxRef.current;
    if (!el) return;
    const p = place(e.clientX, e.clientY);
    if (!p) return;
    el.setPointerCapture(e.pointerId);
    camera.lookAt(p.lng, p.lat);
    const move = (ev: PointerEvent) => {
      const q = place(ev.clientX, ev.clientY);
      if (q) camera.lookAt(q.lng, q.lat);
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  return (
    <div
      ref={boxRef}
      className="bastion-minimap pointer-events-auto"
      style={{ width: W, height: H, backgroundImage: `url(${BASE})`, backgroundSize: `${W}px ${W}px`, backgroundPosition: `0 -${CROP_TOP}px` }}
      onPointerDown={onDown}
      role="application"
      aria-label="Mini-map. Click or drag to move the view."
      title="Mini-map: click or drag to move the view"
    >
      <div ref={rectRef} className="bastion-minimap-view" />
      <div ref={dotRef} className="bastion-minimap-dot" />
    </div>
  );
}

export default memo(MiniMap);
