/**
 * Drives the product's hologram crowd (`CityCrowd`) from Node over the captured Munich routes.
 * The frame loop mirrors HologramCityLayer: frame dt clamped to 0.05 s (line 1654), the
 * activity recomputed four times a second (tick, line 1217), then `crowd.update`.
 *
 * Three ways to feed the clock, because the product does not feed it the way the engine expects:
 *   live    - the scenario clock reaches the crowd every frame (what the engine was written for)
 *   product - the crowd only sees a new time when the integrator takes a step, every 6 simulated
 *             hours (PreparednessMap.tsx:722, world-state.ts:20), pushed at most every 90 ms
 *   paused  - the clock is still, so only the wall-clock "parade" moves people
 */

import { AGENT, CityCrowd, NO_SHARES, activityAt, type Activity, type CityShares, type MovePolicy } from "@/lib/hologram/city-engine";
import { projectPoint } from "@/lib/hologram/geo";
import { personIdentity } from "@/lib/hologram/people";

import { paradeOf, poseOf, spotOf, tilesOf, type TileView } from "../lib/crowd-access";
import { meshOf, type Fixture, type FixtureView } from "../lib/fixture";
import { ACTIVITY, activityOf } from "../lib/pattern";

export const MAX_AGENTS = 9000; // HologramCityLayer.ts:71
export const STEP_SEC = 0.25 * 86400; // world-state.ts:20, DT_DAYS
export const PUSH_SEC = 0.09; // PreparednessShell.tsx:186
export const TICK_SEC = 0.25; // HologramCityLayer.ts tick
export const NO_POLICY: MovePolicy = { distancing: 0, travelReduction: 0, schoolClosed: false };

export type ClockMode = { kind: "live"; scale: number } | { kind: "product"; scale: number } | { kind: "paused" };

export type SimSpec = {
  fixture: Fixture;
  seedShift: number;
  /** Scenario seconds on the true clock at the start. */
  startSec: number;
  /** Scenario seconds the crowd has been told. Defaults to startSec. */
  seenSec?: number;
  clock: ClockMode;
  policy?: MovePolicy;
  shares?: CityShares;
};

/** Scenario seconds for a local clock hour on a given scenario day in Munich. */
export function secAtLocalHour(fixture: Fixture, day: number, hour: number): number {
  return day * 86400 + (hour - fixture.scenario.lng / 15) * 3600;
}

export function simStep(sec: number): number {
  return Math.max(1, Math.ceil(sec / STEP_SEC));
}

/** The scenario clock and the time the crowd is actually told, for one way of feeding it. */
export class ClockFeed {
  wall = 0;
  simSec: number;
  seenSec: number;
  private lastPush = 0;
  private readonly mode: ClockMode;

  constructor(mode: ClockMode, startSec: number, seenSec = startSec) {
    this.mode = mode;
    this.simSec = startSec;
    this.seenSec = seenSec;
  }

  advance(dtWall: number) {
    this.wall += dtWall;
    const clock = this.mode;
    switch (clock.kind) {
      case "paused":
        return;
      case "live":
        this.simSec += clock.scale * dtWall;
        this.seenSec = this.simSec;
        return;
      case "product":
        this.simSec += clock.scale * dtWall;
        if (this.wall - this.lastPush >= PUSH_SEC) {
          this.lastPush = this.wall;
          if (simStep(this.simSec) !== simStep(this.seenSec)) this.seenSec = this.simSec;
        }
        return;
      default: {
        const never: never = clock;
        throw new Error(`unknown clock ${String(never)}`);
      }
    }
  }
}

export class Sim {
  readonly crowd = new CityCrowd();
  readonly tiles: TileView[];
  readonly base: number[] = [];
  readonly routeBase: number[] = [];
  readonly agents: number;
  readonly routes: number;
  /** Per agent, fixed. */
  readonly tileOf: Uint16Array;
  readonly indexOf: Uint16Array;
  readonly routeOf: Int32Array;
  /** Per agent, refreshed by observe(). */
  readonly act: Uint8Array;
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly heading: Float32Array;
  readonly doing: (string | undefined)[];
  readonly clock: ClockFeed;
  activity: Activity;
  policy: MovePolicy;
  private readonly spec: SimSpec;
  private lastTick = -1;

