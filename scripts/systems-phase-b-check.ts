/**
 * Phase B look and honesty checks for the system network.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/systems-phase-b-check.ts
 */

import { readFileSync } from "node:fs";

import { demoAt, DEMO_GRAPH, DEMO_NODES } from "../src/lib/systems/demo-matrix";
import { displayHealth, healthOf } from "../src/lib/systems/health";
import { layoutNetwork } from "../src/lib/systems/layout";
import { LIVE_EDGES, LIVE_GRAPH, LIVE_LAYER_TITLES, LIVE_NODES } from "../src/lib/systems/live-registry";
import { MESH_OPACITY_MAX, MESH_OPACITY_MIN, meshOpacity, nodeTooltip } from "../src/lib/systems/look";
import { stepPopulation, type PopState } from "../src/lib/population/motion";
import { validateGraph } from "../src/lib/systems/registry";

const failures: string[] = [];

if (meshOpacity(0) < MESH_OPACITY_MIN - 1e-9) failures.push("weakest mesh opacity is below the floor");
if (meshOpacity(1) > MESH_OPACITY_MAX + 1e-9) failures.push("strongest mesh opacity exceeds the cap");
if (!(meshOpacity(1) > meshOpacity(0.2))) failures.push("strong links do not win");

const demoSnap = demoAt(46);
const demoHealth = displayHealth(demoSnap.nodes);
const amberShown = [...demoHealth.shown.values()].filter((health) => health === "near").length;
const amberCap = Math.max(1, Math.round(DEMO_NODES.length * 0.05));
if (amberShown > amberCap) failures.push(`demo amber ${amberShown} exceeds cap ${amberCap}`);
const rawNear = demoSnap.nodes.filter((node) => healthOf(node) === "near").length;
if (rawNear > amberCap && demoHealth.hiddenNear !== rawNear - amberShown) {
  failures.push("hidden near-budget count is wrong");
}
const rawOver = demoSnap.nodes.filter((node) => healthOf(node) === "over");
if (rawOver.length > 1 && demoHealth.hiddenOver !== rawOver.length - 1) {
  failures.push("hidden over-budget count is wrong");
}
const gold = [...demoHealth.shown.entries()].filter(([, health]) => health === "over");
if (rawOver.length && gold.length !== 1) failures.push("over-budget display is not limited to the worst node");

const tip = nodeTooltip("Contact events, partition 7", 3.2, true, {
  label: "Transmission, partition 3",
  msgsPerSec: 1240,
  latencyMs: 0.8,
});
if (tip !== "Contact events, partition 7: 3.2 ms p95. To Transmission, partition 3: 1,240 msg/s, 0.8 ms.") {
  failures.push(`tooltip format drifted: ${tip}`);
}
const short = nodeTooltip("Contact events", 1.8, true, { label: "State pack", msgsPerSec: 4, latencyMs: 0.04 });
if (short !== "Contact events: 1.8 ms p95. To State pack: 4 msg/s, 0.04 ms.") {
  failures.push(`short latency tooltip drifted: ${short}`);
}

const liveIssues = validateGraph(LIVE_GRAPH, false);
if (liveIssues.length) failures.push(...liveIssues);
if (LIVE_GRAPH.titles !== LIVE_LAYER_TITLES) failures.push("live graph is missing its layer titles");
if (LIVE_NODES.some((node) => node.id.startsWith("contact-") && node.id !== "contact-travel")) {
  failures.push("live registry padded contact partitions");
}

const liveLayout = layoutNetwork(LIVE_NODES, 1280, 720, LIVE_LAYER_TITLES);
if (liveLayout.nodes.length !== LIVE_NODES.length) failures.push("live layout dropped a node");
if (liveLayout.nodes.some((node) => node.diameter !== liveLayout.diameter)) failures.push("live diameters differ");
if (liveLayout.columns.length !== LIVE_LAYER_TITLES.length) failures.push("live column count drifted");

const liveIds = new Set(LIVE_NODES.map((node) => node.id));
for (const edge of LIVE_EDGES) {
  if (!liveIds.has(edge.from) || !liveIds.has(edge.to)) failures.push(`live edge ${edge.id} leaves the registry`);
}

