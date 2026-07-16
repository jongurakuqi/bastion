/** Schedule work after first paint — avoids competing with globe boot. */
export function deferUntilIdle(fn: () => void, timeoutMs = 1800): void {
  if (typeof window === "undefined") return;
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(fn, { timeout: timeoutMs });
    return;
  }
  globalThis.setTimeout(fn, Math.min(500, timeoutMs));
}

/** Warm the MapLibre chunk while the shell paints. */
export function preloadMapLibre(): void {
  if (typeof window === "undefined") return;
  void import("maplibre-gl");
}
