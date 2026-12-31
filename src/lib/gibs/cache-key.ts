/** Disk cache key and lifetime for one GIBS tile. */

const SAFE = /^[A-Za-z0-9_-]+$/;
const DATE = /^(?:\d{4}-\d{2}-\d{2}|default)$/;

export function tileCacheKey(layer: string, date: string, z: number, x: number, y: number): string {
  if (!SAFE.test(layer) || !DATE.test(date)) throw new Error("bad cache key");
  if (![z, x, y].every((n) => Number.isInteger(n) && n >= 0)) throw new Error("bad cache key");
  return `${layer}/${date}/${z}/${x}/${y}.jpg`;
}

/** Recent daily tiles stay fresh for an hour. Older tiles, and the static base, stay for 30 days. */
export function tileTtlMs(date: string, today: string): number {
  const hour = 60 * 60 * 1000;
  const month = 30 * 24 * hour;
  if (date === "default") return month;
  const ageDays = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86_400_000;
  return ageDays > 3 ? month : hour;
}

export function cacheFresh(storedAt: number, ttlMs: number, now: number): boolean {
  return now - storedAt <= ttlMs;
}
