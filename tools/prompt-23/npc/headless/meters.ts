/**
 * The Prompt 23 B4 meters, applied to one camera view of one run. All of them read the crowd
 * from outside. Definitions are in lib/pattern.ts and in docs/audit/prompt-23/npc.md.
 */

import { ACTIVITY, ACTIVITY_NAME, patternKey, type ActivityCode } from "../lib/pattern";
import { entropyBits, mean, pct, quantile, round } from "../lib/out";
import type { FixtureView } from "../lib/fixture";
import type { Sim } from "./driver";

export type MeterOptions = {
  /** Wall seconds between samples. */
  sampleSec: number;
  /** The repetition window, seconds. Prompt 23 says 60. */
  windowSec: number;
  /** False when the run is shorter than two windows: windowed meters are then not reported. */
  windowed: boolean;
  /** Run the neighbour-group scan every this many samples. */
  syncEvery: number;
  /** Screen margin: an agent that shows up or goes missing further in than this has popped. */
  marginPx: number;
  /** Metres between two samples that nothing in the product can legitimately cover. */
  jumpM: number;
};

/** Remembers, per key, the two agents who last showed it, so "someone else did this within the window" is one lookup. */
class LastTwo {
  private readonly map = new Map<number, Int32Array>();

  seen(key: number, agent: number, s: number) {
    const e = this.map.get(key);
    if (!e) {
      this.map.set(key, Int32Array.of(agent, s, -1, -1_000_000));
      return;
    }
    if (e[0] === agent) {
      e[1] = s;
      return;
    }
    e[2] = e[0]!;
    e[3] = e[1]!;
    e[0] = agent;
    e[1] = s;
  }

  other(key: number, agent: number, s: number, win: number): boolean {
    const e = this.map.get(key);
    if (!e) return false;
    if (e[0] !== agent) return e[1]! >= s - win;
    return e[2]! >= 0 && e[3]! >= s - win;
  }

  get size(): number {
    return this.map.size;
  }
}

type Example = Record<string, string | number | boolean | string[]>;

const RING = 6;
const LINK_M = 3;
const CELL_M = 8;

export class ViewMeter {
  private readonly n: number;
  private readonly vis: Uint8Array;
  private readonly prevVis: Uint8Array;
  private readonly sx: Float32Array;
  private readonly sy: Float32Array;
  private readonly prevSx: Float32Array;
  private readonly prevSy: Float32Array;
  private readonly prevX: Float32Array;
  private readonly prevY: Float32Array;
  private readonly prevAct: Uint8Array;
  private readonly door: Uint8Array;
  private readonly prevDoor: Uint8Array;
  private readonly key: Float64Array;
  private readonly lastKey: Float64Array;
  private readonly keyRing: Float64Array;
  private readonly keyRingAt: Int32Array;
  private readonly keyRingPos: Uint8Array;
  private readonly selfAt: Int32Array;
  private readonly cell: Int32Array;
  private readonly cellRing: Int32Array;
  private readonly cellRingAt: Int32Array;
  private readonly cellRingPos: Uint8Array;
  private readonly retraceAt: Int32Array;
  private readonly stillSince: Int32Array;
  private readonly dupG0 = new LastTwo();
  private readonly dupG1 = new LastTwo();
  private readonly dupG1r = new LastTwo();
  private s = 0;
  private readonly win: number;

  private agentSamples = 0;
  private windowSamples = 0;
  private windowVisible = 0;
  private hitG0 = 0;
  private hitG1 = 0;
  private hitG1r = 0;
  private hitSelf = 0;
  private hitRetrace = 0;
  private hitFrozen = 0;
  private readonly frozenBy = new Uint32Array(9);
  private readonly series: number[] = [];
  private readonly visibleSeries: number[] = [];
  private readonly writtenSeries: number[] = [];
  private readonly byActivity = new Float64Array(9);

  private moving = 0;
  private backwards = 0;
  private walkerSamples = 0;
  private stalled = 0;
  private doubled = 0;

  private minute = -1;
  private minuteKeys = new Map<number, number>();
  private minuteAct = new Float64Array(9);
  private minuteRoute = new Map<number, Float64Array>();
  private minuteVisible = 0;
  private minuteSamples = 0;
  private readonly minutes: { minute: number; visible: number; patternBits: number; patternNorm: number; effectivePatterns: number; activityBits: number; streets: number; streetBitsMean: number; streetBitsMedian: number; streetsAllSame: number }[] = [];

