import { SHIP_CATEGORY_COLORS, type ShipCategory } from "@/lib/ship-categories";

export type ShipIconStyle = "overview" | "corridor";

/**
 * Osiris-style tactical chevron — bow points +X (east); map rotates by heading.
 * Soft glow + crisp arrow so markers read at world zoom without filling the map.
 */
export function drawCategoryShipIcon(
  ctx: CanvasRenderingContext2D,
  category: ShipCategory,
  size: number,
  style: ShipIconStyle = "overview"
): void {
  const color = SHIP_CATEGORY_COLORS[category];
  const corridor = style === "corridor";
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.5;
  const tip = size * (corridor ? 0.42 : 0.38);
  const halfW = size * (corridor ? 0.22 : 0.18);
  const notch = size * (corridor ? 0.12 : 0.1);

  ctx.save();
  ctx.translate(cx, cy);

  // Soft bloom — corridor only keeps a visible halo; overview stays matte at distance
  if (corridor) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, tip * 1.15);
    glow.addColorStop(0, withAlpha(color, 0.32));
    glow.addColorStop(0.55, withAlpha(color, 0.1));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, tip * 1.15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, tip * 0.95);
    glow.addColorStop(0, withAlpha(color, 0.1));
    glow.addColorStop(0.65, withAlpha(color, 0.03));
    glow.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, tip * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Chevron body — arrowhead with a stern notch
  ctx.beginPath();
  ctx.moveTo(tip, 0);
  ctx.lineTo(-tip * 0.55, -halfW);
  ctx.lineTo(-tip * 0.55 + notch, 0);
  ctx.lineTo(-tip * 0.55, halfW);
  ctx.closePath();

  ctx.fillStyle = withAlpha(color, corridor ? 0.92 : 0.7);
  ctx.fill();

  ctx.strokeStyle = withAlpha("#020617", corridor ? 0.55 : 0.4);
  ctx.lineWidth = Math.max(1, size * (corridor ? 0.04 : 0.03));
  ctx.lineJoin = "round";
  ctx.stroke();

  // Leading edge highlight — quieter on overview
  ctx.beginPath();
  ctx.moveTo(tip * 0.15, -halfW * 0.35);
  ctx.lineTo(tip, 0);
  ctx.lineTo(tip * 0.15, halfW * 0.35);
  ctx.strokeStyle = withAlpha("#ffffff", corridor ? 0.28 : 0.08);
  ctx.lineWidth = Math.max(0.8, size * 0.025);
  ctx.stroke();

  ctx.restore();
}

function withAlpha(hex: string, alpha: number): string {
  if (hex.startsWith("rgba") || hex.startsWith("rgb")) return hex;
  const h = hex.replace("#", "");
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return hex;
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}
