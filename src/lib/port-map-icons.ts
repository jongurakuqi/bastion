import type { Map as MapLibreMap } from "maplibre-gl";

export const PORT_ICON_ID = "port-node";
export const PORT_ICON_COLOR = "#38bdf8";

/** Tactical harbor node — hex ring + core (Palantir-style, not emoji anchor). */
export function registerPortIcons(map: MapLibreMap): void {
  if (map.hasImage(PORT_ICON_ID)) return;
  const s = 32;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cx = s / 2;
  const cy = s / 2;
  const r = 11;

  ctx.clearRect(0, 0, s, s);

  // Outer glow ring
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.stroke();

  // Hex frame
  ctx.strokeStyle = PORT_ICON_COLOR;
  ctx.lineWidth = 1.8;
  ctx.fillStyle = "rgba(8, 16, 28, 0.88)";
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner berth cross
  ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy);
  ctx.lineTo(cx + 4, cy);
  ctx.moveTo(cx, cy - 4);
  ctx.lineTo(cx, cy + 4);
  ctx.stroke();

  // Hot core
  ctx.fillStyle = "#e0f7ff";
  ctx.beginPath();
  ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
  ctx.fill();

  const img = ctx.getImageData(0, 0, s, s);
  map.addImage(PORT_ICON_ID, img, { pixelRatio: 2 });
}
