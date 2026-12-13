/**
 * Build heat samples from the population grid the dots already use.
 * Infection is the sim's own buckets after a seeded introduction and a fixed
 * number of ticks. The same seed returns the same counts.
 */

import { illnessTotal, stepPopulation, type PopState } from "../population/motion";
import type { DotCell } from "./types";

export const DOT_SITES = 4;
export const DOT_TICKS = 12;

/** Weekday morning. Fixed so the seed, not the clock, decides the field. */
export const DOT_TICK = {
  hour: 8,
  weekend: false,
  schoolClosed: false,
  severity: 0.4,
  mobility: 0.8,
} as const;

/** Unit interval from the same mix the agent model uses. */
export function hashUnit(seed: number, index: number, salt: number): number {
  let x = Math.imul(seed ^ salt, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function siteIndex(seed: number, site: number, n: number): number {
  const unit = hashUnit(seed, site, 4);
  return n > 0 ? Math.floor(unit * n) : 0;
}

export type DotField = {
  samples: DotCell[];
  population: number;
  illness: number;
  infected: number;
  /** illnessTotal from the sim after the ticks. The samples must match it. */
  simIllness: number;
};

/**
 * `pop` is the population the dot worker stores, one entry per grid cell.
 * `edges` are the same packed road, rail and air links. This function does not
 * mutate `pop`, `edges` or `work`.
 */
export function samplesFromDots(input: {
  seed: number;
  lng: ArrayLike<number>;
  lat: ArrayLike<number>;
  pop: Float32Array;
  edges: Int32Array;
  work: Uint8Array;
  ticks?: number;
}): DotField {
  const n = input.pop.length;
  const state: PopState = {
    pop: input.pop,
    light: new Float32Array(n),
    serious: new Float32Array(n),
    recovered: new Float32Array(n),
    dead: new Float32Array(n),
    work: input.work.length === n ? input.work : new Uint8Array(n),
  };
  const used = new Set<number>();
  for (let site = 0; site < DOT_SITES; site++) {
    let index = siteIndex(input.seed, site, n);
    let guard = 0;
    while (used.has(index) && guard < n) {
      index = (index + 1) % n;
      guard += 1;
    }
    used.add(index);
    const room = state.pop[index] ?? 0;
    if (!(room > 0)) continue;
    state.light[index] = Math.min(room, Math.max(1, Math.round(room * 0.01)));
  }
  const ticks = input.ticks ?? DOT_TICKS;
  for (let tick = 0; tick < ticks; tick++) stepPopulation(state, input.edges, DOT_TICK);

  const samples: DotCell[] = [];
  let population = 0;
  let illness = 0;
  let infected = 0;
  for (let i = 0; i < n; i++) {
    const people = state.pop[i] ?? 0;
    if (!(people > 0)) continue;
    const lng = input.lng[i] ?? 0;
    const lat = input.lat[i] ?? 0;
    const light = state.light[i] ?? 0;
    const serious = state.serious[i] ?? 0;
    const recovered = state.recovered[i] ?? 0;
    const dead = state.dead[i] ?? 0;
    const neutral = Math.max(0, people - light - serious - recovered - dead);
    samples.push({
      lng,
      lat,
      population: people,
      neutral,
      light,
      serious,
      recovered,
      dead,
    });
    population += people;
    illness += light + serious + recovered + dead;
    infected += light + serious;
  }
  return { samples, population, illness, infected, simIllness: illnessTotal(state) };
}
