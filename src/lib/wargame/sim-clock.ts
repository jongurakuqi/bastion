/**
 * Deterministic sim clock with pause / play / time-scaling.
 *
 * The clock decouples "wall time" (real seconds since browser mount) from
 * "sim time" (scenario seconds since t₀).  A single tick call takes the real
 * elapsed ms since the previous tick and advances sim time by
 * (scale × dt) when playing, or 0 when paused.
 *
 * Everything is functional-style: `advance()` returns the new state so the
 * caller can decide when to publish it to React (avoiding per-tick re-renders).
 */

import type { SimTime, TimeScale } from "./types";

export type ClockState = {
  simTimeSec: SimTime;
  scale: TimeScale;
  playing: boolean;
  wallLastMs: number;
};

export function createClock(initial?: Partial<ClockState>): ClockState {
  return {
    simTimeSec: 0,
    scale: 60,
    playing: false,
    wallLastMs: 0,
    ...initial,
  };
}

/** Advance the clock. Returns a NEW state (do not mutate). */
export function advance(state: ClockState, nowMs: number): ClockState {
  if (state.wallLastMs === 0) {
    return { ...state, wallLastMs: nowMs };
  }
  if (!state.playing) {
    return { ...state, wallLastMs: nowMs };
  }
  const dtSec = Math.max(0, (nowMs - state.wallLastMs) / 1000);
  const simDelta = dtSec * state.scale;
  return {
    ...state,
    wallLastMs: nowMs,
    simTimeSec: state.simTimeSec + simDelta,
  };
}

export function setPlaying(state: ClockState, playing: boolean, nowMs: number): ClockState {
  return { ...state, playing, wallLastMs: nowMs };
}

export function setScale(state: ClockState, scale: TimeScale): ClockState {
  return { ...state, scale };
}

export function seek(state: ClockState, simTimeSec: SimTime, nowMs: number): ClockState {
  return { ...state, simTimeSec, wallLastMs: nowMs };
}

/** Format sim seconds as "HH:MM:SS" or "MM:SS" depending on magnitude. */
export function formatSimTime(sec: number): string {
  const abs = Math.max(0, Math.floor(sec));
  const h = Math.floor(abs / 3600);
  const m = Math.floor((abs % 3600) / 60);
  const s = abs % 60;
  const mm = m.toString().padStart(2, "0");
  const ss = s.toString().padStart(2, "0");
  if (h > 0) return `${h.toString().padStart(2, "0")}:${mm}:${ss}`;
  return `${mm}:${ss}`;
}
