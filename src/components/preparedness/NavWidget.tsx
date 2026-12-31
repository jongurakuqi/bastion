"use client";

/**
 * Navigation widget (right edge). Compass, zoom slider, Home, Hotspot, 3D/2D, readout.
 *
 * Everything that changes while the camera moves is written straight to the DOM from the
 * camera's `move` feed. There is no React state on this path, so the widget cannot cost a frame.
 */

import { memo, useEffect, useRef } from "react";

import type { MapCamera } from "./map-camera";
import type { MapViewMode } from "./ViewModeToggle";

type Props = {
  camera: MapCamera | null;
  mode: MapViewMode;
  onModeChange: (mode: MapViewMode) => void;
};

const SLIDER_STEPS = 1000;

function Icon({ d, children }: { d?: string; children?: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {d ? <path d={d} /> : children}
    </svg>
  );
}

function NavWidget({ camera, mode, onModeChange }: Props) {
  const needleRef = useRef<SVGGElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const sliderRef = useRef<HTMLInputElement | null>(null);
  const zoomRef = useRef<HTMLSpanElement | null>(null);
  const tiltRef = useRef<HTMLSpanElement | null>(null);
  const placeRef = useRef<HTMLSpanElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const sliderDrag = useRef(false);

  useEffect(() => {
    if (!camera) return;
    let lastZoom = "";
    let lastTilt = "";
    let lastPlace = "";
    return camera.subscribe((v) => {
      needleRef.current?.setAttribute("transform", `rotate(${(-v.bearing).toFixed(2)} 32 32)`);
      const span = v.maxZoom - v.minZoom;
      const frac = span > 0 ? Math.min(1, Math.max(0, (v.zoom - v.minZoom) / span)) : 0;
      const slider = sliderRef.current;
      if (slider && !sliderDrag.current) {
        slider.value = String(Math.round(frac * SLIDER_STEPS));
        slider.style.setProperty("--fill", `${(frac * 100).toFixed(1)}%`);
      }
      const z = v.zoom.toFixed(1);
      if (z !== lastZoom && zoomRef.current) {
        lastZoom = z;
        zoomRef.current.textContent = z;
      }
      const t = `${Math.round(v.pitch)}°`;
      if (t !== lastTilt && tiltRef.current) {
        lastTilt = t;
        tiltRef.current.textContent = t;
      }
      if (v.label !== lastPlace && placeRef.current) {
        lastPlace = v.label;
        placeRef.current.textContent = v.label || "—";
        placeRef.current.title = v.label;
      }
    });
  }, [camera]);

  const onSlider = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!camera) return;
    const v = camera.view;
    const frac = Number(e.target.value) / SLIDER_STEPS;
    e.target.style.setProperty("--fill", `${(frac * 100).toFixed(1)}%`);
    camera.stop();
    camera.setZoomLive(v.minZoom + frac * (v.maxZoom - v.minZoom));
  };

  const onRingDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!camera || e.button !== 0) return;
    const el = ringRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const start = Math.atan2(e.clientY - cy, e.clientX - cx);
    const startBearing = camera.view.bearing;
    const startX = e.clientX;
    const startY = e.clientY;
    const t0 = performance.now();
    let travelled = 0;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic or already-ended pointer: the drag still works while the cursor stays over the ring */
    }
    camera.stop();
    const move = (ev: PointerEvent) => {
      travelled = Math.max(travelled, Math.hypot(ev.clientX - startX, ev.clientY - startY));
      const a = Math.atan2(ev.clientY - cy, ev.clientX - cx);
      let d = ((a - start) * 180) / Math.PI;
      d = ((((d + 180) % 360) + 360) % 360) - 180;
      // Turning the ring clockwise carries north clockwise, so the bearing goes down.
      if (travelled > 3) camera.setBearingLive(startBearing - d);
    };
    const up = (ev: PointerEvent) => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      try {
        if (el.hasPointerCapture(ev.pointerId)) el.releasePointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      if (travelled <= 3 && performance.now() - t0 < 500) camera.northUp();
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };

  const onHotspot = () => {
    if (!camera) return;
    camera.nextHotspot();
    const badge = badgeRef.current;
    if (badge && camera.hotspotRank > 0) {
      badge.textContent = `${camera.hotspotRank}/${camera.hotspotCount}`;
      badge.style.opacity = "1";
    }
  };

  return (
    <aside className="bastion-nav pointer-events-auto" aria-label="Map navigation">
      <div
        ref={ringRef}
        className="bastion-nav-compass"
        data-tip="Drag to turn · click for north-up (N)"
        onPointerDown={onRingDown}
        role="button"
        tabIndex={0}
        aria-label="Compass. Drag to rotate, click for north-up."
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            camera?.northUp();
          }
        }}
      >
        <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden>
          <circle cx="32" cy="32" r="29" className="bastion-nav-ring" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * 30 * Math.PI) / 180;
            const long = i % 3 === 0;
            const r0 = long ? 23.5 : 25.5;
            const tick = (n: number) => Number(n.toFixed(3));
            return (
              <line
                key={i}
                x1={tick(32 + Math.sin(a) * r0)}
                y1={tick(32 - Math.cos(a) * r0)}
                x2={tick(32 + Math.sin(a) * 28)}
                y2={tick(32 - Math.cos(a) * 28)}
                className="bastion-nav-tick"
              />
            );
          })}
          <g ref={needleRef}>
            <path d="M32 10 L37.5 33 L32 30 L26.5 33 Z" className="bastion-nav-north" />
            <path d="M32 54 L37.5 33 L32 36 L26.5 33 Z" className="bastion-nav-south" />
            <text x="32" y="8.6" textAnchor="middle" className="bastion-nav-n">
              N
            </text>
          </g>
        </svg>
      </div>

      <div className="bastion-nav-zoom">
        <button type="button" className="bastion-nav-btn" data-tip="Zoom in (+)" aria-label="Zoom in" onClick={() => camera?.zoomBy(3.2)}>
          <Icon d="M12 5v14M5 12h14" />
        </button>
        <div className="bastion-nav-slider" data-tip="Drag to zoom">
          <input
            ref={sliderRef}
            type="range"
            min={0}
            max={SLIDER_STEPS}
            step={1}
            defaultValue={0}
            aria-label="Zoom"
            onChange={onSlider}
            onPointerDown={() => {
              sliderDrag.current = true;
            }}
            onPointerUp={() => {
              sliderDrag.current = false;
            }}
            onPointerCancel={() => {
              sliderDrag.current = false;
            }}
            onBlur={() => {
              sliderDrag.current = false;
            }}
          />
        </div>
        <button type="button" className="bastion-nav-btn" data-tip="Zoom out (−)" aria-label="Zoom out" onClick={() => camera?.zoomBy(-3.2)}>
          <Icon d="M5 12h14" />
        </button>
      </div>

      <div className="bastion-nav-rule" />

      <button type="button" className="bastion-nav-btn" data-tip="Reset view (0)" aria-label="Reset view" onClick={() => camera?.resetView()}>
        <Icon d="M4 12a8 8 0 1 0 2.2-5.5M4 5v4h4" />
      </button>

      <button type="button" className="bastion-nav-btn" data-tip="Home: whole globe (H)" aria-label="Home" onClick={() => camera?.home()}>
        <Icon>
          <path d="M3.5 11.2 12 4l8.5 7.2" />
          <path d="M6 10v9.5h4.5v-5h3v5H18V10" />
        </Icon>
      </button>

      <button
        type="button"
        className="bastion-nav-btn bastion-nav-hot"
        data-tip="Hotspot: fastest-growing outbreak. Click again for the next of five"
        aria-label="Hotspot"
        onClick={onHotspot}
      >
        <Icon>
          <circle cx="12" cy="12" r="7.5" />
          <circle cx="12" cy="12" r="2.4" />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
        </Icon>
        <span ref={badgeRef} className="bastion-nav-badge" />
      </button>

      <button type="button" className="bastion-nav-btn" data-tip="Full screen (F)" aria-label="Full screen" onClick={() => void camera?.toggleFullscreen()}>
        <Icon d="M8 4H4v4M16 4h4v4M4 16v4h4M20 16v4h-4" />
      </button>

      <div className="bastion-nav-mode" role="group" aria-label="Map projection">
        <button
          type="button"
          className={mode === "3d" ? "on" : ""}
          aria-pressed={mode === "3d"}
          data-tip="3D globe"
          onClick={() => onModeChange("3d")}
        >
          3D
        </button>
        <button
          type="button"
          className={mode === "2d" ? "on" : ""}
          aria-pressed={mode === "2d"}
          data-tip="2D flat map"
          onClick={() => onModeChange("2d")}
        >
          2D
        </button>
      </div>

      <div className="bastion-nav-readout" aria-live="off">
        <span className="bastion-nav-readout-row" title="Zoom level · tilt">
          <b>Z</b> <span ref={zoomRef}>0.0</span> <b>·</b> <span ref={tiltRef}>0°</span>
        </span>
        <span ref={placeRef} className="bastion-nav-place">
          —
        </span>
      </div>
    </aside>
  );
}

export default memo(NavWidget);
