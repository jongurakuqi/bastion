/**
 * Real population step for the system network.
 * Uses the same stepPopulation function as the map worker.
 * Timing is optional instrumentation around that step.
 */

import { stepPopulation, type PopState, type StepTiming } from "../population/motion";

type InitMsg = { type: "init"; pop: Float32Array; edges: Int32Array; work: Uint8Array };
type TickMsg = {
  type: "tick";
  hour: number;
  weekend: boolean;
  schoolClosed: boolean;
  severity: number;
  mobility: number;
  introduce: { index: number; people: number }[];
};

let state: PopState | null = null;
let edges: Int32Array<ArrayBufferLike> = new Int32Array(0);

self.onmessage = (event: MessageEvent<InitMsg | TickMsg>) => {
  const msg = event.data;
  if (msg.type === "init") {
    const n = msg.pop.length;
    state = {
      pop: msg.pop,
      light: new Float32Array(n),
      serious: new Float32Array(n),
      recovered: new Float32Array(n),
      dead: new Float32Array(n),
      work: msg.work.length === n ? msg.work : new Uint8Array(n),
    };
    edges = msg.edges;
    return;
  }
  if (!state) return;
  const tickStart = performance.now();
  for (const ev of msg.introduce) {
    const i = ev.index;
    if (i < 0 || i >= state.pop.length) continue;
    const room = state.pop[i]! - state.light[i]! - state.serious[i]! - state.recovered[i]! - state.dead[i]!;
    state.light[i] = state.light[i]! + Math.max(0, Math.min(room, ev.people));
  }
  const timing: StepTiming = { progressMs: 0, travelMs: 0, handoffMs: 0, progressBytes: 0, travelBytes: 0 };
  const started = performance.now();
  const startHandoffMs = Math.max(0, started - tickStart);
  stepPopulation(
    state,
    edges,
    {
      hour: msg.hour,
      weekend: msg.weekend,
      schoolClosed: msg.schoolClosed,
      severity: msg.severity,
      mobility: msg.mobility,
    },
    timing,
  );
  const stepMs = performance.now() - started;
  const packStart = performance.now();
  const packHandoffMs = Math.max(0, packStart - (started + stepMs));
  const n = state.pop.length;
  const out = new Uint8Array(n);
  let ill = 0;
  for (let i = 0; i < n; i++) {
    const dead = state.dead[i]!;
    const serious = state.serious[i]!;
    const light = state.light[i]!;
    const recovered = state.recovered[i]!;
    ill += light + serious + dead;
    out[i] = dead > 50 && dead >= serious && dead >= light ? 4 : serious > 20 ? 2 : light > 10 ? 1 : recovered > 20 ? 3 : 0;
  }
  const packMs = performance.now() - packStart;
  const packBytes =
    state.pop.byteLength +
    state.light.byteLength +
    state.serious.byteLength +
    state.recovered.byteLength +
    state.dead.byteLength +
    out.byteLength;
  (self as unknown as Worker).postMessage(
    {
      type: "state",
      state: out,
      stepMs,
      progressMs: timing.progressMs,
      travelMs: timing.travelMs,
      packMs,
      startHandoffMs,
      handoffMs: timing.handoffMs ?? 0,
      packHandoffMs,
      progressBytes: timing.progressBytes ?? 0,
      travelBytes: timing.travelBytes ?? 0,
      packBytes,
      ill,
      bytes: out.byteLength,
    },
    [out.buffer],
  );
};
