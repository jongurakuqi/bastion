/** GDP-growth heatmap scale reused for temperature anomaly (°C). */

export function tempAnomalyColor(c: number): string {
  if (c <= -2) return "rgba(120, 55, 55, 0.42)";
  if (c <= -0.5) return "rgba(110, 75, 45, 0.38)";
  if (c <= 0.5) return "rgba(95, 90, 45, 0.32)";
  if (c <= 1.5) return "rgba(50, 95, 65, 0.36)";
  return "rgba(40, 105, 90, 0.4)";
}

/** Water restriction ring: green → amber → red as draftRestrictionPct rises. */
export function waterRestrictionColor(pct: number): string {
  const t = Math.min(100, Math.max(0, pct)) / 100;
  if (t < 0.35) return "rgba(52, 211, 153, 0.75)";
  if (t < 0.65) return "rgba(251, 191, 36, 0.82)";
  return "rgba(248, 113, 113, 0.88)";
}

/** Drained ring shrinks as restriction increases (transit capacity falls). */
export function waterRingMaxRadius(pct: number): number {
  const t = Math.min(100, Math.max(0, pct)) / 100;
  return 4.2 - t * 2.4;
}

export function waterRingRepeatPeriod(pct: number): number {
  return 900 + Math.min(100, pct) * 8;
}
