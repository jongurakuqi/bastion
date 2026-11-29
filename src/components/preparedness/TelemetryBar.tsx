"use client";

/**
 * Mission telemetry strip (bottom centre), in the pattern of a launch-webcast HUD:
 *
 *   [ altitude gauge ]   T+ clock + mission line   [ attitude disc ] [ hospital cluster ]
 *
 *  - Altitude: how high the camera is above the ground, in km (live, from the zoom).
 *  - T+: the simulation clock, with the scenario's codename and day count under it.
 *  - Attitude: the compass rose as the camera sees it, so it turns with the bearing and
 *    flattens with the tilt.
 *  - Hospital cluster: one dot per drill hospital, coloured by bed stress (the "engine
 *    status" of the scenario).
 *
 * Camera-driven parts (altitude, attitude) are written straight to the DOM from the camera's
 * move feed. There is no React state on that path. The clock and the dots follow the console's
 * 4 Hz readout instead.
 */

import { memo, useEffect, useRef } from "react";

import type { MapCamera } from "./map-camera";
import type { MapViewMode } from "./ViewModeToggle";

type Props = {
  camera: MapCamera | null;
  mode: MapViewMode;
  simTimeSec: number;
  playing: boolean;
  /** Scenario codename (or name), shown under the clock. */
  title: string;
  /** Length of the run in sim days; 0 when open-ended. */
  totalDays: number;
  /** Bed stress, 0 to 1, one entry per drill hospital. */
  stress: number[];
};

const EARTH_CIRCUMFERENCE_M = 40075016.686;
/** Where the globe hands over to the flat map (see map-camera). */
const GLOBE_FROM = 5;
const GLOBE_TO = 7.5;
/** MapLibre's camera sits 1.5 viewport-heights from the point it looks at. */
const FOCAL_HEIGHTS = 1.5;

const ALT_MIN_KM = 0.05;
const ALT_MAX_KM = 80000;
const GAUGE_R = 25;
const SWEEP = 250; // degrees of arc, open at the bottom
const START = 90 + (360 - SWEEP) / 2; // degrees, clockwise from 12 o'clock

function arcPoint(deg: number, r: number, c: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [c + r * Math.sin(a), c - r * Math.cos(a)];
}

