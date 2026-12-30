/**
 * Phase A layout and honesty checks for the system network.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/systems-layout-check.ts
 */

import { demoAt, DEMO_EDGES, DEMO_GRAPH, DEMO_NODES } from "../src/lib/systems/demo-matrix";
import { layoutNetwork } from "../src/lib/systems/layout";
import { validateGraph } from "../src/lib/systems/registry";

const failures: string[] = [];
const issues = validateGraph(DEMO_GRAPH);
if (issues.length) failures.push(...issues);

if (DEMO_NODES.some((node) => node.id === "unwired" || node.label === "Unwired probe")) {
  failures.push("unwired probe is still registered");
}

const first = layoutNetwork(DEMO_NODES, 1280, 720);
const second = layoutNetwork(DEMO_NODES, 1280, 720);
if (JSON.stringify(first) !== JSON.stringify(second)) failures.push("layout drifted");
if (first.nodes.length !== DEMO_NODES.length) failures.push("layout dropped a node");
if (first.nodes.some((node) => node.diameter !== first.diameter)) failures.push("diameters differ");

const xs = first.columns.map((column) => column.x);
const columnGaps = xs.slice(1).map((x, index) => x - xs[index]!);
const columnGap = columnGaps[0] ?? 0;
if (columnGaps.some((gap) => Math.abs(gap - columnGap) > 0.01)) failures.push("column spacing is uneven");

for (const column of first.columns) {
  const rows = first.nodes.filter((node) => node.layer === column.layer).sort((a, b) => a.y - b.y);
  const gaps = rows.slice(1).map((node, index) => node.y - rows[index]!.y);
  const gap = gaps[0] ?? 0;
  if (gaps.some((item) => Math.abs(item - gap) > 0.01)) failures.push(`row spacing is uneven in layer ${column.layer}`);
  if (rows.length < 8 || rows.length > 16) failures.push(`layer ${column.layer} count ${rows.length}`);
}

for (let i = 0; i < first.nodes.length; i++) {
  const a = first.nodes[i]!;
  if (a.x < first.marginX - 0.01 || a.x > 1280 - first.marginX + 0.01) failures.push(`${a.id} sits outside the side margin`);
  if (a.y < first.marginY - first.diameter || a.y > 720 - first.marginY + first.diameter) failures.push(`${a.id} sits outside the vertical margin`);
  for (let j = i + 1; j < first.nodes.length; j++) {
    const b = first.nodes[j]!;
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (dist + 0.01 < first.diameter) failures.push(`${a.id} overlaps ${b.id}`);
  }
}

const snapshot = demoAt(46);
const measured = new Map(snapshot.edges.map((edge) => [edge.id, edge]));
const registered = new Set(DEMO_NODES.map((node) => node.id));
for (const edge of DEMO_EDGES) {
  if (!registered.has(edge.from) || !registered.has(edge.to)) failures.push(`edge ${edge.id} is not in the registry`);
  const sample = measured.get(edge.id);
  if (!sample || !(sample.msgsPerSec > 0) || !(sample.bytesPerSec > 0)) failures.push(`edge ${edge.id} has no measured exchange`);
}
for (const node of snapshot.nodes) {
  if (!registered.has(node.id)) failures.push(`sample ${node.id} is not in the registry`);
}

const slow = snapshot.nodes.find((node) => node.id === "contact-7");
if (!slow || !(slow.tickMs > slow.budgetMs)) failures.push("slow contact partition stayed inside budget");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("systems-layout-check ok");
console.log(`nodes ${DEMO_NODES.length}, edges ${DEMO_EDGES.length}, diameter ${first.diameter.toFixed(2)}`);
console.log(`contact-7 at t=46: ${slow!.tickMs.toFixed(2)} ms of ${slow!.budgetMs} ms`);
