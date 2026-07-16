import { SHIP_CATEGORY_COLORS, type ShipCategory } from "@/lib/ship-categories";

export type ShipIconStyle = "overview" | "corridor";

/**
 * Flat Axiom marker — solid triangle, tip = bow (north).
 * Opaque fill only; no glow, stroke, or soft fringe.
 */
export function drawCategoryShipIcon(
  ctx: CanvasRenderingContext2D,
  category: ShipCategory,
  size: number,
  _style: ShipIconStyle = "overview"
): void {
  const color = SHIP_CATEGORY_COLORS[category];
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = false;

  const cx = size * 0.5;
  const cy = size * 0.5;
  // Compact silhouette so MapLibre scaling stays sharp, not bloated.
  const tip = size * 0.34;
  const halfW = size * 0.2;
  const stern = tip * 0.55;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -tip);
  ctx.lineTo(halfW, stern);
  ctx.lineTo(-halfW, stern);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}