function arcPath(from: number, to: number, r: number, c: number): string {
  const [x0, y0] = arcPoint(from, r, c);
  const [x1, y1] = arcPoint(to, r, c);
  const large = to - from > 180 ? 1 : 0;
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

const TRACK = arcPath(START, START + SWEEP, GAUGE_R, 32);
const TRACK_LEN = (Math.PI * GAUGE_R * SWEEP) / 180;

/** Camera height above the ground in km, from the zoom the camera reports. */
function altitudeKm(zoom: number, lat: number, heightPx: number, globe: boolean): number {
  const cos = Math.max(0.05, Math.cos((lat * Math.PI) / 180));
  // On the globe below the hand-over zoom, the camera's zoom is already latitude-free.
  const t = globe ? Math.min(1, Math.max(0, (zoom - GLOBE_FROM) / (GLOBE_TO - GLOBE_FROM))) : 1;
  const metersPerPx = (EARTH_CIRCUMFERENCE_M * (1 - t + t * cos)) / (512 * 2 ** zoom);
  return (metersPerPx * FOCAL_HEIGHTS * heightPx) / 1000;
}

function formatAlt(km: number): string {
  if (km >= 100) return Math.round(km).toLocaleString("en-US");
  return km.toFixed(1);
}

const pad = (n: number) => String(n).padStart(2, "0");

function stressBand(s: number): "ok" | "warn" | "hot" {
  return s >= 0.85 ? "hot" : s >= 0.6 ? "warn" : "ok";
}

/** Dot positions for the hospital cluster: centre dot first, then a ring. */
function clusterSlots(n: number): [number, number][] {
  if (n <= 0) return [];
  if (n === 1) return [[32, 32]];
  const ring = n - 1 > 8 ? 8 : n - 1;
  const slots: [number, number][] = [[32, 32]];
  for (let i = 0; i < ring; i++) slots.push(arcPoint((360 / ring) * i, 15, 32));
  // More than nine hospitals: the rest go on an outer ring.
  const rest = n - slots.length;
  for (let i = 0; i < rest; i++) slots.push(arcPoint((360 / rest) * i + 180 / rest, 22, 32));
  return slots.slice(0, n);
}

function TelemetryBar({ camera, mode, simTimeSec, playing, title, totalDays, stress }: Props) {
  const altValueRef = useRef<SVGTextElement | null>(null);
  const altArcRef = useRef<SVGPathElement | null>(null);
  const discRef = useRef<SVGGElement | null>(null);
  const nRef = useRef<SVGTextElement | null>(null);
  const pitchRef = useRef<SVGTextElement | null>(null);
  const modeRef = useRef(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (!camera) return;
    const canvas = camera.map.getCanvas();
    let height = canvas.clientHeight || 900;
    const ro = new ResizeObserver(() => {
      height = canvas.clientHeight || height;
    });
    ro.observe(canvas);

    let lastAlt = "";
    let lastPitch = "";
    const unsubscribe = camera.subscribe((v) => {
      const km = altitudeKm(v.zoom, v.lat, height, modeRef.current === "3d");
      const text = formatAlt(km);
      if (text !== lastAlt && altValueRef.current) {
        lastAlt = text;
        altValueRef.current.textContent = text;
        altValueRef.current.setAttribute("font-size", text.length > 5 ? "10.5" : text.length > 4 ? "12" : "14");
      }
      const frac = Math.min(
        1,
        Math.max(0, (Math.log10(Math.max(km, ALT_MIN_KM)) - Math.log10(ALT_MIN_KM)) / (Math.log10(ALT_MAX_KM) - Math.log10(ALT_MIN_KM))),
      );
      altArcRef.current?.setAttribute("stroke-dasharray", `${(frac * TRACK_LEN).toFixed(2)} ${TRACK_LEN.toFixed(2)}`);

      // Compass disc: turn it with the bearing, flatten it with the tilt.
      const squash = Math.cos((Math.min(v.pitch, 75) * Math.PI) / 180);
      discRef.current?.setAttribute(
        "transform",
        `translate(32 33) scale(1 ${squash.toFixed(3)}) rotate(${(-v.bearing).toFixed(2)})`,
      );
      // The N label rides on the disc's rim but is drawn upright, so it is placed, not transformed.
      const th = (-v.bearing * Math.PI) / 180;
      const n = nRef.current;
      if (n) {
        n.setAttribute("x", (32 + 29 * Math.sin(th)).toFixed(2));
        n.setAttribute("y", (33 - 29 * Math.cos(th) * squash + 2.6).toFixed(2));
      }
      const p = `${Math.round(v.pitch)}°`;
      if (p !== lastPitch && pitchRef.current) {
        lastPitch = p;
        pitchRef.current.textContent = p;
      }
    });
    return () => {
      unsubscribe();
      ro.disconnect();
    };
  }, [camera]);

  const day = Math.floor(simTimeSec / 86400);
  const h = Math.floor((simTimeSec % 86400) / 3600);
  const m = Math.floor((simTimeSec % 3600) / 60);
  const s = Math.floor(simTimeSec % 60);
  const progress = totalDays > 0 ? Math.min(1, simTimeSec / 86400 / totalDays) : 0;
  const slots = clusterSlots(stress.length);
  const hot = stress.filter((x) => stressBand(x) === "hot").length;

  return (
    <div className="bastion-tele pointer-events-auto" role="group" aria-label="Mission telemetry">
      <div className="bastion-tele-gauge" title="Camera altitude above the ground, in km">
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
          <path d={TRACK} className="bastion-tele-track" fill="none" />
          <path
            ref={altArcRef}
            d={TRACK}
            className="bastion-tele-arc"
            fill="none"
            strokeDasharray={`0 ${TRACK_LEN.toFixed(2)}`}
          />
          <text x="32" y="20" textAnchor="middle" className="bastion-tele-label">
            ALTITUDE
          </text>
          <text ref={altValueRef} x="32" y="36" textAnchor="middle" fontSize="14" className="bastion-tele-value">
            –
          </text>
          <text x="32" y="46" textAnchor="middle" className="bastion-tele-unit">
            KM
          </text>
        </svg>
      </div>

      <div className="bastion-tele-clock" aria-live="off">
        <div className="bastion-tele-time">
          <span className="bastion-tele-plus">T+</span>
          <span className="bastion-tele-day">D{pad(day)}</span>
          <span className="bastion-tele-hms">
            {pad(h)}:{pad(m)}:{pad(s)}
          </span>
        </div>
        <div className="bastion-tele-sub">
          <span>{title}</span>
          {totalDays > 0 && (
            <span>
              DAY {Math.min(day + 1, totalDays)} / {totalDays}
            </span>
          )}
          {!playing && <span className="bastion-tele-paused">PAUSED</span>}
        </div>
        {totalDays > 0 && (
          <div className="bastion-tele-progress" aria-hidden>
            <i style={{ width: `${(progress * 100).toFixed(1)}%` }} />
          </div>
        )}
      </div>

      <div className="bastion-tele-gauge" title="Camera attitude: north and tilt (the compass rose, seen as the camera sees it)">
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
          <g ref={discRef} transform="translate(32 33) scale(1 1) rotate(0)">
            <circle r="23" className="bastion-tele-disc" />
            <circle r="11.5" className="bastion-tele-disc is-faint" />
            <line x1="0" y1="-23" x2="0" y2="23" className="bastion-tele-spoke" />
            <line x1="-23" y1="0" x2="23" y2="0" className="bastion-tele-spoke" />
            <line x1="0" y1="-23" x2="0" y2="0" className="bastion-tele-north" />
          </g>
          <text ref={nRef} x="32" y="6" textAnchor="middle" className="bastion-tele-n">
            N
          </text>
          <text ref={pitchRef} x="32" y="62" textAnchor="middle" className="bastion-tele-unit">
            0°
          </text>
        </svg>
      </div>

      <div
        className="bastion-tele-gauge"
        title={`Hospital bed stress: one dot per drill hospital (${hot} in the red)`}
      >
        <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden>
          <circle cx="32" cy="32" r="29" className="bastion-tele-track" fill="none" />
          {slots.map(([x, y], i) => (
            <circle
              key={i}
              cx={x.toFixed(2)}
              cy={y.toFixed(2)}
              r={slots.length > 9 ? 3.2 : 4.4}
              className={`bastion-tele-dot is-${stressBand(stress[i] ?? 0)}`}
            />
          ))}
        </svg>
      </div>
    </div>
  );
}

export default memo(TelemetryBar);