  private syncScans = 0;
  private syncGroups = 0;
  private syncAgents = 0;
  private syncVisible = 0;
  private syncGroupsNoDoor = 0;
  private syncAgentsNoDoor = 0;
  private syncLockstep = 0;
  private syncLargest = 0;
  private stackedAgents = 0;
  private readonly syncBy = new Uint32Array(9);
  private readonly syncExamples: Example[] = [];

  private switchEvents = 0;
  private switchAgents = 0;
  private switchLargest = 0;
  private readonly switchExamples: Example[] = [];

  private readonly g1Seen = new Set<number>();
  private readonly g1rSeen = new Set<number>();
  private readonly kinds = new Uint8Array(9);
  private readonly doingSeen = new Set<string>();
  private readonly patIds = new Set<number>();
  private readonly routesSeen = new Set<number>();
  private readonly agentsSeen = new Set<number>();

  private popAppearDoor = 0;
  private popAppearMid = 0;
  private popVanishDoor = 0;
  private popVanishMid = 0;
  private popJump = 0;
  private popJumpMax = 0;
  private readonly popExamples: Example[] = [];
  private popWorstSample = 0;

  private readonly sim: Sim;
  readonly view: FixtureView;
  private readonly opt: MeterOptions;

  constructor(sim: Sim, view: FixtureView, opt: MeterOptions) {
    this.sim = sim;
    this.view = view;
    this.opt = opt;
    const n = sim.agents;
    this.n = n;
    this.win = Math.round(opt.windowSec / opt.sampleSec);
    this.vis = new Uint8Array(n);
    this.prevVis = new Uint8Array(n);
    this.sx = new Float32Array(n);
    this.sy = new Float32Array(n);
    this.prevSx = new Float32Array(n);
    this.prevSy = new Float32Array(n);
    this.prevX = new Float32Array(n);
    this.prevY = new Float32Array(n);
    this.prevAct = new Uint8Array(n).fill(255);
    this.door = new Uint8Array(n);
    this.prevDoor = new Uint8Array(n);
    this.key = new Float64Array(n);
    this.lastKey = new Float64Array(n).fill(-1);
    this.keyRing = new Float64Array(n * RING).fill(-1);
    this.keyRingAt = new Int32Array(n * RING).fill(-1_000_000);
    this.keyRingPos = new Uint8Array(n);
    this.selfAt = new Int32Array(n).fill(-1_000_000);
    this.cell = new Int32Array(n).fill(-1);
    this.cellRing = new Int32Array(n * RING).fill(-1);
    this.cellRingAt = new Int32Array(n * RING).fill(-1_000_000);
    this.cellRingPos = new Uint8Array(n);
    this.retraceAt = new Int32Array(n).fill(-1_000_000);
    this.stillSince = new Int32Array(n);
  }

