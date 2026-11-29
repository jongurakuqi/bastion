/** Pointer samples only. The camera controller still owns the map. */

export type PointerSample = { x: number; y: number; t: number };

export type Swipe = "left" | "right" | "up" | "down";

export function swipeDirection(start: PointerSample, end: PointerSample, min = 48): Swipe | null {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.hypot(dx, dy) < min) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? "right" : "left";
  return dy > 0 ? "down" : "up";
}

export function isLongPress(heldMs: number, movedPx: number, holdMs = 420, slop = 8): boolean {
  return heldMs >= holdMs && movedPx <= slop;
}

export function trackLongPress(onFire: (x: number, y: number) => void, holdMs = 420) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let origin = { x: 0, y: 0 };
  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return {
    down(point: { clientX: number; clientY: number }) {
      clear();
      origin = { x: point.clientX, y: point.clientY };
      timer = setTimeout(() => onFire(origin.x, origin.y), holdMs);
    },
    move(point: { clientX: number; clientY: number }) {
      if (!timer) return;
      if (Math.hypot(point.clientX - origin.x, point.clientY - origin.y) > 8) clear();
    },
    up() {
      clear();
    },
  };
}
