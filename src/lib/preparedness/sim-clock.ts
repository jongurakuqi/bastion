/**
 * Deterministic sim clock — same pattern as prior consoles.
 */

import type { TimeScale } from "./types";

export type ClockState = {
  simTimeSec: number;
  scale: TimeScale;
  playing: boolean;
  lastWallMs: number;
};

export function createClock(opts?: {
  playing?: boolean;
  scale?: TimeScale;
  simTimeSec?: number;
}): ClockState {
  return {
    simTimeSec: opts?.simTimeSec ?? 0,
    scale: opts?.scale ?? 3600,
    playing: opts?.playing ?? true,
    lastWallMs: performance.now(),
  };
}

export function advance(state: ClockState, nowMs: number): ClockState {
  if (!state.playing) {
    return { ...state, lastWallMs: nowMs };
  }
  const dt = Math.max(0, (nowMs - state.lastWallMs) / 1000);
  return {
    ...state,
    simTimeSec: state.simTimeSec + dt * state.scale,
    lastWallMs: nowMs,
  };
}

export function setPlaying(state: ClockState, playing: boolean, nowMs: number): ClockState {
  return { ...state, playing, lastWallMs: nowMs };
}

export function setScale(state: ClockState, scale: TimeScale): ClockState {
  return { ...state, scale };
}

export function seek(state: ClockState, simTimeSec: number, nowMs: number): ClockState {
  return { ...state, simTimeSec, lastWallMs: nowMs };
}

export function formatSimTime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `D${d} ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
}
