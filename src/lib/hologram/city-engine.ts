/**
 * City-scale engine for the hologram view: when people are out, how full each building is, who
 * is walking where, and which places are linked. Pure TypeScript: no DOM, no GL. The renderer
 * asks this for numbers; it never decides anything here.
 *
 * What is modelled and what is not (also said in the UI where it matters):
 * - Street agents are a SAMPLE of the city drawn as individual people walking real street routes
 *   between real footprints. They are not the dot population engine; that arrives with the
 *   population workstream and will replace `CityCrowd` behind the same shape.
 * - Building capacity, people inside and infected counts are estimates from footprint area,
 *   height, use and the city's infection share. They are labelled "est." wherever shown.
 */

import { hash01 } from "./geo";
import {
  MAX_STEPS,
  PATTERN_COUNT,
  P_DEST,
  P_HOME,
  P_HOMEWARD,
  P_LINGER,
  P_MEET,
  describePattern,
  homeStep,
  stepA,
  stepB,
  stepCount,
  stepKind,
  stepPace,
} from "./patterns";
import { B, B_STRIDE, KIND, KIND_LABEL, R_STRIDE, type TileMesh } from "./types";

/* ---------------------------------------------------------------- activity */

export type Activity = {
  /** Local clock hour 0..24. */
  hour: number;
  weekend: boolean;
  /** Share of the sample that is out walking right now, before policy. 0..1 */
  flow: number;
  /** True while the pull is towards work/school, false while it is back home. */
  outbound: boolean;
};

const gauss = (h: number, mu: number, sigma: number) => Math.exp(-((h - mu) ** 2) / (2 * sigma * sigma));

/**
 * Home to work or school in the morning, back in the evening, quiet at night, different at
 * weekends. `t0Utc` is the scenario start; the local hour follows the longitude (15 degrees per
 * hour), which is close enough for a drill.
 */
export function activityAt(simTimeSec: number, t0Utc: string, lng: number): Activity {
  const t0 = Date.parse(t0Utc);
  const ms = (Number.isFinite(t0) ? t0 : Date.UTC(2026, 10, 16, 0, 0, 0)) + simTimeSec * 1000;
  const local = new Date(ms + (lng / 15) * 3600_000);
  const hour = local.getUTCHours() + local.getUTCMinutes() / 60;
  const dow = local.getUTCDay(); // 0 Sunday
  const weekend = dow === 0 || dow === 6;
  let flow: number;
  if (weekend) {
    flow = 0.03 + 0.2 * gauss(hour, 14, 3.4);
  } else {
    flow =
      0.025 +
      0.92 * gauss(hour, 8.1, 1.05) +
      0.28 * gauss(hour, 12.6, 0.8) +
      0.85 * gauss(hour, 17.7, 1.3);
  }
  return { hour, weekend, flow: Math.min(1, flow), outbound: hour >= 4.5 && hour < 14.5 };
}

/** What the sim policy does to movement. */
export type MovePolicy = {
  distancing: number;
  travelReduction: number;
  schoolClosed: boolean;
};

export function mobilityFactor(p: MovePolicy): number {
  return Math.max(0.08, (1 - 0.85 * p.distancing) * (1 - 0.5 * p.travelReduction));
}

const TILE_M = 40075016.686 / 2 ** 14;

/**
 * People to place on one street of a city tile.
 * The tile's residents are the city's population times the tile's share of the
 * built-up area. A dense tile keeps a few thousand of them, so a block reads
 * as a crowd. The result is people per route.
 */
export function streetSample(population: number, radiusKm: number, lat: number, routes: number): number {
  const routesN = Math.max(1, routes);
  const h = TILE_M;
  const w = h * Math.cos((Math.max(-84, Math.min(84, lat)) * Math.PI) / 180);
  const cityM2 = Math.PI * (Math.max(0.4, radiusKm) * 1000) ** 2;
  const residents = population * ((w * h) / cityM2);
  const pool = Math.max(routesN * 8, Math.min(3200, Math.round(residents / 6)));
  return Math.max(8, Math.min(24, Math.round(pool / routesN)));
}

/**
 * Share of a tile's sample that stays out on the street.
 * Rush hour is almost everyone. Night keeps a city street from going empty.
 */
export function streetShare(flow: number): number {
  const f = Math.max(0, Math.min(1, flow));
  return Math.max(0.4, Math.min(0.9, 0.4 + 0.5 * f));
}

/** Metres above the pavement. High enough to clear the road plate. */
const PERSON_Z = 3.4;

/** What people do at this kind of place. The same rule applies in every city. */
export function placeRule(kind: number): string {
  switch (kind) {
    case KIND.school:
      return "Students arrive in the morning and stand together through the teaching day. One infectious student can pass it to classmates beside them. Closing schools sends them home.";
    case KIND.hospital:
      return "Staff and visitors come and go. Seriously ill people stay on the ward and do not travel.";
    case KIND.station:
      return "Commuters pass through at the morning and evening peaks. Contact is brief, so it spreads more slowly than in a classroom.";
    case KIND.airport:
      return "Passengers gather in the terminal, then leave. Cutting travel thins this crowd.";
    default:
      return "A share of residents stays on the street at every hour. The rest are home at night, and walk to work or school in the morning.";
  }
}

