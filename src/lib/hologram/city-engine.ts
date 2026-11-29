/**
 * City-scale engine for the hologram view: when people are out, how full each building is, who
 * is walking where, and which places are linked. Pure TypeScript: no DOM, no GL. The renderer
 * asks this for numbers; it never decides anything here.
 *
 * What is modelled and what is not (also said in the UI where it matters):
 * - Street agents are a sample of the city, one stable id each, walking routes between doors.
 *   The sample is not the whole census. The scenario population is not reduced to fit the frame.
 * - Where they stand at a given hour is a function of the tile seed and the clock, so a replay
 *   with the same seed puts the same person at the same door.
 * - Building capacity, people inside and infected counts are estimates from footprint area,
 *   height, use and the city's infection share. They are labelled "est." wherever shown.
 */

import { hash01 } from "./geo";
import { personIdentity, poseAtHour, roleFor, type DayPose } from "./people";
import { PATTERN_COUNT, describePattern } from "./patterns";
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
 * Share of a tile's sample that the old flow curve would put outdoors.
 * The drawn crowd uses the day schedule in `people.ts` instead. This curve
 * stays for checks: rush hour is high, the middle of the night is thin.
 */
export function streetShare(flow: number): number {
  const f = Math.max(0, Math.min(1, flow));
  return Math.max(0.07, Math.min(0.92, 0.07 + 0.85 * f));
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
  /** Named agents standing at this door. Empty when nobody in the sample is there. */
  atDoor: string;
};

/** One modelled person, for the hover chip and the click card. */
export type PersonGlance = {
  id: string;
  name: string;
  age: string;
  role: string;
  health: string;
  doing: string;
  next: string;
  pattern: string;
  timeline: string;
  place: string;
  met: string;
  trace: string;
  log: string;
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
    atDoor: "",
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
  /** Which of the 1,000 day-patterns this person is on. */
  pat: Uint16Array;
  role: Uint8Array;
  /** Index of the person who infected them, or -1 when the city share seeded it. */
  infector: Int16Array;
  /** Building index of the destination door, per person. */
  destIndex: Uint16Array;
  /** Up to three people met today, -1 when empty. Stride 3. */
  met: Int16Array;
  seed: number;
  places: { x: number; y: number; name: string }[];
  placeOf: Int16Array;
};

type StreetLog = { hour: number; text: string; who: string; from: string };

export type CrowdStats = { agents: number; walking: number; light: number; serious: number };

const STEP_M = 2.2;
const TRAIL_N = 4;

