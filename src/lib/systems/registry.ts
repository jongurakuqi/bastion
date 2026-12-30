import type { EdgeSpec, Graph, NodeSpec } from "./types";
import { LAYER_TITLES } from "./types";

export type RegistryIssue = string;

/** A graph is drawable only when every node and edge is registered and layered by data flow. */
export function validateGraph(graph: Graph, dense = true): RegistryIssue[] {
  const issues: RegistryIssue[] = [];
  const titles = graph.titles ?? LAYER_TITLES;
  const ids = new Set<string>();
  for (const node of graph.nodes) {
    if (ids.has(node.id)) issues.push(`duplicate node ${node.id}`);
    ids.add(node.id);
    if (node.layer < 0 || node.layer >= titles.length) issues.push(`node ${node.id} has no layer`);
  }
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const edgeIds = new Set<string>();
  for (const edge of graph.edges) {
    if (edgeIds.has(edge.id)) issues.push(`duplicate edge ${edge.id}`);
    edgeIds.add(edge.id);
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) {
      issues.push(`edge ${edge.id} leaves the registry`);
      continue;
    }
    const gap = to.layer - from.layer;
    if (edge.skip) {
      if (gap < 2) issues.push(`skip ${edge.id} does not jump a layer`);
    } else if (gap !== 1) {
      issues.push(`edge ${edge.id} is not between neighbouring layers`);
    }
  }
  if (dense) {
    for (let layer = 0; layer < titles.length; layer++) {
      const count = graph.nodes.filter((node) => node.layer === layer).length;
      if (count < 8 || count > 16) issues.push(`layer ${layer} has ${count} nodes`);
    }
  }
  return issues;
}

export function nodeById(nodes: NodeSpec[], id: string): NodeSpec | undefined {
  return nodes.find((node) => node.id === id);
}

export function edgeById(edges: EdgeSpec[], id: string): EdgeSpec | undefined {
  return edges.find((edge) => edge.id === id);
}