/* ---------------------------------------------------------------- buildings */

export type BuildingInfo = {
  id: number;
  kind: number;
  /** What to call it: tagged kinds, otherwise inferred from size. */
  type: string;
  inferred: boolean;
  name: string;
  height: number;
  floors: number;
  areaM2: number;
  capacity: number;
  capacityNote: string;
  tile: string;
  index: number;
  cx: number;
  cy: number;
};

export function floorsOf(heightM: number): number {
  return Math.max(1, Math.round(heightM / 3.2));
}

/** A generic footprint gets a plain-language type from its size. Marked as inferred. */
export function inferType(areaM2: number, heightM: number): string {
  if (heightM >= 60) return "High-rise tower";
  if (heightM >= 25) return "Office or residential tower";
  if (areaM2 > 1500 && heightM < 20) return "Large commercial or industrial building";
  if (areaM2 < 220 && heightM < 9) return "House";
  if (heightM < 25) return "Apartment or mixed-use block";
  return "Building";
}

/** People the building can hold at once, from floor area and use. */
export function capacityOf(kind: number, areaM2: number, heightM: number): { capacity: number; note: string } {
  const floorArea = areaM2 * floorsOf(heightM);
  switch (kind) {
    case KIND.hospital: {
      const beds = Math.max(8, Math.round(floorArea / 110));
      return { capacity: Math.round(beds * 3.2), note: `about ${beds.toLocaleString("en-US")} beds, with staff and visitors` };
    }
    case KIND.school:
      return { capacity: Math.max(30, Math.round(floorArea / 6)), note: "pupils and staff" };
    case KIND.station:
      return { capacity: Math.max(60, Math.round(floorArea / 3)), note: "concourse and platforms" };
    case KIND.airport:
      return { capacity: Math.max(100, Math.round(floorArea / 10)), note: "terminal and apron buildings" };
    default:
      if (heightM >= 25) return { capacity: Math.max(20, Math.round(floorArea / 14)), note: "office floor area" };
      if (areaM2 < 220 && heightM < 9) return { capacity: Math.max(2, Math.round(floorArea / 38)), note: "residents" };
      return { capacity: Math.max(4, Math.round(floorArea / 26)), note: "residents and workers" };
  }
}

/** Share of capacity present at an hour of the day. */
export function occupancyAt(kind: number, heightM: number, areaM2: number, hour: number, weekend: boolean): number {
  const work = gauss(hour, 13, 3.6);
  switch (kind) {
    case KIND.hospital:
      return 0.72 + 0.2 * work;
    case KIND.school:
      return weekend ? 0.02 : 0.04 + 0.9 * Math.min(1, gauss(hour, 11.3, 2.6) * 1.35);
    case KIND.station:
      return weekend ? 0.1 + 0.25 * work : 0.1 + 0.8 * Math.max(gauss(hour, 8.1, 1.1), gauss(hour, 17.7, 1.3));
    case KIND.airport:
      return 0.25 + 0.55 * gauss(hour, 13, 5.5);
    default:
      if (heightM >= 25 || areaM2 > 1500) return weekend ? 0.08 + 0.1 * work : 0.06 + 0.85 * Math.min(1, work * 1.4);
      // Housing: full at night, thin in the working day.
      return weekend ? 0.7 - 0.15 * work : 0.92 - 0.55 * Math.min(1, work * 1.4);
  }
}

export type CityShares = {
  light: number;
  serious: number;
  recovered: number;
  dead: number;
  /** Hospital bed stress 0..1 for the city. */
  stress: number;
};

export const NO_SHARES: CityShares = { light: 0, serious: 0, recovered: 0, dead: 0, stress: 0 };

/** Share of the people in a building who are infected: patients cluster in hospitals. */
export function infectedShare(kind: number, s: CityShares): number {
  const p = s.light + s.serious;
  switch (kind) {
    case KIND.hospital:
      return Math.min(0.92, p > 0 ? 0.08 + 12 * p + 0.35 * s.stress : 0);
    case KIND.station:
      return Math.min(0.5, p * 1.25);
    case KIND.school:
      return Math.min(0.5, p * 1.1);
    default:
      return Math.min(0.5, p);
  }
}

export type BuildingState = BuildingInfo & {
  occupancyPct: number;
  peopleInside: number;
  infected: number;
  infectedPct: number;
};

/** One modelled person, for the hover chip and the click card. Not a tracked individual. */
export type PersonGlance = {
  id: string;
  health: string;
  doing: string;
  pattern: string;
  place: string;
};