export class CityCrowd {
  private tiles = new Map<string, TileCrowd>();
  private shares: CityShares = NO_SHARES;
  private initialised = false;
  /** Seconds the crowd has been stepping, for the small shuffle while people stand. */
  private now = 0;
  /** Wall-clock seconds the walk has been advancing while the scenario clock is still. */
  private parade = 0;
  private bucket = -1;
  private distancing = 0;
  private act: Activity = { hour: 9, weekend: false, flow: 0.5, outbound: true };
  private policy: MovePolicy = { distancing: 0, travelReduction: 0, schoolClosed: false };
  private log: StreetLog[] = [];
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
      role: new Uint8Array(n),
      infector: new Int16Array(n),
      destIndex: new Uint16Array(n),
      met: new Int16Array(n * 3),
      seed: mesh.x * 7919 + mesh.y * 104729,
      places: mesh.places.map((p) => ({ x: p.x, y: p.y, name: p.name })),
      placeOf: new Int16Array(n),
    };
    const seed = t.seed;
    t.met.fill(-1);
    t.infector.fill(-1);
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / perRoute);
      t.route[i] = r;
      t.thr[i] = hash01(seed + i * 31 + 1);
      t.u[i] = hash01(seed + i * 17 + 5);
      const role = roleFor(seed, i, destKind[r] ?? 0);
      t.role[i] = role;
      t.speed[i] = role === 9 ? 7.2 : role === 8 ? 2.1 : 1.15 + hash01(seed + i * 13 + 9) * 0.45;
      t.seg[i] = off[r]!;
      t.pat[i] = (seed + i * 17) % PATTERN_COUNT;
      t.destIndex[i] = mesh.routeMeta[r * R_STRIDE + 1] ?? 0;
      const night = weekend || hour < 6 || hour >= 19;
      t.mode[i] = night ? 0 : 1;
      t.dir[i] = 1;
      t.s[i] = 0;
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

  /** Put every person where the clock says, then walk them a little so a paused drill still moves. */
  pose(act: Activity, policy: MovePolicy, paradeSec = 0) {
    this.act = act;
    this.policy = policy;
    this.parade = paradeSec;
    this.distancing = policy.distancing;
    for (const t of this.tiles.values()) this.applyPose(t, act, policy, paradeSec);
  }

  update(dt: number, act: Activity, policy: MovePolicy, simTimeSec = 0) {
    if (!this.initialised) return;
    this.act = act;
    this.policy = policy;
    this.now += dt;
    this.parade += Math.max(0, dt);
    this.distancing = policy.distancing;
    let walking = 0;
    let light = 0;
    let serious = 0;
    let agents = 0;
    for (const t of this.tiles.values()) {
      this.applyPose(t, act, policy, this.parade);
      for (let i = 0; i < t.n; i++) {
        agents++;
        const st = t.state[i]!;
        if (st === AGENT.light) light++;
        else if (st === AGENT.serious) serious++;
        if (t.mode[i] === 1) walking++;
      }
    }
    const bucket = Math.floor(Math.max(0, simTimeSec) / 600);
    if (bucket !== this.bucket) {
      this.bucket = bucket;
      this.spread(act, policy, bucket);
    }
    this.stats = { agents, walking, light, serious };
  }

  private applyPose(t: TileCrowd, act: Activity, policy: MovePolicy, paradeSec: number) {
    for (let i = 0; i < t.n; i++) {
      const r = t.route[i]!;
      const pose = poseAtHour({
        hour: act.hour,
        weekend: act.weekend,
        u: t.u[i]!,
        roleId: t.role[i]!,
        speed: t.speed[i]!,
        lengthM: t.len[r] || 20,
        schoolClosed: policy.schoolClosed,
        destKind: t.destKind[r] ?? 0,
      });
      t.mode[i] = pose.mode;
      t.dir[i] = pose.dir;
      let metres = pose.metres;
      if (pose.mode === 1 && paradeSec > 0 && t.role[i] !== 9) {
        const step = paradeSec * t.speed[i]! * Math.max(0.35, 1 - policy.distancing * 0.45);
        const span = Math.max(12, (t.len[r] || 20) * 0.35);
        const folded = step % (span * 2);
        const along = folded > span ? span * 2 - folded : folded;
        metres = pose.dir > 0 ? Math.min(t.len[r] || metres, metres + along) : Math.max(0, metres - along);
      }
      t.s[i] = metres;
      this.pinSeg(t, i);
    }
  }

  private pinSeg(t: TileCrowd, i: number) {
    const r = t.route[i]!;
    const off = t.off;
    let seg = t.seg[i]!;
    const lo = off[r]!;
    const hi = Math.max(lo, off[r + 1]! - 2);
    const s = t.s[i]!;
    while (seg < hi && s > t.cum[seg + 1]!) seg++;
    while (seg > lo && s < t.cum[seg]!) seg--;
    t.seg[i] = seg;
  }

  private placeAll(t: TileCrowd) {
    if (this.gridNext.length < t.n) {
      this.gridNext = new Int32Array(t.n);
      this.ax = new Float32Array(t.n);
      this.ay = new Float32Array(t.n);
    }
    this.gridHead.fill(-1);
    for (let i = 0; i < t.n; i++) {
      const p = this.spot(t, i);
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
          if (d <= r2 && d > 0.35) return j;
        }
      }
    }
    return -1;
  }

  /** One pass per ten simulated minutes. The roll is a hash, so a replay hits the same pairs. */
  private spread(act: Activity, policy: MovePolicy, bucket: number) {
    const open = Math.max(0, 1 - policy.distancing);
    if (open <= 0) return;
    for (const t of this.tiles.values()) {
      this.placeAll(t);
      const seen = new Uint8Array(t.n);
      for (let i = 0; i < t.n; i++) {
        if (t.mode[i] === 0 || seen[i]) continue;
        const j = this.neighbour(t, i, 3.4);
        if (j < 0 || t.mode[j] === 0) continue;
        seen[i] = 1;
        seen[j] = 1;
        this.remember(t, i, j);
        this.remember(t, j, i);
        const a = Math.min(i, j);
        const b = Math.max(i, j);
        const aSick = t.state[a] === AGENT.light;
        const bSick = t.state[b] === AGENT.light;
        if (aSick === bSick) continue;
        if (t.state[a] !== AGENT.neutral && t.state[b] !== AGENT.neutral) continue;
        const indoors = t.mode[a] === 2 || t.mode[b] === 2;
        const roll = hash01(t.seed + a * 17 + b * 131 + bucket * 97 + 11);
        const chance = (indoors ? 0.62 : 0.28) * open;
        if (roll > chance) continue;
        const victim = t.state[a] === AGENT.neutral ? a : b;
        const source = victim === a ? b : a;
        if (t.infector[victim]! >= 0) continue;
        t.state[victim] = AGENT.light;
        t.caught[victim] = 1;
        t.infector[victim] = source;
        this.pushLog(act.hour, t, source, victim);
      }
    }
  }

  private remember(t: TileCrowd, i: number, other: number) {
    const base = i * 3;
    for (let k = 0; k < 3; k++) if (t.met[base + k] === other) return;
    for (let k = 0; k < 3; k++) {
      if (t.met[base + k]! < 0) {
        t.met[base + k] = other;
        return;
      }
    }
    t.met[base + 2] = other;
  }

  private pushLog(hour: number, t: TileCrowd, source: number, victim: number) {
    const from = personIdentity(t.seed, source, t.destKind[t.route[source]!] ?? 0);
    const who = personIdentity(t.seed, victim, t.destKind[t.route[victim]!] ?? 0);
    const place = t.places[t.placeOf[victim]!]?.name || "this street";
    const minutes = 8 + Math.floor(hash01(t.seed + source * 3 + victim * 19) * 12);
    const h = Math.floor(hour) % 24;
    const m = Math.floor((hour % 1) * 60);
    const clock = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const text = `${clock} - ${place} - transmission, ${minutes} min close contact with ${from.name}, a ${from.role}`;
    this.log.unshift({ hour, text, who: who.name, from: from.name });
    if (this.log.length > 16) this.log.length = 16;
  }

  lines(): string[] {
    return this.log.map((row) => row.text);
  }

  /** The drawn spot for one agent. Used by the replay check and by follow. */
  sample(key: string, index: number): { x: number; y: number; mode: number; name: string; role: string } | null {
    const t = this.tiles.get(key);
    if (!t || index < 0 || index >= t.n) return null;
    const p = this.spot(t, index);
    const who = personIdentity(t.seed, index, t.destKind[t.route[index]!] ?? 0);
    return { x: p.x, y: p.y, mode: t.mode[index]!, name: who.name, role: who.role };
  }

  spotOf(id: string): { x: number; y: number } | null {
    const cut = id.lastIndexOf(":");
    if (cut < 0) return null;
    const row = this.sample(id.slice(0, cut), Number(id.slice(cut + 1)));
    if (!row || row.mode === 0) return null;
    return { x: row.x, y: row.y };
  }

  atDoor(key: string, building: number): string {
    const t = this.tiles.get(key);
    if (!t) return "No street sample is loaded for this block.";
    const names: string[] = [];
    for (let i = 0; i < t.n && names.length < 4; i++) {
      if (t.mode[i] !== 2 || t.destIndex[i] !== building) continue;
      const who = personIdentity(t.seed, i, t.destKind[t.route[i]!] ?? 0);
      names.push(`${who.name} (${who.role})`);
    }
    if (!names.length) {
      return "No sampled agent is at this door. People inside are an estimate from floor area, not a named list. This sample does not keep who entered and left over the last hour.";
    }
    return `At the door now: ${names.join(", ")}. People inside are still an estimate. This sample does not keep who entered and left over the last hour.`;
  }

  /** Short lines between people close enough for the model to count a contact. */
  writeLinks(out: Float32Array, max: number, cx: number, cy: number, radius: number): number {
    let n = 0;
    const r2 = radius * radius;
    for (const t of this.tiles.values()) {
      this.placeAll(t);
      const seen = new Uint8Array(t.n);
      for (let i = 0; i < t.n && n + 2 <= max; i++) {
        if (t.mode[i] === 0 || seen[i]) continue;
        const j = this.neighbour(t, i, 3.4);
        if (j < 0 || j < i || t.mode[j] === 0) continue;
        const sick = t.state[i] === AGENT.light || t.state[i] === AGENT.serious || t.state[j] === AGENT.light || t.state[j] === AGENT.serious;
        if (!sick) continue;
        seen[i] = 1;
        seen[j] = 1;
        const ax = this.ax[i]!;
        const ay = this.ay[i]!;
        if ((ax - cx) ** 2 + (ay - cy) ** 2 > r2) continue;
        const o = n * 5;
        out[o] = ax;
        out[o + 1] = ay;
        out[o + 2] = PERSON_Z;
        out[o + 3] = 0.35;
        out[o + 4] = t.state[i]!;
        out[o + 5] = this.ax[j]!;
        out[o + 6] = this.ay[j]!;
        out[o + 7] = PERSON_Z;
        out[o + 8] = 0.2;
        out[o + 9] = t.state[j]!;
        n += 2;
      }
    }
    return n;
  }

  /**
   * Where this person is drawn, in frame metres, on the street rather than in the wall.
   * Walkers sit a few metres off the centre line. Drivers stay on the centre line.
   */
  private spot(t: TileCrowd, i: number): { x: number; y: number; heading: number } {
    const { offX, offY, unit } = t.frame;
    const pts = t.pts;
    const r = t.route[i]!;
    const seg = t.mode[i] === 1 ? t.seg[i]! : t.mode[i] === 2 ? Math.max(t.off[r]!, t.off[r + 1]! - 2) : t.off[r]!;
    const a = seg * 2;
    const x0 = pts[a] ?? 0;
    const y0 = pts[a + 1] ?? 0;
    const x1 = pts[a + 2] ?? x0;
    const y1 = pts[a + 3] ?? y0;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const hyp = Math.hypot(dx, dy) || 1;
    const driver = t.role[i] === 9;
    const side = driver ? 0 : (i % 2 === 0 ? 1 : -1) * (4.2 + this.distancing * 3.2);
    const along = t.mode[i] === 1 ? 0 : t.mode[i] === 2 ? 6 + t.u[i]! * 10 : 4;
    const fx = t.mode[i] === 1 ? (t.cum[seg + 1]! - t.cum[seg]! > 1e-6 ? (t.s[i]! - t.cum[seg]!) / (t.cum[seg + 1]! - t.cum[seg]!) : 0) : 0;
    const px = x0 + dx * (t.mode[i] === 1 ? fx : 0);
    const py = y0 + dy * (t.mode[i] === 1 ? fx : 0);
    const heading = Math.atan2(dy * t.dir[i]!, dx * t.dir[i]!);
    return {
      x: offX + px * unit + (dx / hyp) * along + (-dy / hyp) * side,
      y: offY + py * unit + (dy / hyp) * along + (dx / hyp) * side,
      heading,
    };
  }

  private poseOf(t: TileCrowd, i: number, act: Activity, policy: MovePolicy): DayPose {
    const r = t.route[i]!;
    return poseAtHour({
      hour: act.hour,
      weekend: act.weekend,
      u: t.u[i]!,
      roleId: t.role[i]!,
      speed: t.speed[i]!,
      lengthM: t.len[r] || 20,
      schoolClosed: policy.schoolClosed,
      destKind: t.destKind[r] ?? 0,
    });
  }

  private glance(t: TileCrowd, i: number): PersonGlance {
    const pose = this.poseOf(t, i, this.act, this.policy);
    const who = personIdentity(t.seed, i, t.destKind[t.route[i]!] ?? 0);
    const place = t.places[t.placeOf[i]!]?.name || "This street";
    const met: string[] = [];
    for (let k = 0; k < 3; k++) {
      const other = t.met[i * 3 + k]!;
      if (other < 0) continue;
      const them = personIdentity(t.seed, other, t.destKind[t.route[other]!] ?? 0);
      met.push(`${them.name} (${them.role})`);
    }
    let trace = "No contact in this street sample has passed it to them.";
    if (t.state[i] === AGENT.light || t.state[i] === AGENT.serious) {
      const src = t.infector[i]!;
      if (src >= 0) {
        const from = personIdentity(t.seed, src, t.destKind[t.route[src]!] ?? 0);
        const hop = t.infector[src]! >= 0 ? personIdentity(t.seed, t.infector[src]!, t.destKind[t.route[t.infector[src]!]!] ?? 0).name : "";
        trace = hop
          ? `Caught it from ${from.name}, a ${from.role}, at ${place}. ${from.name} had it from ${hop}.`
          : `Caught it from ${from.name}, a ${from.role}, at ${place}. That is the start of this chain in the sample.`;
      } else {
        trace = "Seeded with the city's infectious share. No person in this sample has been traced as the source.";
      }
    }
    const own = this.log.find((row) => row.who === who.name);
    return {
      id: `${t.key}:${i}`,
      name: who.name,
      age: who.age,
      role: who.role,
      health: healthName(t.state[i]!),
      doing: pose.doing,
      next: pose.next,
      pattern: describePattern(t.pat[i]!),
      timeline: pose.timeline,
      place,
      met: met.length ? met.join(", ") : "No close contact recorded in this ten-minute block.",
      trace,
      log: own?.text ?? (this.log[0]?.text ?? "No transmission in the loaded streets yet."),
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
        if (t.mode[i] === 0 || t.state[i] === AGENT.dead) continue;
        const p = this.spot(t, i);
        if ((p.x - cx) ** 2 + (p.y - cy) ** 2 > r2) continue;
        const o = n * 6;
        out[o] = p.x;
        out[o + 1] = p.y;
        out[o + 2] = PERSON_Z;
        out[o + 3] = t.state[i]!;
        out[o + 4] = 1;
        out[o + 5] = p.heading;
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
        if (tile.mode[i] === 0 || tile.state[i] === AGENT.dead) continue;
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