  constructor(spec: SimSpec) {
    this.spec = spec;
    this.policy = spec.policy ?? NO_POLICY;
    for (const t of spec.fixture.tiles) this.crowd.addTile(meshOf(t, spec.seedShift), t.frame, 8, false, t.perRoute);
    this.crowd.setShares(spec.shares ?? NO_SHARES);
    this.tiles = tilesOf(this.crowd);
    let agents = 0;
    let routes = 0;
    for (const t of this.tiles) {
      this.base.push(agents);
      this.routeBase.push(routes);
      agents += t.n;
      routes += t.len.length;
    }
    this.agents = agents;
    this.routes = routes;
    this.tileOf = new Uint16Array(agents);
    this.indexOf = new Uint16Array(agents);
    this.routeOf = new Int32Array(agents);
    this.act = new Uint8Array(agents);
    this.x = new Float32Array(agents);
    this.y = new Float32Array(agents);
    this.heading = new Float32Array(agents);
    this.doing = new Array<string | undefined>(agents);
    this.tiles.forEach((t, k) => {
      for (let i = 0; i < t.n; i++) {
        const g = this.base[k]! + i;
        this.tileOf[g] = k;
        this.indexOf[g] = i;
        this.routeOf[g] = this.routeBase[k]! + t.route[i]!;
      }
    });
    this.clock = new ClockFeed(spec.clock, spec.startSec, spec.seenSec ?? spec.startSec);
    this.activity = this.activityNow();
    this.crowd.update(0, this.activity, this.policy, this.seenSec);
  }

  get wall(): number {
    return this.clock.wall;
  }

  get seenSec(): number {
    return this.clock.seenSec;
  }

  get simSec(): number {
    return this.clock.simSec;
  }

  private activityNow(): Activity {
    return activityAt(this.seenSec, this.spec.fixture.scenario.t0Utc, this.spec.fixture.scenario.lng);
  }

  /** One rendered frame, exactly as the layer does it. */
  frame(frameSec: number) {
    this.clock.advance(frameSec);
    if (this.wall - this.lastTick >= TICK_SEC) {
      this.lastTick = this.wall;
      this.activity = this.activityNow();
    }
    this.crowd.update(Math.min(0.05, frameSec), this.activity, this.policy, this.seenSec);
  }

  /**
   * Many frames in one call. The crowd's position is a pure function of the hour and of the
   * summed frame time, so one update with the summed time lands where the frames would.
   * `suite.ts` checks this against frame-exact stepping and reports the largest gap.
   */
  leap(wallSec: number) {
    this.clock.advance(wallSec);
    this.activity = this.activityNow();
    this.crowd.update(wallSec, this.activity, this.policy, this.seenSec);
  }

  get parade(): number {
    return paradeOf(this.crowd);
  }

  /** Fills act, x, y, heading for every agent who is not indoors. */
  observe() {
    this.tiles.forEach((t, k) => {
      const base = this.base[k]!;
      for (let i = 0; i < t.n; i++) {
        const g = base + i;
        if (t.mode[i] === 0) {
          this.act[g] = ACTIVITY.indoors;
          this.doing[g] = undefined;
          continue;
        }
        const pose = poseOf(this.crowd, t, i, this.activity, this.policy);
        this.act[g] = activityOf(pose.doing);
        this.doing[g] = pose.doing;
        const p = spotOf(this.crowd, t, i);
        this.x[g] = p.x;
        this.y[g] = p.y;
        this.heading[g] = p.heading;
      }
    });
  }

  /**
   * Who is on screen, by the product's own rule: not indoors, not dead, inside the draw radius
   * of the focus, inside the 9,000 cap in nearest-tile order (city-engine.ts:837), and inside
   * the viewport of the captured camera matrix. Call observe() first. Buildings hiding a
   * person are not modelled; both views look straight down, where nothing is hidden.
   */
  visible(view: FixtureView, flags: Uint8Array, sx?: Float32Array, sy?: Float32Array): { written: number; onScreen: number } {
    flags.fill(0);
    const radius = Math.max(700, Math.min(3200, view.camZ * 3));
    const r2 = radius * radius;
    const cx = view.focus.x;
    const cy = view.focus.y;
    const order = this.tiles
      .map((t, k) => ({ t, k, d: (t.frame.offX - cx) ** 2 + (t.frame.offY - cy) ** 2 }))
      .sort((a, b) => a.d - b.d);
    let written = 0;
    let onScreen = 0;
    for (const { t, k } of order) {
      const base = this.base[k]!;
      for (let i = 0; i < t.n && written < MAX_AGENTS; i++) {
        if (t.mode[i] === 0 || t.state[i] === AGENT.dead) continue;
        const g = base + i;
        const px = this.x[g]!;
        const py = this.y[g]!;
        if ((px - cx) ** 2 + (py - cy) ** 2 > r2) continue;
        written++;
        const p = projectPoint(view.mvp, px, py, 3.4, view.width, view.height);
        if (!p || p.x < 0 || p.y < 0 || p.x > view.width || p.y > view.height) continue;
        flags[g] = 1;
        if (sx && sy) {
          sx[g] = p.x;
          sy[g] = p.y;
        }
        onScreen++;
      }
    }
    return { written, onScreen };
  }

  name(g: number): string {
    const t = this.tiles[this.tileOf[g]!]!;
    const i = this.indexOf[g]!;
    const who = personIdentity(t.seed, i, t.destKind[t.route[i]!] ?? 0);
    return `${who.name} (${who.role}, ${t.key}:${i})`;
  }

  tile(g: number): TileView {
    return this.tiles[this.tileOf[g]!]!;
  }
}
