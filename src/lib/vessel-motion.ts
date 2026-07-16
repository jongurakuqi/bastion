"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { VesselPosition } from "@/lib/marinetraffic";

const NM_TO_KM = 1.852;
const KM_PER_DEG_LAT = 111;

/** Extrapolate a vessel position from its last AIS snapshot using speed + heading. */
export function extrapolateVessel(
  v: VesselPosition,
  elapsedSec: number
): { lat: number; lng: number } {
  if (elapsedSec <= 0 || v.anchored || v.speedKn == null || v.speedKn < 0.3) {
    return { lat: v.lat, lng: v.lng };
  }
  const hdgDeg = v.heading ?? v.course ?? 0;
  const hdgRad = (hdgDeg * Math.PI) / 180;
  const km = ((v.speedKn * elapsedSec) / 3600) * NM_TO_KM;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((v.lat * Math.PI) / 180)));
  return {
    lat: v.lat + (km * Math.cos(hdgRad)) / KM_PER_DEG_LAT,
    lng: v.lng + (km * Math.sin(hdgRad)) / (KM_PER_DEG_LAT * cosLat),
  };
}

export type LiveVessel = VesselPosition & { liveLat: number; liveLng: number };

/** Apply dead reckoning to a fleet from its anchor timestamp. */
export function extrapolateFleet(
  vessels: VesselPosition[],
  anchorMs: number,
  nowMs = Date.now()
): LiveVessel[] {
  const elapsedSec = Math.max(0, (nowMs - anchorMs) / 1000);
  return vessels.map((v) => {
    const pos = extrapolateVessel(v, elapsedSec);
    return { ...v, liveLat: pos.lat, liveLng: pos.lng };
  });
}

/** Wake trail [lng, lat] ending at the live extrapolated position. */
export function buildWakeTrailLngLat(
  v: VesselPosition,
  anchorMs: number,
  nowMs = Date.now(),
  lengthKm = 14
): [number, number][] {
  const live = extrapolateVessel(v, Math.max(0, (nowMs - anchorMs) / 1000));
  const hdgDeg = v.heading ?? v.course ?? 0;
  const hdgRad = (hdgDeg * Math.PI) / 180;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((live.lat * Math.PI) / 180)));
  const pts: [number, number][] = [[live.lng, live.lat]];

  for (let i = 1; i <= 12; i++) {
    const t = i / 12;
    const km = lengthKm * t;
    const lat = live.lat - (km * Math.cos(hdgRad)) / KM_PER_DEG_LAT;
    const lng = live.lng - (km * Math.sin(hdgRad)) / (KM_PER_DEG_LAT * cosLat);
    pts.unshift([lng, lat]);
  }
  return pts;
}

export const VESSEL_MOTION = {
  /** Client dead-reckoning frame rate between AIS polls. */
  tickMs: 1000,
  /** Corridor live AIS poll interval (VesselFinder LiveData cadence). */
  corridorPollMs: 15_000,
} as const;

type UseLiveVesselsOptions = {
  tickMs?: number;
  paused?: boolean;
  enabled?: boolean;
};

/** Client-side dead reckoning between AIS polls — ships move smoothly on heading/speed. */
export function useLiveVessels(
  vessels: VesselPosition[],
  anchorIso: string | null | undefined,
  opts: UseLiveVesselsOptions = {}
): { liveVessels: LiveVessel[]; anchorMs: number; nowMs: number } {
  const { tickMs = VESSEL_MOTION.tickMs, paused = false, enabled = true } = opts;
  const anchorMs = useMemo(() => {
    if (!anchorIso) return Date.now();
    const t = Date.parse(anchorIso);
    return Number.isFinite(t) ? t : Date.now();
  }, [anchorIso]);

  const vesselsRef = useRef(vessels);
  vesselsRef.current = vessels;

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!enabled || paused || vessels.length === 0) return;
    const id = setInterval(() => setNowMs(Date.now()), tickMs);
    return () => clearInterval(id);
  }, [enabled, paused, tickMs, vessels.length]);

  const liveVessels = useMemo(
    () => extrapolateFleet(vessels, anchorMs, paused ? anchorMs : nowMs),
    [vessels, anchorMs, nowMs, paused]
  );

  return { liveVessels, anchorMs, nowMs };
}
