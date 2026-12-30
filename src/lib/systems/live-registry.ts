/**
 * Real system-network registry.
 * The engine is not partitioned into parallel shards yet, so each stage lists
 * the modules that actually run. Layers with fewer than 8 units stay sparse.
 * Layer order follows the real step: progression runs before contact travel.
 */

import type { EdgeSpec, Graph, NodeSpec } from "./types";

export const LIVE_LAYER_TITLES = [
  "Input",
  "Hidden 1 - Agents",
  "Hidden 2 - Progression",
  "Hidden 3 - Contacts",
  "Hidden 4 - Pack",
  "Hidden 5 - Aggregation",
  "Output",
] as const;

export const LIVE_NODES: NodeSpec[] = [
  { id: "grid-load", label: "Population grid", layer: 0, budgetMs: 8 },
  { id: "routes-load", label: "Route feeds", layer: 0, budgetMs: 8 },
  { id: "policy-read", label: "Player decisions", layer: 0, budgetMs: 0.4 },
  { id: "population-step", label: "Population worker", layer: 1, budgetMs: 8 },
  { id: "illness-progress", label: "Infection progression", layer: 2, budgetMs: 4 },
  { id: "hospital-worker", label: "Hospital capacity", layer: 2, budgetMs: 4 },
  { id: "contact-travel", label: "Contact events", layer: 3, budgetMs: 6 },
  { id: "state-pack", label: "State pack", layer: 4, budgetMs: 2 },
  { id: "state-apply", label: "Dot aggregation", layer: 5, budgetMs: 2 },
  { id: "tile-worker", label: "City tiles", layer: 5, budgetMs: 8 },
  { id: "out-frame", label: "Frame", layer: 6, budgetMs: 16 },
  { id: "kpi-count", label: "KPIs", layer: 6, budgetMs: 1 },
  { id: "scoring", label: "Scoring", layer: 6, budgetMs: 0.5 },
  { id: "audio", label: "Audio", layer: 6, budgetMs: 0.4 },
];

export const LIVE_EDGES: EdgeSpec[] = [
  { id: "e-policy-population", from: "policy-read", to: "population-step" },
  { id: "e-population-illness", from: "population-step", to: "illness-progress" },
  { id: "e-illness-contact", from: "illness-progress", to: "contact-travel" },
  { id: "e-contact-pack", from: "contact-travel", to: "state-pack" },
  { id: "e-pack-apply", from: "state-pack", to: "state-apply" },
  { id: "e-apply-kpi", from: "state-apply", to: "kpi-count" },
];

export const LIVE_GRAPH: Graph = { nodes: LIVE_NODES, edges: LIVE_EDGES, titles: LIVE_LAYER_TITLES };

export function liveLabel(id: string): string {
  return LIVE_NODES.find((node) => node.id === id)?.label ?? id;
}

export function liveBottleneck(snapshot: { nodes: { id: string; signal: boolean; tickMs: number }[] }): {
  id: string;
  label: string;
  tickMs: number;
} {
  const running = snapshot.nodes.filter((node) => node.signal && node.id !== "grid-load" && node.id !== "routes-load");
  let best = running[0] ?? snapshot.nodes.find((node) => node.signal) ?? snapshot.nodes[0]!;
  for (const node of running) {
    if (node.tickMs > best.tickMs) best = node;
  }
  return { id: best.id, label: liveLabel(best.id), tickMs: best.tickMs };
}

export function percentile(values: number[], share: number): number {
  if (!values.length) return 0;
  const sorted = values.slice().sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(share * sorted.length) - 1));
  return sorted[index]!;
}