  /** Call after sim.observe(). */
  sample() {
    const sim = this.sim;
    const s = this.s;
    const { written, onScreen } = sim.visible(this.view, this.vis, this.sx, this.sy);
    this.visibleSeries.push(onScreen);
    this.writtenSeries.push(written);
    const warm = this.opt.windowed && s >= this.win;
    const minute = Math.floor((s * this.opt.sampleSec) / 60);
    if (minute !== this.minute) {
      this.closeMinute();
      this.minute = minute;
    }
    const switched = new Map<number, number[]>();
    const groups = new Map<number, number[]>();
    const scanSync = s % this.opt.syncEvery === 0;
    let popsNow = 0;
    const margin = this.opt.marginPx;
    const inner = (x: number, y: number) => x > margin && y > margin && x < this.view.width - margin && y < this.view.height - margin;

    for (let g = 0; g < this.n; g++) {
      const act = sim.act[g]!;
      const was = this.prevAct[g]!;
      const visible = this.vis[g] === 1;
      const t = sim.tile(g);
      const i = sim.indexOf[g]!;
      const len = t.len[t.route[i]!] || 20;
      this.door[g] = t.mode[i] === 2 || t.s[i]! < 12 || t.s[i]! > len - 12 ? 1 : 0;
      if (visible) {
        const dir = t.dir[i]!;
        const route = sim.routeOf[g]!;
        const k1 = patternKey(act, route, dir);
        this.key[g] = k1;
        this.dupG0.seen(act, g, s);
        this.dupG1.seen(k1, g, s);
        this.dupG1r.seen(k1 * 16 + t.role[i]!, g, s);
        this.g1Seen.add(k1);
        this.g1rSeen.add(k1 * 16 + t.role[i]!);
        this.kinds[act] = 1;
        const doing = sim.doing[g];
        if (doing) this.doingSeen.add(doing);
        this.patIds.add(t.pat[i]!);
        this.routesSeen.add(route);
        this.agentsSeen.add(g);
        this.byActivity[act]!++;
        this.agentSamples++;

        if (this.lastKey[g] !== k1) {
          const last = this.lastKey[g]!;
          if (last >= 0) {
            for (let r = 0; r < RING; r++) {
              if (this.keyRing[g * RING + r] === k1 && s - this.keyRingAt[g * RING + r]! <= this.win) this.selfAt[g] = s;
            }
            const at = this.keyRingPos[g]!;
            this.keyRing[g * RING + at] = last;
            this.keyRingAt[g * RING + at] = s;
            this.keyRingPos[g] = (at + 1) % RING;
          }
          this.lastKey[g] = k1;
        }

        if (t.mode[i] === 1) {
          const c = Math.floor(t.s[i]! / CELL_M);
          const before = this.cell[g]!;
          if (c !== before) {
            if (before >= 0) {
              for (let r = 0; r < RING; r++) {
                if (this.cellRing[g * RING + r] === c && s - this.cellRingAt[g * RING + r]! <= this.win) this.retraceAt[g] = s;
              }
              const at = this.cellRingPos[g]!;
              this.cellRing[g * RING + at] = before;
              this.cellRingAt[g * RING + at] = s;
              this.cellRingPos[g] = (at + 1) % RING;
            }
            this.cell[g] = c;
          }
        } else {
          this.cell[g] = -1;
        }

        const seenBefore = this.prevVis[g] === 1;
        const dx = sim.x[g]! - this.prevX[g]!;
        const dy = sim.y[g]! - this.prevY[g]!;
        const moved = seenBefore ? Math.hypot(dx, dy) : Infinity;
        if (!seenBefore || moved > 0.05) this.stillSince[g] = s;

        if (seenBefore && s > 0) {
          if (moved > 0.2 * this.opt.sampleSec && moved < this.opt.jumpM) {
            this.moving++;
            const h = sim.heading[g]!;
            if (dx * Math.cos(h) + dy * Math.sin(h) < 0) this.backwards++;
          }
          if (t.mode[i] === 1 && act !== ACTIVITY.drive && act !== ACTIVITY.deliver && moved < this.opt.jumpM) {
            const ratio = moved / this.opt.sampleSec / Math.max(0.6, t.speed[i]!);
            this.walkerSamples++;
            if (ratio < 0.1) this.stalled++;
            else if (ratio > 1.5) this.doubled++;
          }
          if (moved >= this.opt.jumpM) {
            this.popJump++;
            popsNow++;
            if (moved > this.popJumpMax) this.popJumpMax = moved;
            if (this.popExamples.length < 8) this.popExamples.push({ kind: "jump", sample: s, who: sim.name(g), metres: round(moved, 1), from: ACTIVITY_NAME[was as ActivityCode] ?? "unknown", to: ACTIVITY_NAME[act as ActivityCode] });
          }
        }

        if (was !== 255 && was !== act) {
          const list = switched.get(k1);
          if (list) list.push(g);
          else switched.set(k1, [g]);
        }
        if (scanSync) {
          const list = groups.get(k1);
          if (list) list.push(g);
          else groups.set(k1, [g]);
        }
        if (warm) {
          this.windowVisible++;
          if (this.selfAt[g]! >= s - this.win) this.hitSelf++;
          if (this.retraceAt[g]! >= s - this.win) this.hitRetrace++;
          if (s - this.stillSince[g]! >= this.win) {
            this.hitFrozen++;
            this.frozenBy[act]!++;
          }
        }
        this.minuteKeys.set(k1, (this.minuteKeys.get(k1) ?? 0) + 1);
        this.minuteAct[act]!++;
        let bins = this.minuteRoute.get(route);
        if (!bins) {
          bins = new Float64Array(19);
          this.minuteRoute.set(route, bins);
        }
        bins[act * 2 + (dir > 0 ? 1 : 0)]!++;
        bins[18]!++;
        this.minuteVisible++;
      } else {
        this.stillSince[g] = s;
        this.cell[g] = -1;
      }

      if (s > 0) {
        if (visible && this.prevVis[g] === 0 && inner(this.sx[g]!, this.sy[g]!)) {
          if (this.door[g] === 1) this.popAppearDoor++;
          else this.popAppearMid++;
          popsNow++;
          if (this.door[g] === 0 && this.popExamples.length < 8) this.popExamples.push({ kind: "appears mid-street", sample: s, who: sim.name(g), metresAlongRoute: round(t.s[i]!, 0), routeMetres: round(len, 0), to: ACTIVITY_NAME[act as ActivityCode] });
        } else if (!visible && this.prevVis[g] === 1 && inner(this.prevSx[g]!, this.prevSy[g]!)) {
          if (this.prevDoor[g] === 1) this.popVanishDoor++;
          else this.popVanishMid++;
          popsNow++;
          if (this.prevDoor[g] === 0 && this.popExamples.length < 8) this.popExamples.push({ kind: "vanishes mid-street", sample: s, who: sim.name(g), was: ACTIVITY_NAME[was as ActivityCode] ?? "unknown" });
        }
      }
    }

    // Second pass: the duplicate lookups need every agent of this sample registered first.
    if (warm) {
      let hits = 0;
      let visibleNow = 0;
      for (let g = 0; g < this.n; g++) {
        if (this.vis[g] !== 1) continue;
        visibleNow++;
        const t = sim.tile(g);
        const k1 = this.key[g]!;
        if (this.dupG1.other(k1, g, s, this.win)) {
          this.hitG1++;
          hits++;
        }
        if (this.dupG1r.other(k1 * 16 + t.role[sim.indexOf[g]!]!, g, s, this.win)) this.hitG1r++;
        if (this.dupG0.other(sim.act[g]!, g, s, this.win)) this.hitG0++;
      }
      this.windowSamples++;
      if (visibleNow > 0) this.series.push(hits / visibleNow);
    }

    for (const [k1, list] of switched) {
      if (list.length < 4) continue;
      this.switchEvents++;
      this.switchAgents += list.length;
      if (list.length > this.switchLargest) this.switchLargest = list.length;
      if (this.switchExamples.length < 6) {
        const act = Math.floor(k1 / 2) % 16;
        this.switchExamples.push({ sample: s, wallSec: round(sim.wall, 2), localHour: round(sim.activity.hour, 2), size: list.length, allSwitchedTo: ACTIVITY_NAME[act as ActivityCode], members: list.slice(0, 5).map((g) => sim.name(g)) });
      }
    }
    if (scanSync) this.scanGroups(groups, onScreen);
    if (popsNow > this.popWorstSample) this.popWorstSample = popsNow;

    for (let g = 0; g < this.n; g++) {
      this.prevVis[g] = this.vis[g]!;
      this.prevAct[g] = sim.act[g]!;
      this.prevDoor[g] = this.door[g]!;
      this.prevX[g] = sim.x[g]!;
      this.prevY[g] = sim.y[g]!;
      this.prevSx[g] = this.sx[g]!;
      this.prevSy[g] = this.sy[g]!;
    }
    this.minuteSamples++;
    this.s++;
  }

