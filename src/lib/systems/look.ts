/** Mesh and halo look for the system network. Opacity stays inside a visible, capped band. */

export const MESH_OPACITY_MIN = 0.16;
export const MESH_OPACITY_MAX = 0.32;
export const SKIP_OPACITY = 0.18;

/** Weak links stay visible. Strong links win. Nothing goes past the cap. */
export function meshOpacity(weight: number): number {
  const share = Math.max(0, Math.min(1, weight));
  return Math.min(MESH_OPACITY_MAX, MESH_OPACITY_MIN + share * (MESH_OPACITY_MAX - MESH_OPACITY_MIN));
}

/** Halo radius grows with load. Node diameter stays fixed. */
export function haloRadius(nodeRadius: number, load: number, breathe = 1): number {
  const share = Math.max(0, Math.min(1, load));
  return nodeRadius * (1.35 + share * 1.55) * breathe;
}

export function haloAlpha(load: number, breathe = 1): number {
  const share = Math.max(0, Math.min(1, load));
  return Math.min(0.62, (0.14 + share * 0.42) * breathe);
}

/** Gentle 4 Hz breathe. Amplitude stays small so the mesh remains calm. */
export function breatheAt(nowMs: number, reducedMotion: boolean): number {
  if (reducedMotion) return 1;
  return 1 + 0.06 * Math.sin((nowMs / 1000) * 4 * Math.PI * 2);
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function nodeTooltip(
  label: string,
  p95: number,
  signal: boolean,
  outbound?: { label: string; msgsPerSec: number; latencyMs: number },
): string {
  if (!signal) return `${label}: no signal.`;
  const head = `${label}: ${p95.toFixed(1)} ms p95.`;
  if (!outbound) return head;
  const latency = outbound.latencyMs > 0 && outbound.latencyMs < 0.1 ? outbound.latencyMs.toFixed(2) : outbound.latencyMs.toFixed(1);
  return `${head} To ${outbound.label}: ${formatCount(outbound.msgsPerSec)} msg/s, ${latency} ms.`;
}
