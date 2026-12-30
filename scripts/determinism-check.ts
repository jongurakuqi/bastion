/**
 * Bit-identical population step for the same inputs.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/determinism-check.ts
 */

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { stepPopulation, type PopState } from "../src/lib/population/motion";

const grid = JSON.parse(readFileSync(new URL("../public/data/population/grid.json", import.meta.url), "utf8")) as {
  cells: [number, number, number][];
};
const routes = JSON.parse(readFileSync(new URL("../public/data/population/routes.json", import.meta.url), "utf8")) as {
  road?: number[];
  rail?: number[];
  air?: number[];
  work?: number[];
};

function makeState(): PopState {
  const n = grid.cells.length;
  const pop = new Float32Array(n);
  const work = new Uint8Array(n);
  for (let i = 0; i < n; i++) pop[i] = grid.cells[i]![2]!;
  for (const index of routes.work ?? []) if (index >= 0 && index < n) work[index] = 1;
  const light = new Float32Array(n);
  light[0] = 40;
  light[17] = 12;
  return { pop, light, serious: new Float32Array(n), recovered: new Float32Array(n), dead: new Float32Array(n), work };
}

function hashState(state: PopState): string {
  const hash = createHash("sha256");
  for (const key of ["pop", "light", "serious", "recovered", "dead", "work"] as const) {
    hash.update(Buffer.from(state[key].buffer, state[key].byteOffset, state[key].byteLength));
  }
  return hash.digest("hex");
}

const edges = Int32Array.from([...(routes.road ?? []), ...(routes.rail ?? []), ...(routes.air ?? [])]);
const opt = { hour: 8, weekend: false, schoolClosed: false, severity: 0.45, mobility: 1 };

function run(): string {
  const state = makeState();
  for (let i = 0; i < 48; i++) stepPopulation(state, edges, opt);
  return hashState(state);
}

const first = run();
const second = run();
if (first !== second) {
  console.error(`determinism failed\n${first}\n${second}`);
  process.exit(1);
}
console.log("determinism-check ok");
console.log(`ticks 48, cells ${grid.cells.length}, sha256 ${first}`);
