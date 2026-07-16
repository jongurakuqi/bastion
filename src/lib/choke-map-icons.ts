import type { Map as MapLibreMap } from "maplibre-gl";

export const CHOKE_ICON_ID = "choke-gate";
export const CHOKE_ICON_COLOR = "#f97316";

/** Strait choke marker — diamond gate with channel bar (tactical, not cartoon). */
export function registerChokepointIcons(map: MapLibreMap): void {
  if (map.hasImage(CHOKE_ICON_ID)) return;
  const s = 32;
  const canvas = document.createElement("canvas");
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const cx = s / 2;
  const cy = s / 2;
  const r = 10;

  ctx.clearRect(0, 0, s, s);

  // Glow
  ctx.strokeStyle = "rgba(249, 115, 22, 0.3)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.stroke();

  // Diamond gate
  ctx.fillStyle = "rgba(12, 8, 4, 0.92)";
  ctx.strokeStyle = CHOKE_ICON_COLOR;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Channel slit
  ctx.fillStyle = CHOKE_ICON_COLOR;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(cx - r + 4, cy - 1.5, (r - 4) * 2, 3);
  ctx.globalAlpha = 1;

  // Gate posts
  ctx.fillStyle = "#fed7aa";
  ctx.fillRect(cx - r + 3, cy - 5, 2.5, 10);
  ctx.fillRect(cx + r - 5.5, cy - 5, 2.5, 10);

  const img = ctx.getImageData(0, 0, s, s);
  map.addImage(CHOKE_ICON_ID, img, { pixelRatio: 2 });
}
