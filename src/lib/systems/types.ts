/** Metrics for the system network. A visual metaphor for the simulation pipeline, not a neural network. */

export type LayerId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type NodeSpec = {
  id: string;
  label: string;
  layer: LayerId;
  budgetMs: number;
};

export type EdgeSpec = {
  id: string;
  from: string;
  to: string;
  /** Skip links jump a layer and are drawn as faint arcs. */
  skip?: boolean;
};

export type NodeSample = {
  id: string;
  tickMs: number;
  p50: number;
  p95: number;
  budgetMs: number;
  itemsPerSec: number;
  queueDepth: number;
  memoryMB: number;
  errorCount: number;
  /** False means the node is registered and has no instrumentation. Never invent a reading. */
  signal: boolean;
};

export type EdgeSample = {
  id: string;
  msgsPerSec: number;
  bytesPerSec: number;
  latencyMs: number;
  dropped: number;
  backpressure: boolean;
};

export type Snapshot = {
  second: number;
  nodes: NodeSample[];
  edges: EdgeSample[];
};

export type Graph = {
  nodes: NodeSpec[];
  edges: EdgeSpec[];
  titles?: readonly string[];
};

export type Health = "healthy" | "near" | "over" | "none";

export const LENSES = ["Performance", "Load", "Latency", "Memory", "Causality"] as const;
export type Lens = (typeof LENSES)[number];

export const LAYER_TITLES = [
  "Input",
  "Hidden 1 - Agents",
  "Hidden 2 - Contacts",
  "Hidden 3 - Models",
  "Hidden 4 - Aggregation",
  "Output",
] as const;
