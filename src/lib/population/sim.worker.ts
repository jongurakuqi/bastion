/**
 * Infection and movement for the population dots. Runs off the render thread.
 * A cell stays clear until light illness arrives on a road, a rail corridor
 * or an air route, or until the scenario's own importation lands there.
 */

import { stepPopulation, type PopState } from "./motion";

type Arrival = { index: number; people: number };

type InMsg =
  | { type: "init"; pop: Float32Array; edges: Int32Array; work: Uint8Array }
  | {
      type: "tick";
      hour: number;
      weekend: boolean;
      schoolClosed: boolean;
      severity: number;
      mobility: number;
      introduce: Arrival[];
    };

let state: PopState | null = null;

self.onmessage = (e: MessageEvent<InMsg>) => {
  const msg = e.data;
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
  for (const ev of msg.introduce) {
    const i = ev.index;
    if (i < 0 || i >= state.pop.length) continue;
    const room = state.pop[i]! - state.light[i]! - state.serious[i]! - state.recovered[i]! - state.dead[i]!;
    state.light[i] = state.light[i]! + Math.max(0, Math.min(room, ev.people));
  }
  stepPopulation(state, edges, {
    hour: msg.hour,
    weekend: msg.weekend,
    schoolClosed: msg.schoolClosed,
    severity: msg.severity,
    mobility: msg.mobility,
  });
  const n = state.pop.length;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const dead = state.dead[i]!;
    const serious = state.serious[i]!;
    const light = state.light[i]!;
    const recovered = state.recovered[i]!;
    out[i] = dead > 50 && dead >= serious && dead >= light ? 4 : serious > 20 ? 2 : light > 10 ? 1 : recovered > 20 ? 3 : 0;
  }
  (self as unknown as Worker).postMessage({ type: "state", state: out }, [out.buffer]);
};

let edges: Int32Array<ArrayBufferLike> = new Int32Array(0);