export function describeBuilding(mesh: TileMesh, index: number): BuildingInfo | null {
  if (index < 0 || index >= mesh.bCount) return null;
  const o = index * B_STRIDE;
  const i = mesh.bInfo;
  const kind = i[o + B.kind]!;
  const height = i[o + B.height]!;
  const areaM2 = i[o + B.area]!;
  const ni = i[o + B.name]!;
  const cap = capacityOf(kind, areaM2, height);
  const tagged = kind !== KIND.building && kind !== KIND.generated;
  return {
    id: i[o + B.id]!,
    kind,
    type: tagged || kind === KIND.generated ? (KIND_LABEL[kind] ?? "Building") : inferType(areaM2, height),
    inferred: !tagged,
    name: ni >= 0 ? (mesh.names[ni] ?? "") : "",
    height,
    floors: floorsOf(height),
    areaM2,
    capacity: cap.capacity,
    capacityNote: cap.note,
    tile: mesh.key,
    index,
    cx: i[o + B.cx]!,
    cy: i[o + B.cy]!,
  };
}

export function stateOf(info: BuildingInfo, hour: number, weekend: boolean, shares: CityShares): BuildingState {
  const frac = Math.max(0, Math.min(1, occupancyAt(info.kind, info.height, info.areaM2, hour, weekend)));
  const inside = Math.round(info.capacity * frac);
  const share = infectedShare(info.kind, shares);
  const infected = Math.round(inside * share);
  return {
    ...info,
    occupancyPct: Math.round(frac * 100),
    peopleInside: inside,
    infected,
    infectedPct: inside > 0 ? Math.round((infected / inside) * 1000) / 10 : 0,
  };
}

/* ---------------------------------------------------------------- the crowd */

/** Colour state of an agent. Matches the legend order. */
export const AGENT = { neutral: 0, light: 1, serious: 2, recovered: 3, dead: 4 } as const;

function healthName(state: number): string {
  switch (state) {
    case AGENT.neutral:
      return "Not infected";
    case AGENT.light:
      return "Lightly infected";
    case AGENT.serious:
      return "Seriously infected";
    case AGENT.recovered:
      return "Recovered";
    case AGENT.dead:
      return "Dead";
    default:
      return "Not infected";
  }
}

function doingName(mode: number, kind: number, holding: boolean): string {
  if (holding) return "Stopped on the sidewalk";
  if (mode === 1) {
    if (kind === P_HOMEWARD) return "Walking home";
    if (kind === P_MEET) return "Walking, will stop to meet someone";
    if (kind === P_LINGER) return "Walking";
    if (kind === P_HOME || kind === P_DEST) return "Out walking";
    return "Walking";
  }
  if (mode === 2) return "Standing outside a destination";
  return "Standing on the sidewalk";
}

/** Where a tile sits in the renderer's local frame, in metres. */
export type Frame = { offX: number; offY: number; unit: number };

type TileCrowd = {
  key: string;
  frame: Frame;
  pts: Int16Array;
  off: Uint32Array;
  cum: Float32Array; // cumulative metres along each route, per point
  len: Float32Array; // route length in metres
  destKind: Uint8Array;
  n: number;
  route: Uint16Array;
  s: Float32Array;
  dir: Int8Array;
  mode: Uint8Array; // 0 home, 1 walking, 2 at destination
  seg: Uint16Array;
  speed: Float32Array;
  thr: Float32Array;
  u: Float32Array;
  state: Uint8Array;
  /** 1 once this person caught it from someone standing at the same place. */
  caught: Uint8Array;
  /** Which of the 1,000 day-patterns this person is on, and how far through it. */
  pat: Uint16Array;
  psi: Uint8Array;
  pmet: Uint8Array;
  hold: Float32Array;
  mark: Float32Array;
  lastMet: Int16Array;
  places: { x: number; y: number; name: string }[];
  placeOf: Int16Array;
};

export type CrowdStats = { agents: number; walking: number; light: number; serious: number };

const STEP_M = 2.2;
const TRAIL_N = 4;

export class CityCrowd {
  private tiles = new Map<string, TileCrowd>();
  private shares: CityShares = NO_SHARES;
  private initialised = false;
  /** Seconds the crowd has been stepping, for the small shuffle while people stand. */
  private now = 0;
  private gridHead = new Int32Array(2048);
  private gridNext = new Int32Array(8);
  private ax = new Float32Array(8);
  private ay = new Float32Array(8);
  stats: CrowdStats = { agents: 0, walking: 0, light: 0, serious: 0 };

  get size(): number {
    let n = 0;
    for (const t of this.tiles.values()) n += t.n;
    return n;
  }

  has(key: string) {
    return this.tiles.has(key);
  }

