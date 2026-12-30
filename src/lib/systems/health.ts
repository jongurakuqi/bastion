import type { Health, NodeSample } from "./types";

/** Quiet indigo, amber near the budget, pale gold over it. No green and no red. */
export function healthOf(node: NodeSample): Health {
  if (!node.signal) return "none";
  const share = node.budgetMs > 0 ? node.tickMs / node.budgetMs : 0;
  if (share > 1) return "over";
  if (share >= 0.75) return "near";
  return "healthy";
}

export type HealthView = {
  shown: Map<string, Health>;
  hiddenNear: number;
  hiddenOver: number;
};

/**
 * Amber is near budget and stays rare: at most about 5 percent of nodes.
 * If several nodes are over budget, only the worst keeps the pale gold ring.
 */
export function displayHealth(nodes: NodeSample[]): HealthView {
  const shown = new Map<string, Health>();
  const near: NodeSample[] = [];
  const over: NodeSample[] = [];
  for (const node of nodes) {
    const health = healthOf(node);
    shown.set(node.id, health === "near" || health === "over" ? "healthy" : health);
    if (health === "near") near.push(node);
    if (health === "over") over.push(node);
  }
  const share = (node: NodeSample) => (node.budgetMs > 0 ? node.tickMs / node.budgetMs : 0);
  near.sort((a, b) => share(b) - share(a));
  over.sort((a, b) => share(b) - share(a));
  const amberCap = Math.max(1, Math.round(nodes.length * 0.05));
  const amber = near.slice(0, Math.min(amberCap, near.length));
  for (const node of amber) shown.set(node.id, "near");
  if (over[0]) shown.set(over[0].id, "over");
  return {
    shown,
    hiddenNear: Math.max(0, near.length - amber.length),
    hiddenOver: Math.max(0, over.length - (over[0] ? 1 : 0)),
  };
}

export function healthLabel(health: Health): string {
  switch (health) {
    case "healthy":
      return "Within budget";
    case "near":
      return "Near budget";
    case "over":
      return "Over budget";
    case "none":
      return "No signal";
    default: {
      const unreachable: never = health;
      return unreachable;
    }
  }
}
