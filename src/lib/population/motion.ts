/**
 * Movement and infection for the population grid. Residential counts stay in
 * their cells. Light infection is the part that travels: along a commute, a
 * road or rail corridor, or an air route. Serious illness and deaths stay put.
 * A cell that starts clear only becomes infected when light illness arrives.
 *
 * No rendering and no clock. The worker calls this once per tick.
 */

export const KIND_ROAD = 1;
export const KIND_RAIL = 2;
export const KIND_AIR = 3;

export type PopState = {
  pop: Float32Array;
  light: Float32Array;
  serious: Float32Array;
  recovered: Float32Array;
  dead: Float32Array;
  /** 1 when the cell is a city people commute into. */
  work: Uint8Array;
};

export type TickOpts = {
  hour: number;
  weekend: boolean;
  schoolClosed: boolean;
  /** 0–1, from the scenario. Sets how fast light illness becomes serious. */
  severity: number;
  /** 0–1 after distancing and travel cuts. */
  mobility: number;
};

/** Edges are [from, to, kind, weight] packed, weight 1–1000. */
export type StepTiming = {
  progressMs: number;
  travelMs: number;
  handoffMs?: number;
  progressBytes?: number;
  travelBytes?: number;
};

export function stepPopulation(s: PopState, edges: Int32Array<ArrayBufferLike>, opt: TickOpts, timing?: StepTiming) {
  const n = s.pop.length;
  const sev = clamp01(opt.severity);
  const mob = clamp01(opt.mobility);
  const progressStart = timing ? performance.now() : 0;
  for (let i = 0; i < n; i++) {
    const progressed = s.light[i]! * 0.015 * sev;
    if (progressed <= 0) continue;
    s.light[i] = Math.max(0, s.light[i]! - progressed);
    const die = progressed * 0.02;
    s.dead[i] = Math.min(s.pop[i]!, s.dead[i]! + die);
    s.serious[i] = Math.min(s.pop[i]!, s.serious[i]! + (progressed - die));
    const heal = s.serious[i]! * 0.008;
    s.serious[i] = Math.max(0, s.serious[i]! - heal);
    s.recovered[i] = Math.min(s.pop[i]!, s.recovered[i]! + heal);
  }
  const progressEnd = timing ? performance.now() : 0;
  if (timing) {
    timing.progressMs = progressEnd - progressStart;
    timing.progressBytes =
      s.pop.byteLength + s.light.byteLength + s.serious.byteLength + s.recovered.byteLength + s.dead.byteLength;
  }

  const travelStart = timing ? performance.now() : 0;
  if (timing) timing.handoffMs = Math.max(0, travelStart - progressEnd);
  const add = new Float32Array(n);
  const sub = new Float32Array(n);
  for (let e = 0; e + 3 < edges.length; e += 4) {
    const a = edges[e]!;
    const b = edges[e + 1]!;
    if (a < 0 || b < 0 || a >= n || b >= n || a === b) continue;
    const kind = edges[e + 2]!;
    const weight = Math.min(1, Math.max(0, edges[e + 3]!) / 1000);
    const flow = flowFrac(opt, s.work[a] === 1, s.work[b] === 1, kind, incidence(s, b), incidence(s, a));
    move(s, sub, add, a, b, flow.ab * mob * weight);
    move(s, sub, add, b, a, flow.ba * mob * weight);
  }
  for (let i = 0; i < n; i++) {
    s.light[i] = Math.max(0, Math.min(s.pop[i]!, s.light[i]! - sub[i]! + add[i]!));
  }
  if (timing) {
    timing.travelMs = performance.now() - travelStart;
    timing.travelBytes = edges.byteLength + s.light.byteLength + s.work.byteLength + s.pop.byteLength;
  }
}

function move(s: PopState, sub: Float32Array, add: Float32Array, from: number, to: number, frac: number) {
  if (frac <= 0) return;
  const available = s.light[from]! - sub[from]!;
  const room = s.pop[to]! - s.light[to]! - s.serious[to]! - s.recovered[to]! - s.dead[to]! - add[to]!;
  const take = Math.min(available * Math.min(0.35, frac), room);
  if (take < 0.5) return;
  sub[from] = sub[from]! + take;
  add[to] = add[to]! + take;
}

/** Share of light illness that wants to leave this tick, before mobility and route weight. */
export function flowFrac(
  opt: TickOpts,
  aWork: boolean,
  bWork: boolean,
  kind: number,
  incB: number,
  incA: number,
): { ab: number; ba: number } {
  const night = opt.hour < 6 || opt.hour >= 22;
  const morning = !opt.weekend && opt.hour >= 7 && opt.hour < 10;
  const evening = !opt.weekend && opt.hour >= 16 && opt.hour < 20;
  const school = opt.schoolClosed && morning ? 0.45 : 1;
  let commute = 0.012;
  if (morning) commute = 0.08 * school;
  else if (evening) commute = 0.07;
  else if (opt.weekend) commute = 0.018;
  else if (night) commute = 0.004;
  let trip = kind === KIND_AIR ? 0.03 : kind === KIND_RAIL ? 0.028 : 0.016;
  if (opt.weekend) trip *= 0.55;
  if (night) trip *= kind === KIND_AIR ? 0.15 : 0.35;
  const avoid = (inc: number) => (opt.severity > 0.4 && inc > 0.06 ? 0.2 : 1);
  if (aWork !== bWork) {
    const towardWork = morning || (!evening && !night && !opt.weekend);
    if (bWork && !aWork) {
      return {
        ab: commute * (towardWork ? 1 : 0.12) * avoid(incB),
        ba: commute * (evening ? 1 : 0.1) * avoid(incA),
      };
    }
    return {
      ab: commute * (evening ? 1 : 0.1) * avoid(incB),
      ba: commute * (towardWork ? 1 : 0.12) * avoid(incA),
    };
  }
  return { ab: trip * avoid(incB), ba: trip * avoid(incA) };
}

function incidence(s: PopState, i: number): number {
  const p = s.pop[i] || 1;
  return (s.light[i]! + s.serious[i]!) / p;
}

function clamp01(x: number): number {
  return Math.max(0, Math.min(1, x));
}

export function illnessTotal(s: PopState): number {
  let n = 0;
  for (let i = 0; i < s.pop.length; i++) n += s.light[i]! + s.serious[i]! + s.recovered[i]! + s.dead[i]!;
  return n;
}