  private scanGroups(groups: Map<number, number[]>, onScreen: number) {
    const sim = this.sim;
    this.syncScans++;
    this.syncVisible += onScreen;
    const cells = new Map<number, number>();
    for (let g = 0; g < this.n; g++) {
      if (this.vis[g] !== 1) continue;
      const c = Math.round(sim.x[g]! / 0.3) * 100003 + Math.round(sim.y[g]! / 0.3);
      cells.set(c, (cells.get(c) ?? 0) + 1);
    }
    for (let g = 0; g < this.n; g++) {
      if (this.vis[g] !== 1) continue;
      const c = Math.round(sim.x[g]! / 0.3) * 100003 + Math.round(sim.y[g]! / 0.3);
      if ((cells.get(c) ?? 0) > 1) this.stackedAgents++;
    }
    for (const [k1, list] of groups) {
      if (list.length < 4) continue;
      const parent = list.map((_, k) => k);
      const find = (k: number): number => {
        let r = k;
        while (parent[r] !== r) r = parent[r]!;
        parent[k] = r;
        return r;
      };
      for (let a = 0; a < list.length; a++) {
        for (let b = a + 1; b < list.length; b++) {
          const d = Math.hypot(sim.x[list[a]!]! - sim.x[list[b]!]!, sim.y[list[a]!]! - sim.y[list[b]!]!);
          if (d <= LINK_M) parent[find(a)] = find(b);
        }
      }
      const clusters = new Map<number, number[]>();
      list.forEach((g, k) => {
        const root = find(k);
        const c = clusters.get(root);
        if (c) c.push(g);
        else clusters.set(root, [g]);
      });
      const act = (Math.floor(k1 / 2) % 16) as ActivityCode;
      for (const members of clusters.values()) {
        if (members.length < 4) continue;
        this.syncGroups++;
        this.syncAgents += members.length;
        this.syncBy[act]!++;
        if (members.length > this.syncLargest) this.syncLargest = members.length;
        const atDoor = act === ACTIVITY.atDestination;
        if (!atDoor) {
          this.syncGroupsNoDoor++;
          this.syncAgentsNoDoor += members.length;
        }
        let lock = true;
        const g0 = members[0]!;
        const vx = sim.x[g0]! - this.prevX[g0]!;
        const vy = sim.y[g0]! - this.prevY[g0]!;
        for (const g of members) {
          if (this.prevVis[g] !== 1) lock = false;
          else if (Math.hypot(sim.x[g]! - this.prevX[g]! - vx, sim.y[g]! - this.prevY[g]! - vy) > 0.1 * this.opt.sampleSec) lock = false;
        }
        if (lock) this.syncLockstep++;
        const wanted = atDoor ? this.syncExamples.filter((e) => e.cause !== "none").length < 2 : this.syncExamples.filter((e) => e.cause === "none").length < 6;
        if (wanted) {
          this.syncExamples.push({
            sample: this.s,
            wallSec: round(sim.wall, 1),
            localHour: round(sim.activity.hour, 2),
            size: members.length,
            doing: ACTIVITY_NAME[act],
            cause: atDoor ? "same destination door (a place, not an event)" : "none",
            movingInLockstep: lock,
            members: members.slice(0, 5).map((g) => sim.name(g)),
          });
        }
      }
    }
  }

