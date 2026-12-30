/**
 * Seeded demo matrix for /dev/systems only.
 * The real section must not import this file.
 * These partitions are a proposal. The engine is not split this way yet.
 */

import type { EdgeSample, EdgeSpec, Graph, NodeSample, NodeSpec, Snapshot } from "./types";

export const DEMO_SEED = 17;

function regionNodes(prefix: string, label: string, layer: NodeSpec["layer"], budgetMs: number, count: number): NodeSpec[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index + 1}`,
    label: `${label}, partition ${index + 1}`,
    layer,
    budgetMs,
  }));
}

export const DEMO_NODES: NodeSpec[] = [
  ...regionNodes("input", "Grid region", 0, 1.2, 12),
  ...regionNodes("agent", "Agent shard", 1, 2.8, 12),
  ...regionNodes("contact", "Contact events", 2, 6.5, 12),
  ...regionNodes("model", "Transmission", 3, 2.4, 12),
  ...regionNodes("agg", "Tile batch", 4, 2.2, 12),
  { id: "out-1-frame", label: "Frame", layer: 5, budgetMs: 8 },
  { id: "out-2-deaths", label: "Deaths averted", layer: 5, budgetMs: 0.6 },
  { id: "out-3-beds", label: "Bed stress", layer: 5, budgetMs: 0.6 },
  { id: "out-4-trust", label: "Trust", layer: 5, budgetMs: 0.6 },
  { id: "out-5-score", label: "Score", layer: 5, budgetMs: 0.5 },
  { id: "out-6-audio", label: "Audio", layer: 5, budgetMs: 0.4 },
  { id: "out-7-ui", label: "UI events", layer: 5, budgetMs: 0.7 },
  { id: "out-8-quality", label: "Quality", layer: 5, budgetMs: 0.4 },
];

function band(fromIndex: number, fromCount: number, toCount: number, radius: number): number[] {
  const centre = Math.round(((fromIndex + 0.5) / fromCount) * toCount - 0.5);
  const hits: number[] = [];
  for (let to = 0; to < toCount; to++) {
    if (Math.abs(to - centre) <= radius) hits.push(to);
  }
  return hits;
}

function linkLayers(from: NodeSpec[], to: NodeSpec[], radius: number): EdgeSpec[] {
  const edges: EdgeSpec[] = [];
  from.forEach((node, index) => {
    for (const target of band(index, from.length, to.length, radius)) {
      edges.push({
        id: `e-${node.id}-${to[target]!.id}`,
        from: node.id,
        to: to[target]!.id,
      });
    }
  });
  return edges;
}

const input = DEMO_NODES.filter((node) => node.layer === 0);
const agents = DEMO_NODES.filter((node) => node.layer === 1);
const contacts = DEMO_NODES.filter((node) => node.layer === 2);
const models = DEMO_NODES.filter((node) => node.layer === 3);
const aggregation = DEMO_NODES.filter((node) => node.layer === 4);
const outputs = DEMO_NODES.filter((node) => node.layer === 5);

export const DEMO_EDGES: EdgeSpec[] = [
  ...linkLayers(input, agents, 4),
  ...linkLayers(agents, contacts, 4),
  ...linkLayers(contacts, models, 4),
  ...linkLayers(models, aggregation, 4),
  ...linkLayers(aggregation, outputs, 3),
  { id: "skip-input-3-model-3", from: "input-3", to: "model-3", skip: true },
  { id: "skip-agent-8-agg-8", from: "agent-8", to: "agg-8", skip: true },
  { id: "skip-contact-6-out-score", from: "contact-6", to: "out-5-score", skip: true },
];

export const DEMO_GRAPH: Graph = { nodes: DEMO_NODES, edges: DEMO_EDGES };

function unit(seed: number, salt: number): number {
  let x = Math.imul(seed ^ salt, 0x9e3779b1);
  x ^= x >>> 16;
  x = Math.imul(x, 0x85ebca6b);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
}

/** One second of the demo matrix. Contact partition 7 is the slow worker. */
export function demoAt(second: number, seed = DEMO_SEED): Snapshot {
  const t = Math.max(0, Math.floor(second));
  const spike = t % 23 < 3;
  const nodes: NodeSample[] = DEMO_NODES.map((spec, index) => {
    const wobble = 0.42 + 0.28 * Math.sin(t / 9 + index) + 0.12 * unit(seed, t * 32 + index);
    const slow = spec.id === "contact-7" ? (spike ? 1.15 : 0.28) + 0.04 * Math.sin(t / 5) : 0;
    const share = Math.min(1.45, (spec.id === "contact-7" ? wobble * 0.35 : wobble) + slow);
    const tickMs = spec.budgetMs * share;
    const items = Math.round((80 + index * 11) * (spike ? 2.4 : 1) * (0.75 + unit(seed, t + index * 9)));
    return {
      id: spec.id,
      tickMs,
      p50: tickMs * 0.86,
      p95: tickMs * 1.18,
      budgetMs: spec.budgetMs,
      itemsPerSec: items,
      queueDepth: spike ? 3 + (index % 4) : index % 3,
      memoryMB: 4 + (index % 12) * 0.8,
      errorCount: spec.id === "contact-7" && spike ? 1 : 0,
      signal: true,
    };
  });

  const byId = new Map(nodes.map((node) => [node.id, node]));
  const edges: EdgeSample[] = DEMO_EDGES.map((edge, index) => {
    const from = byId.get(edge.from)!;
    const to = byId.get(edge.to)!;
    const locality = edge.skip ? 0.35 : 0.55 + 0.45 * unit(seed, index + 3);
    const msgs = Math.max(1, Math.round((from.itemsPerSec + to.itemsPerSec) * 0.22 * locality));
    return {
      id: edge.id,
      msgsPerSec: msgs,
      bytesPerSec: msgs * 48,
      latencyMs: (from.tickMs + to.tickMs) * 0.5 + unit(seed, t * 8 + index) * 0.4,
      dropped: to.queueDepth > 6 ? 1 : 0,
      backpressure: to.queueDepth > 4,
    };
  });

  return { second: t, nodes, edges };
}

export function bottleneckOf(snapshot: Snapshot): { id: string; label: string; tickMs: number } {
  let best = snapshot.nodes[0]!;
  for (const node of snapshot.nodes) {
    if (node.signal && node.tickMs > best.tickMs) best = node;
  }
  const spec = DEMO_NODES.find((node) => node.id === best.id);
  return { id: best.id, label: spec?.label ?? best.id, tickMs: best.tickMs };
}

export function nodeLabel(id: string): string {
  return DEMO_NODES.find((node) => node.id === id)?.label ?? id;
}