  addTile(mesh: TileMesh, frame: Frame, hour: number, weekend: boolean, perRoute = 2) {
    if (this.tiles.has(mesh.key)) return;
    const routes = mesh.routeOff.length - 1;
    if (routes <= 0) return;
    const pts = mesh.routePts;
    const off = mesh.routeOff;
    const mPerUnit = frame.unit; // metres per tile unit in the renderer's frame
    const cum = new Float32Array(pts.length / 2);
    const len = new Float32Array(routes);
    const destKind = new Uint8Array(routes);
    for (let r = 0; r < routes; r++) {
      const a = off[r]!, b = off[r + 1]!;
      let m = 0;
      cum[a] = 0;
      for (let k = a + 1; k < b; k++) {
        m += Math.hypot(pts[k * 2]! - pts[(k - 1) * 2]!, pts[k * 2 + 1]! - pts[(k - 1) * 2 + 1]!) * mPerUnit;
        cum[k] = m;
      }
      len[r] = m;
      destKind[r] = mesh.routeMeta[r * R_STRIDE + 3]!;
    }
    const n = routes * perRoute;
    const t: TileCrowd = {
      key: mesh.key,
      frame,
      pts,
      off,
      cum,
      len,
      destKind,
      n,
      route: new Uint16Array(n),
      s: new Float32Array(n),
      dir: new Int8Array(n),
      mode: new Uint8Array(n),
      seg: new Uint16Array(n),
      speed: new Float32Array(n),
      thr: new Float32Array(n),
      u: new Float32Array(n),
      state: new Uint8Array(n),
      caught: new Uint8Array(n),
      pat: new Uint16Array(n),
      psi: new Uint8Array(n),
      pmet: new Uint8Array(n),
      hold: new Float32Array(n),
      mark: new Float32Array(n),
      lastMet: new Int16Array(n),
      places: mesh.places.map((p) => ({ x: p.x, y: p.y, name: p.name })),
      placeOf: new Int16Array(n),
    };
    const seed = mesh.x * 7919 + mesh.y * 104729;
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / perRoute);
      t.route[i] = r;
      t.thr[i] = hash01(seed + i * 31 + 1);
      t.u[i] = hash01(seed + i * 17 + 5);
      // A walking pace, so a person can be followed instead of streaking like traffic.
      t.speed[i] = 1.15 + hash01(seed + i * 13 + 9) * 0.7;
      t.seg[i] = off[r]!;
      t.pat[i] = (seed + i * 17) % PATTERN_COUNT;
      t.lastMet[i] = -1;
      t.mark[i] = -1;
      const night = weekend || hour < 6 || hour >= 19;
      if (night) {
        t.psi[i] = homeStep(t.pat[i]!);
        t.mode[i] = 0;
        t.dir[i] = -1;
        t.s[i] = 0;
      } else {
        t.psi[i] = 0;
        t.mode[i] = 1;
        t.dir[i] = 1;
        t.s[i] = hash01(seed + i) * Math.min(40, len[r]!);
      }
      // Nearest district label, for the per-district share.
      const sx = pts[off[r]! * 2]!, sy = pts[off[r]! * 2 + 1]!;
      let best = -1;
      let bd = Infinity;
      t.places.forEach((p, k) => {
        const d = (p.x - sx) ** 2 + (p.y - sy) ** 2;
        if (d < bd) {
          bd = d;
          best = k;
        }
      });
      t.placeOf[i] = best;
    }
    this.assignStates(t);
    this.tiles.set(mesh.key, t);
    this.initialised = true;
  }

  removeTile(key: string) {
    this.tiles.delete(key);
  }

  setFrame(key: string, frame: Frame) {
    const t = this.tiles.get(key);
    if (t) t.frame = frame;
  }

  setShares(s: CityShares) {
    this.shares = s;
    for (const t of this.tiles.values()) this.assignStates(t);
  }

  /** Same person keeps the same random number, so the sick share only ever grows in place. */
  private assignStates(t: TileCrowd) {
    const { dead, serious, light, recovered } = this.shares;
    const c1 = dead;
    const c2 = c1 + serious;
    const c3 = c2 + light;
    const c4 = c3 + recovered;
    for (let i = 0; i < t.n; i++) {
      let u = t.u[i]!;
      const kind = t.destKind[t.route[i]!] ?? 0;
      // A classroom shows the outbreak before the street does, so a school reads as a group.
      if (kind === KIND.school) u *= 0.18;
      else if (kind === KIND.station || kind === KIND.airport) u *= 0.45;
      let state = u < c1 ? AGENT.dead : u < c2 ? AGENT.serious : u < c3 ? AGENT.light : u < c4 ? AGENT.recovered : AGENT.neutral;
      if (state === AGENT.neutral && t.caught[i]) state = AGENT.light;
      t.state[i] = state;
    }
  }

  /**
   * People standing at the same place can pass a light infection along.
   * A classroom is the fastest. Distancing slows it. Closed schools do not gather.
   */
  private mix(t: TileCrowd, dt: number, policy: MovePolicy) {
    const open = Math.max(0, 1 - policy.distancing);
    if (open <= 0 || dt <= 0) return;
    const hot = new Uint8Array(t.len.length);
    for (let i = 0; i < t.n; i++) {
      if (t.mode[i] === 2 && t.state[i] === AGENT.light) hot[t.route[i]!] = 1;
    }
    for (let i = 0; i < t.n; i++) {
      const r = t.route[i]!;
      if (!hot[r] || t.mode[i] !== 2 || t.state[i] !== AGENT.neutral) continue;
      const kind = t.destKind[r] ?? 0;
      if (policy.schoolClosed && kind === KIND.school) continue;
      const rate = kind === KIND.school ? 0.09 : kind === KIND.station ? 0.03 : kind === KIND.hospital ? 0.02 : 0.015;
      if (Math.random() < rate * open * dt) {
        t.state[i] = AGENT.light;
        t.caught[i] = 1;
      }
    }
  }

  update(dt: number, act: Activity, policy: MovePolicy, simTimeSec = 0) {
    if (!this.initialised) return;
    this.now += dt;
    const open = Math.max(0.15, 1 - policy.distancing) * mobilityFactor(policy);
    const share = streetShare(act.flow);
    let walking = 0;
    let light = 0;
    let serious = 0;
    let agents = 0;
    for (const t of this.tiles.values()) {
      this.placeAll(t);
      for (let i = 0; i < t.n; i++) {
        agents++;
        const st = t.state[i]!;
        if (st === AGENT.light) light++;
        else if (st === AGENT.serious) serious++;
        if (st === AGENT.serious || st === AGENT.dead) {
          t.mode[i] = 0;
          continue;
        }
        const pat = t.pat[i]!;
        let si = t.psi[i]!;
        const o = pat * MAX_STEPS + si;
        let kind = stepKind[o] ?? P_HOME;
        if (kind === P_DEST && policy.schoolClosed && t.destKind[t.route[i]!] === KIND.school) {
          si = this.advance(t, i, pat, si);
          kind = stepKind[pat * MAX_STEPS + si] ?? P_HOME;
        }
        if (t.hold[i]! > 0) {
          t.hold[i] = Math.max(0, t.hold[i]! - dt);
          t.mode[i] = 1;
          if (t.hold[i]! <= 0 && (kind === P_MEET || kind === P_LINGER)) {
            if (kind === P_LINGER) si = this.advance(t, i, pat, si);
            else {
              t.pmet[i] = (t.pmet[i] ?? 0) + 1;
              if (t.pmet[i]! >= (stepA[pat * MAX_STEPS + t.psi[i]!] ?? 1)) si = this.advance(t, i, pat, t.psi[i]!);
            }
          }
          if (t.mode[i] === 1) walking++;
          continue;
        }
        const pace = (stepPace[pat * MAX_STEPS + t.psi[i]!] ?? 1) * open;
        // The same people stay out: a low u is on the street at every hour, more of them when the city is busy.
        const onStreet = t.u[i]! < share;
        if (kind === P_HOME && !onStreet) {
          t.mode[i] = 0;
          if (t.mark[i]! < 0) t.mark[i] = simTimeSec;
          if (simTimeSec - t.mark[i]! >= (stepA[pat * MAX_STEPS + t.psi[i]!] ?? 8) * 3600) this.advance(t, i, pat, t.psi[i]!);
          continue;
        }
        if (kind === P_DEST && !onStreet) {
          t.mode[i] = 2;
          t.s[i] = t.len[t.route[i]!]!;
          if (t.mark[i]! < 0) t.mark[i] = simTimeSec;
          if (simTimeSec - t.mark[i]! >= (stepA[pat * MAX_STEPS + t.psi[i]!] ?? 1) * 3600) this.advance(t, i, pat, t.psi[i]!);
          continue;
        }
        if (t.mode[i] !== 1) this.stepOut(t, i);
        t.mode[i] = 1;
        walking++;
        const speed = t.speed[i]! * Math.max(0.25, pace);
        let s = t.s[i]! + t.dir[i]! * speed * dt;
        const lenR = t.len[t.route[i]!]!;
        let arrived = false;
        if (t.dir[i]! > 0 && s >= lenR) {
          s = lenR;
          arrived = true;
        } else if (t.dir[i]! < 0 && s <= 0) {
          s = 0;
          arrived = true;
        }
        t.s[i] = s;
        this.pinSeg(t, i);
        const need = stepA[pat * MAX_STEPS + t.psi[i]!] ?? 0;
        if ((kind === P_MEET && need > 0) || kind === P_LINGER) {
          const other = this.neighbour(t, i, 6.5);
          if (other >= 0 && other !== t.lastMet[i]) {
            const pause = kind === P_LINGER ? stepB[pat * MAX_STEPS + t.psi[i]!] ?? 20 : stepB[pat * MAX_STEPS + t.psi[i]!] ?? 7;
            t.hold[i] = pause;
            t.hold[other] = Math.max(t.hold[other] ?? 0, Math.min(8, pause));
            t.lastMet[i] = other;
            this.passBetween(t, i, other, policy);
          } else if (arrived) {
            if (kind === P_LINGER) t.hold[i] = (stepB[pat * MAX_STEPS + t.psi[i]!] ?? 12) * 0.45;
            this.advance(t, i, pat, t.psi[i]!);
          }
        } else if (arrived) {
          if (onStreet && (kind === P_HOME || kind === P_DEST)) {
            t.dir[i] = t.dir[i]! > 0 ? -1 : 1;
            t.s[i] = t.dir[i]! > 0 ? 1 : Math.max(1, lenR - 1);
            this.pinSeg(t, i);
          } else {
            this.advance(t, i, pat, t.psi[i]!);
          }
        }
      }
      this.mix(t, dt, policy);
    }
    this.stats = { agents, walking, light, serious };
  }

  /** Next step in the day. Entering a stay records the sim clock. */
  private advance(t: TileCrowd, i: number, pat: number, si: number): number {
    let next = si + 1;
    if (next >= (stepCount[pat] ?? 1)) next = 0;
    t.psi[i] = next;
    t.pmet[i] = 0;
    t.mark[i] = -1;
    t.lastMet[i] = -1;
    const kind = stepKind[pat * MAX_STEPS + next] ?? P_HOME;
    const r = t.route[i]!;
    if (kind === P_HOMEWARD || (kind === P_MEET && t.s[i]! > t.len[r]! * 0.65)) {
      t.dir[i] = -1;
      t.mode[i] = 1;
      t.seg[i] = Math.max(t.off[r]!, t.off[r + 1]! - 2);
    } else if (kind === P_HOME) {
      t.mode[i] = 0;
      t.dir[i] = -1;
      t.s[i] = 0;
    } else if (kind === P_DEST) {
      t.mode[i] = 2;
      t.s[i] = t.len[r]!;
    } else {
      t.dir[i] = 1;
      t.mode[i] = 1;
      if (t.s[i]! <= 0) t.seg[i] = t.off[r]!;
    }
    return next;
  }

  /** Put someone who was indoors onto the route, spread along its whole length. */
  private stepOut(t: TileCrowd, i: number) {
    t.mode[i] = 1;
    const lenR0 = t.len[t.route[i]!] || 1;
    const span = Math.max(1, lenR0 - 1);
    // u decides who is out. A second hash decides where, so the low-u group is not all at the door.
    const along = hash01(i * 17 + (t.route[i] ?? 0) * 13 + Math.floor(t.u[i]! * 9973));
    t.s[i] = lenR0 < 4 ? lenR0 * 0.5 : Math.max(1, Math.min(span, along * lenR0));
    t.dir[i] = hash01(i * 29 + 3) < 0.5 ? 1 : -1;
    this.pinSeg(t, i);
  }

  private pinSeg(t: TileCrowd, i: number) {
    const r = t.route[i]!;
    const off = t.off;
    let seg = t.seg[i]!;
    const lo = off[r]!;
    const hi = off[r + 1]! - 2;
    const s = t.s[i]!;
    while (seg < hi && s > t.cum[seg + 1]!) seg++;
    while (seg > lo && s < t.cum[seg]!) seg--;
    t.seg[i] = seg;
  }

  /** Where this person is standing, in frame metres. */
  private locate(t: TileCrowd, i: number): { x: number; y: number } {
    const r = t.route[i]!;
    const { offX, offY, unit } = t.frame;
    const pts = t.pts;
    if (t.mode[i] === 1) {
      const seg = t.seg[i]!;
      const a = seg * 2;
      const segLen = t.cum[seg + 1]! - t.cum[seg]!;
      const f = segLen > 1e-6 ? (t.s[i]! - t.cum[seg]!) / segLen : 0;
      return {
        x: offX + (pts[a]! + (pts[a + 2]! - pts[a]!) * f) * unit,
        y: offY + (pts[a + 1]! + (pts[a + 3]! - pts[a + 1]!) * f) * unit,
      };
    }
    const atDest = t.mode[i] === 2;
    const end = atDest ? t.off[r + 1]! - 1 : t.off[r]!;
    return { x: offX + pts[end * 2]! * unit, y: offY + pts[end * 2 + 1]! * unit };
  }

  private placeAll(t: TileCrowd) {
    if (this.gridNext.length < t.n) {
      this.gridNext = new Int32Array(t.n);
      this.ax = new Float32Array(t.n);
      this.ay = new Float32Array(t.n);
    }
    this.gridHead.fill(-1);
    for (let i = 0; i < t.n; i++) {
      const p = this.locate(t, i);
      this.ax[i] = p.x;
      this.ay[i] = p.y;
      const h = ((Math.floor(p.x / 8) * 73856093) ^ (Math.floor(p.y / 8) * 19349663)) & 2047;
      this.gridNext[i] = this.gridHead[h]!;
      this.gridHead[h] = i;
    }
  }

  private neighbour(t: TileCrowd, i: number, reach: number): number {
    const x = this.ax[i]!;
    const y = this.ay[i]!;
    const r2 = reach * reach;
    const cx = Math.floor(x / 8);
    const cy = Math.floor(y / 8);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const h = (((cx + dx) * 73856093) ^ ((cy + dy) * 19349663)) & 2047;
        for (let j = this.gridHead[h]!; j >= 0; j = this.gridNext[j]!) {
          if (j === i) continue;
          const d = (this.ax[j]! - x) ** 2 + (this.ay[j]! - y) ** 2;
          if (d <= r2 && d > 0.2) return j;
        }
      }
    }
    return -1;
  }

  /** A meeting can pass a light infection. Neither person is created or removed. */
  private passBetween(t: TileCrowd, a: number, b: number, policy: MovePolicy) {
    const open = 1 - policy.distancing;
    if (open <= 0) return;
    const sick = t.state[a] === AGENT.light || t.state[b] === AGENT.light;
    if (!sick || Math.random() > 0.4 * open) return;
    for (const i of [a, b]) {
      if (t.state[i] === AGENT.neutral) {
        t.state[i] = AGENT.light;
        t.caught[i] = 1;
      }
    }
  }

  /**
   * Where this person is drawn, in frame metres, on the street rather than in the wall.
   * Walkers sit a couple of metres off the centre line. People at a door are pushed
   * down the street so the facade does not hide them.
   */
  private spot(t: TileCrowd, i: number): { x: number; y: number } {
    const { offX, offY, unit } = t.frame;
    const pts = t.pts;
    const mode = t.mode[i]!;
    const r = t.route[i]!;
    if (mode === 1) {
      const seg = t.seg[i]!;
      const a = seg * 2;
      const segLen = t.cum[seg + 1]! - t.cum[seg]!;
      const f = segLen > 1e-6 ? (t.s[i]! - t.cum[seg]!) / segLen : 0;
      const x0 = pts[a]!;
      const y0 = pts[a + 1]!;
      const x1 = pts[a + 2]!;
      const y1 = pts[a + 3]!;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const hyp = Math.hypot(dx, dy) || 1;
      const side = (i % 2 === 0 ? 1 : -1) * 2.8;
      return {
        x: offX + (x0 + dx * f) * unit + (-dy / hyp) * side,
        y: offY + (y0 + dy * f) * unit + (dx / hyp) * side,
      };
    }
    const atDest = mode === 2;
    const end = atDest ? t.off[r + 1]! - 1 : t.off[r]!;
    const next = atDest ? Math.max(t.off[r]!, end - 1) : Math.min(t.off[r + 1]! - 1, end + 1);
    const dx = pts[next * 2]! - pts[end * 2]!;
    const dy = pts[next * 2 + 1]! - pts[end * 2 + 1]!;
    const hyp = Math.hypot(dx, dy) || 1;
    const along = 8 + t.u[i]! * 28;
    const side = (i % 2 === 0 ? 1 : -1) * 2.6;
    return {
      x: offX + pts[end * 2]! * unit + (dx / hyp) * along + (-dy / hyp) * side,
      y: offY + pts[end * 2 + 1]! * unit + (dy / hyp) * along + (dx / hyp) * side,
    };
  }

  private glance(t: TileCrowd, i: number): PersonGlance {
    const pat = t.pat[i]!;
    const kind = stepKind[pat * MAX_STEPS + t.psi[i]!] ?? P_HOME;
    const place = t.places[t.placeOf[i]!]?.name || "This street";
    return {
      id: `${t.key}:${i}`,
      health: healthName(t.state[i]!),
      doing: doingName(t.mode[i]!, kind, t.hold[i]! > 0.2),
      pattern: describePattern(pat),
      place,
    };
  }

  /**
   * Writes one record per visible person: x, y, z (frame metres), state, alpha.
   * The nearest tile is written first so the block under the camera keeps its crowd.
   */
  write(out: Float32Array, max: number, cx: number, cy: number, radius: number): number {
    let n = 0;
    const r2 = radius * radius;
    const tiles = [...this.tiles.values()].sort((a, b) => {
      const da = (a.frame.offX - cx) ** 2 + (a.frame.offY - cy) ** 2;
      const db = (b.frame.offX - cx) ** 2 + (b.frame.offY - cy) ** 2;
      return da - db;
    });
    for (const t of tiles) {
      for (let i = 0; i < t.n && n < max; i++) {
        if (t.state[i] === AGENT.dead) continue;
        const p = this.spot(t, i);
        if ((p.x - cx) ** 2 + (p.y - cy) ** 2 > r2) continue;
        const o = n * 5;
        out[o] = p.x;
        out[o + 1] = p.y;
        out[o + 2] = PERSON_Z;
        out[o + 3] = t.state[i]!;
        out[o + 4] = 1;
        n++;
      }
    }
    return n;
  }

  /**
   * The person closest to a camera ray, within `reach` metres.
   * `t` is metres along the ray. Used for hover and click. Returns null when the cursor misses.
   */
  nearest(
    ox: number,
    oy: number,
    oz: number,
    dx: number,
    dy: number,
    dz: number,
    reach: number,
  ): { t: number; glance: PersonGlance } | null {
    const reach2 = reach * reach;
    let bestT = Infinity;
    let bestTile: TileCrowd | null = null;
    let bestI = -1;
    for (const tile of this.tiles.values()) {
      for (let i = 0; i < tile.n; i++) {
        if (tile.state[i] === AGENT.dead) continue;
        const p = this.spot(tile, i);
        const vx = p.x - ox;
        const vy = p.y - oy;
        const vz = PERSON_Z - oz;
        const along = vx * dx + vy * dy + vz * dz;
        if (along < 4) continue;
        const qx = ox + dx * along;
        const qy = oy + dy * along;
        const qz = oz + dz * along;
        const d2 = (p.x - qx) ** 2 + (p.y - qy) ** 2 + (PERSON_Z - qz) ** 2;
        if (d2 <= reach2 && along < bestT) {
          bestT = along;
          bestTile = tile;
          bestI = i;
        }
      }
    }
    if (!bestTile || bestI < 0) return null;
    return { t: bestT, glance: this.glance(bestTile, bestI) };
  }

  /** Short trails: TRAIL_N points behind each walking agent. Five floats per vertex: x, y, z, fade, state. */
  writeTrails(out: Float32Array, max: number, cx: number, cy: number, radius: number): number {
    let n = 0;
    const r2 = radius * radius;
    for (const t of this.tiles.values()) {
      const { offX, offY, unit } = t.frame;
      const pts = t.pts;
      for (let i = 0; i < t.n && n + TRAIL_N * 2 <= max; i++) {
        if (t.mode[i] !== 1 || t.state[i] === AGENT.dead) continue;
        const r = t.route[i]!;
        const lo = t.off[r]!, hi = t.off[r + 1]! - 2;
        let px = 0, py = 0;
        let seg = t.seg[i]!;
        const dir = t.dir[i]!;
        let have = false;
        for (let k = 0; k <= TRAIL_N; k++) {
          const s = Math.max(0, Math.min(t.len[r]!, t.s[i]! - dir * k * STEP_M * 1.6));
          while (seg < hi && s > t.cum[seg + 1]!) seg++;
          while (seg > lo && s < t.cum[seg]!) seg--;
          const a = seg * 2;
          const segLen = t.cum[seg + 1]! - t.cum[seg]!;
          const f = segLen > 1e-6 ? (s - t.cum[seg]!) / segLen : 0;
          const x = offX + (pts[a]! + (pts[a + 2]! - pts[a]!) * f) * unit;
          const y = offY + (pts[a + 1]! + (pts[a + 3]! - pts[a + 1]!) * f) * unit;
          if (k > 0 && have) {
            if ((x - cx) ** 2 + (y - cy) ** 2 > r2) break;
            const o = n * 5;
            const st = t.state[i]!;
            out[o] = px;
            out[o + 1] = py;
            out[o + 2] = 1.5;
            out[o + 3] = 1 - (k - 1) / TRAIL_N;
            out[o + 4] = st;
            out[o + 5] = x;
            out[o + 6] = y;
            out[o + 7] = 1.5;
            out[o + 8] = 1 - k / TRAIL_N;
            out[o + 9] = st;
            n += 2;
          }
          px = x;
          py = y;
          have = true;
        }
      }
    }
    return n;
  }

  /**
   * Infected share of the sample around each district label, for the floating percentages.
   * Not per frame: the caller runs it about once a second.
   */
  districtShares(): { tile: string; name: string; x: number; y: number; share: number; agents: number }[] {
    const out: { tile: string; name: string; x: number; y: number; share: number; agents: number }[] = [];
    for (const t of this.tiles.values()) {
      const tot = new Uint16Array(t.places.length);
      const inf = new Uint16Array(t.places.length);
      for (let i = 0; i < t.n; i++) {
        const k = t.placeOf[i]!;
        if (k < 0) continue;
        tot[k]!++;
        if (t.state[i] === AGENT.light || t.state[i] === AGENT.serious) inf[k]!++;
      }
      t.places.forEach((p, k) => {
        if (tot[k]! >= 6) out.push({ tile: t.key, name: p.name, x: p.x, y: p.y, share: inf[k]! / tot[k]!, agents: tot[k]! });
      });
    }
    return out;
  }

  /** Where a few tracked, infected people are right now: x, y in frame metres. */
  tracked(max: number): { x: number; y: number; state: number }[] {
    const out: { x: number; y: number; state: number }[] = [];
    for (const t of this.tiles.values()) {
      for (let i = 0; i < t.n && out.length < max; i += 11) {
        if (t.mode[i] !== 1 || (t.state[i] !== AGENT.light && t.state[i] !== AGENT.serious)) continue;
        const seg = t.seg[i]!;
        const a = seg * 2;
        const segLen = t.cum[seg + 1]! - t.cum[seg]!;
        const f = segLen > 1e-6 ? (t.s[i]! - t.cum[seg]!) / segLen : 0;
        out.push({
          x: t.frame.offX + (t.pts[a]! + (t.pts[a + 2]! - t.pts[a]!) * f) * t.frame.unit,
          y: t.frame.offY + (t.pts[a + 1]! + (t.pts[a + 3]! - t.pts[a + 1]!) * f) * t.frame.unit,
          state: t.state[i]!,
        });
      }
    }
    return out;
  }

  /** Links between places: infected people's home and destination. Tile units, with their tile. */
  chains(mesh: Map<string, TileMesh>, max: number): { tile: string; ax: number; ay: number; bx: number; by: number; state: number }[] {
    const out: { tile: string; ax: number; ay: number; bx: number; by: number; state: number }[] = [];
    for (const t of this.tiles.values()) {
      const m = mesh.get(t.key);
      if (!m) continue;
      for (let i = 0; i < t.n && out.length < max; i += 3) {
        const st = t.state[i]!;
        if (st !== AGENT.light && st !== AGENT.serious) continue;
        const r = t.route[i]!;
        const a = t.off[r]! * 2;
        const b = (t.off[r + 1]! - 1) * 2;
        out.push({ tile: t.key, ax: t.pts[a]!, ay: t.pts[a + 1]!, bx: t.pts[b]!, by: t.pts[b + 1]!, state: st });
      }
    }
    return out;
  }
}