  private closeMinute() {
    if (this.minute < 0 || this.minuteSamples === 0) return;
    const visible = this.minuteVisible / this.minuteSamples;
    const patternBits = entropyBits(this.minuteKeys.values());
    const streetBits: number[] = [];
    let allSame = 0;
    for (const bins of this.minuteRoute.values()) {
      if (bins[18]! / this.minuteSamples < 4) continue;
      const h = entropyBits(bins.subarray(0, 18));
      streetBits.push(h);
      if (h < 1e-9) allSame++;
    }
    this.minutes.push({
      minute: this.minute,
      visible: round(visible, 1),
      patternBits: round(patternBits, 3),
      patternNorm: visible > 1 ? round(patternBits / Math.log2(visible), 3) : 0,
      effectivePatterns: round(2 ** patternBits, 1),
      activityBits: round(entropyBits(this.minuteAct), 3),
      streets: streetBits.length,
      streetBitsMean: round(mean(streetBits), 3),
      streetBitsMedian: round(quantile(streetBits, 0.5), 3),
      streetsAllSame: allSame,
    });
    this.minuteKeys = new Map();
    this.minuteAct = new Float64Array(9);
    this.minuteRoute = new Map();
    this.minuteVisible = 0;
    this.minuteSamples = 0;
  }

  coverage() {
    return { g1: this.g1Seen, g1r: this.g1rSeen, routes: this.routesSeen, agents: this.agentsSeen };
  }