const demoSource = readFileSync(new URL("../src/components/systems/SystemsLive.tsx", import.meta.url), "utf8");
if (demoSource.includes("demo-matrix")) failures.push("live section imports demo data");
const liveRegistry = readFileSync(new URL("../src/lib/systems/live-registry.ts", import.meta.url), "utf8");
if (liveRegistry.includes("demo-matrix")) failures.push("live registry imports demo data");

const grid = JSON.parse(readFileSync(new URL("../public/data/population/grid.json", import.meta.url), "utf8")) as {
  cells: [number, number, number][];
};
const routes = JSON.parse(readFileSync(new URL("../public/data/population/routes.json", import.meta.url), "utf8")) as {
  road?: number[];
  rail?: number[];
  air?: number[];
  work?: number[];
};
const packed = [...(routes.road ?? []), ...(routes.rail ?? []), ...(routes.air ?? [])];
const edges = Int32Array.from(packed);

function makeState(): PopState {
  const n = grid.cells.length;
  const pop = new Float32Array(n);
  const work = new Uint8Array(n);
  for (let i = 0; i < n; i++) pop[i] = grid.cells[i]![2]!;
  for (const index of routes.work ?? []) if (index >= 0 && index < n) work[index] = 1;
  const light = new Float32Array(n);
  light[0] = 40;
  return { pop, light, serious: new Float32Array(n), recovered: new Float32Array(n), dead: new Float32Array(n), work };
}

const opt = { hour: 8, weekend: false, schoolClosed: false, severity: 0.45, mobility: 1 };
const warm = makeState();
for (let i = 0; i < 8; i++) stepPopulation(warm, edges, opt);

const ticks = 80;
const untimedState = makeState();
const timedState = makeState();
for (let i = 0; i < 12; i++) {
  stepPopulation(untimedState, edges, opt);
  stepPopulation(timedState, edges, opt, { progressMs: 0, travelMs: 0 });
}
const untimedSamples: number[] = [];
const timedSamples: number[] = [];
let progressSum = 0;
let travelSum = 0;
let handoffSum = 0;
let stepSum = 0;
for (let i = 0; i < ticks; i++) {
  const untimedStart = performance.now();
  stepPopulation(untimedState, edges, opt);
  untimedSamples.push(performance.now() - untimedStart);
  const timing = { progressMs: 0, travelMs: 0, handoffMs: 0, progressBytes: 0, travelBytes: 0 };
  const started = performance.now();
  stepPopulation(timedState, edges, opt, timing);
  const stepMs = performance.now() - started;
  timedSamples.push(stepMs);
  stepSum += stepMs;
  progressSum += timing.progressMs;
  travelSum += timing.travelMs;
  handoffSum += timing.handoffMs ?? 0;
  if (!(timing.progressBytes && timing.progressBytes > 0)) failures.push("progression bytes were not measured");
  if (!(timing.travelBytes && timing.travelBytes > 0)) failures.push("contact bytes were not measured");
}
untimedSamples.sort((a, b) => a - b);
timedSamples.sort((a, b) => a - b);
const untimedMs = untimedSamples[Math.floor(untimedSamples.length / 2)]!;
const timedMs = timedSamples[Math.floor(timedSamples.length / 2)]!;
const overheadMs = timedMs - untimedMs;
const overheadShare = untimedMs > 0 ? overheadMs / untimedMs : 0;
const recon = stepSum > 0 ? Math.abs(stepSum - (progressSum + travelSum + handoffSum)) / stepSum : 0;
if (recon > 0.05) failures.push(`reconciliation gap ${(recon * 100).toFixed(1)} percent`);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("systems-phase-b-check ok");
console.log(`mesh opacity ${meshOpacity(0).toFixed(2)} to ${meshOpacity(1).toFixed(2)}`);
console.log(`demo amber shown ${amberShown} of cap ${amberCap}, hidden near ${demoHealth.hiddenNear}, hidden over ${demoHealth.hiddenOver}`);
console.log(`live nodes ${LIVE_NODES.length}, live edges ${LIVE_EDGES.length}, layers ${LIVE_LAYER_TITLES.length}`);
console.log(`untimed step ${untimedMs.toFixed(3)} ms, timed step ${timedMs.toFixed(3)} ms`);
console.log(`instrumentation overhead ${overheadMs.toFixed(3)} ms, ${(overheadShare * 100).toFixed(1)} percent`);
console.log(`reconciliation gap ${(recon * 100).toFixed(2)} percent`);
console.log(`cells ${grid.cells.length}, route records ${packed.length / 4}`);
