import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";

/** Ignore clicks that were really map pans / pinches. */
const DRAG_THRESHOLD_PX = 12;

export function createMapPointerIntent() {
  let origin: { x: number; y: number } | null = null;
  let maxDist = 0;

  const pointerFromEvent = (e: MapMouseEvent) => {
    const oe = e.originalEvent;
    if ("touches" in oe && oe.touches instanceof TouchList && oe.touches.length > 0) {
      return { x: oe.touches[0].clientX, y: oe.touches[0].clientY };
    }
    if ("changedTouches" in oe && oe.changedTouches instanceof TouchList && oe.changedTouches.length > 0) {
      return { x: oe.changedTouches[0].clientX, y: oe.changedTouches[0].clientY };
    }
    return { x: (oe as MouseEvent).clientX, y: (oe as MouseEvent).clientY };
  };

  return {
    attach(map: MapLibreMap) {
      const onDown = (e: MapMouseEvent) => {
        const p = pointerFromEvent(e);
        origin = { x: p.x, y: p.y };
        maxDist = 0;
      };
      const onMove = (e: MapMouseEvent) => {
        if (!origin) return;
        const p = pointerFromEvent(e);
        maxDist = Math.max(maxDist, Math.hypot(p.x - origin.x, p.y - origin.y));
      };

      map.on("mousedown", onDown);
      map.on("touchstart", onDown);
      map.on("mousemove", onMove);
      map.on("touchmove", onMove);

      return () => {
        map.off("mousedown", onDown);
        map.off("touchstart", onDown);
        map.off("mousemove", onMove);
        map.off("touchmove", onMove);
      };
    },
    shouldIgnoreClick(map: MapLibreMap) {
      return maxDist > DRAG_THRESHOLD_PX || map.isMoving();
    },
    reset() {
      origin = null;
      maxDist = 0;
    },
  };
}