  report() {
    this.closeMinute();
    const share = (hit: number) => (this.windowVisible > 0 ? pct(hit / this.windowVisible) : null);
    const composition: Record<string, number> = {};
    for (let a = 1; a < 9; a++) if (this.byActivity[a]! > 0) composition[ACTIVITY_NAME[a as ActivityCode]] = pct(this.byActivity[a]! / Math.max(1, this.agentSamples));
    const frozenBy: Record<string, number> = {};
    for (let a = 1; a < 9; a++) if (this.frozenBy[a]! > 0) frozenBy[ACTIVITY_NAME[a as ActivityCode]] = pct(this.frozenBy[a]! / Math.max(1, this.windowVisible));
    const syncBy: Record<string, number> = {};
    for (let a = 1; a < 9; a++) if (this.syncBy[a]! > 0) syncBy[ACTIVITY_NAME[a as ActivityCode]] = this.syncBy[a]!;
    const m = this.minutes;
    return {
      view: this.view.name,
      groundMetres: this.view.groundM,
      samples: this.s,
      sampleSec: this.opt.sampleSec,
      visibleAgents: { mean: round(mean(this.visibleSeries), 1), min: Math.min(...this.visibleSeries), max: Math.max(...this.visibleSeries), distinctOverRun: this.agentsSeen.size },
      writtenToGpu: { mean: round(mean(this.writtenSeries), 0), max: Math.max(...this.writtenSeries) },
      composition,
      repetition: this.opt.windowed
        ? {
            windowSec: this.opt.windowSec,
            samplesCounted: this.windowSamples,
            sharePct: {
              headline_samePatternAsAnotherVisibleAgent: share(this.hitG1),
              stricter_sameRoleToo: share(this.hitG1r),
              coarser_sameActivityOnly: share(this.hitG0),
              self_returnsToAPatternItLeft: share(this.hitSelf),
              self_walksBackOverItsOwnGround: share(this.hitRetrace),
              frozen_didNotMoveAtAll: share(this.hitFrozen),
            },
            headlinePerSample: { min: pct(Math.min(...this.series)), median: pct(quantile(this.series, 0.5)), max: pct(Math.max(...this.series)) },
            frozenByActivityPct: frozenBy,
          }
        : null,
      motion: {
        movingSamples: this.moving,
        movingBackwardsPct: this.moving > 0 ? pct(this.backwards / this.moving) : null,
        walkerSamples: this.walkerSamples,
        walkersStalledPct: this.walkerSamples > 0 ? pct(this.stalled / this.walkerSamples) : null,
        walkersAtDoublePacePct: this.walkerSamples > 0 ? pct(this.doubled / this.walkerSamples) : null,
      },
      diversity: {
        minutes: m.length,
        patternBits: { mean: round(mean(m.map((r) => r.patternBits)), 2), min: round(Math.min(...m.map((r) => r.patternBits)), 2) },
        patternNorm: { mean: round(mean(m.map((r) => r.patternNorm)), 3), min: round(Math.min(...m.map((r) => r.patternNorm)), 3) },
        effectivePatterns: round(mean(m.map((r) => r.effectivePatterns)), 1),
        agentsPerEffectivePattern: round(mean(m.map((r) => r.visible / Math.max(1, r.effectivePatterns))), 2),
        activityBits: { mean: round(mean(m.map((r) => r.activityBits)), 2), min: round(Math.min(...m.map((r) => r.activityBits)), 2), ceiling: 3 },
        perStreetBits: { mean: round(mean(m.map((r) => r.streetBitsMean)), 3), median: round(mean(m.map((r) => r.streetBitsMedian)), 3), ceiling: round(Math.log2(16), 2) },
        streetsMeasuredPerMinute: round(mean(m.map((r) => r.streets)), 1),
        streetsWhereEveryoneDoesTheSamePct: pct(mean(m.map((r) => (r.streets > 0 ? r.streetsAllSame / r.streets : 0)))),
        perMinute: m,
      },
      synchronisation: {
        scans: this.syncScans,
        groupsOver3PerScan: round(this.syncGroups / Math.max(1, this.syncScans), 2),
        groupsOver3WithNoCausePerScan: round(this.syncGroupsNoDoor / Math.max(1, this.syncScans), 2),
        agentsInGroupsPct: pct(this.syncAgents / Math.max(1, this.syncVisible)),
        agentsInNoCauseGroupsPct: pct(this.syncAgentsNoDoor / Math.max(1, this.syncVisible)),
        groupsMovingInLockstepPct: this.syncGroups > 0 ? pct(this.syncLockstep / this.syncGroups) : null,
        largestGroup: this.syncLargest,
        groupsByActivity: syncBy,
        agentsStackedOnAnotherPct: pct(this.stackedAgents / Math.max(1, this.syncVisible)),
        sameSecondSwitches: { events: this.switchEvents, agents: this.switchAgents, largest: this.switchLargest, examples: this.switchExamples },
        examples: this.syncExamples,
      },
      coverage: {
        patternsSeen: this.g1Seen.size,
        patternsSeenWithRole: this.g1rSeen.size,
        activityKindsSeen: Array.from(this.kinds).slice(1).reduce((a, b) => a + b, 0),
        activityKindsThatExist: 8,
        sentencesSeen: this.doingSeen.size,
        routesSeen: this.routesSeen.size,
        dayPatternIdsCarried: this.patIds.size,
      },
      popping: {
        fixedCamera: true,
        appearsAtADoor: this.popAppearDoor,
        appearsMidStreet: this.popAppearMid,
        vanishesAtADoor: this.popVanishDoor,
        vanishesMidStreet: this.popVanishMid,
        jumps: this.popJump,
        largestJumpMetres: round(this.popJumpMax, 0),
        worstSingleSample: this.popWorstSample,
        jumpThresholdMetres: this.opt.jumpM,
        examples: this.popExamples,
      },
    };
  }
}

export type ViewReport = ReturnType<ViewMeter["report"]>;
