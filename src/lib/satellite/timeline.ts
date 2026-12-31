/** Two-lane acquisition timeline. Same-day scenes in one lane become one bar. */

export type SensorLane = "S1" | "S2";

export type Acquisition = {
  id: string;
  lane: SensorLane;
  date: string;
  /** Clear-sky fraction for optical scenes, 0 to 1. Radar ignores cloud. */
  clearSky: number;
};

export type TimelineBar = {
  lane: SensorLane;
  date: string;
  count: number;
  height: number;
  ids: string[];
};

export function barHeight(lane: SensorLane, clearSky: number): number {
  if (lane === "S1") return 1;
  if (!Number.isFinite(clearSky)) return 0.2;
  return Math.min(1, Math.max(0.2, clearSky));
}

export function mergeAcquisitions(items: readonly Acquisition[]): TimelineBar[] {
  const groups = new Map<string, TimelineBar>();
  for (const item of items) {
    const key = `${item.lane}|${item.date}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      existing.ids.push(item.id);
      existing.height = Math.max(existing.height, barHeight(item.lane, item.clearSky));
      continue;
    }
    groups.set(key, {
      lane: item.lane,
      date: item.date,
      count: 1,
      height: barHeight(item.lane, item.clearSky),
      ids: [item.id],
    });
  }
  return [...groups.values()].sort((a, b) => a.date.localeCompare(b.date) || a.lane.localeCompare(b.lane));
}

export function barsOverlap(a: { left: number; right: number; top: number; bottom: number }, b: { left: number; right: number; top: number; bottom: number }): boolean {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
