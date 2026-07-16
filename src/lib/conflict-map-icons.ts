import type { Map as MapLibreMap } from "maplibre-gl";
import type { ConflictSeverity } from "@/lib/global-conflicts";

/** OSIRIS palette — https://github.com/simplifaisoul/osiris */
export const OSIRIS_WARN_COLORS = {
  war: "#FF1744",
  instability: "#FF9500",
  threat: "#FFD500",
} as const satisfies Record<ConflictSeverity, string>;

export const OSIRIS_ICON_ID: Record<ConflictSeverity, string> = {
  war: "warn-war",
  instability: "warn-orange",
  threat: "warn-yellow",
};

function addImageFromCanvas(
  map: MapLibreMap,
  id: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, size: number) => void
) {
  if (map.hasImage(id)) return;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  draw(ctx, width);
  const data = ctx.getImageData(0, 0, width, height).data;
  const payload = { width, height, data: new Uint8Array(data) };
  try {
    map.addImage(id, payload, { pixelRatio: 2 });
  } catch {
    map.addImage(id, payload);
  }
}

/** Red octagon + white cross — official war-zone emblem (distinct from warning triangles). */
function drawWarEmblem(ctx: CanvasRenderingContext2D, size: number, color: string) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;
  const sides = 8;
  ctx.fillStyle = color;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = (Math.PI / sides) * (2 * i - 0.5);
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#2a0008";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  const arm = r * 0.55;
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
}

/** Canvas triangle + "!" for instability / threat. */
function drawWarningTriangle(
  ctx: CanvasRenderingContext2D,
  size: number,
  color: string,
  mark: string
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(size / 2, 1);
  ctx.lineTo(size - 1, size - 1);
  ctx.lineTo(1, size - 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#000";
  ctx.font = `bold ${mark.length > 1 ? 9 : 11}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(mark, size / 2, size - 4);
}

const styleImageHookedMaps = new WeakSet<MapLibreMap>();

/** Map sprites for conflict severities. */
export function registerConflictWarningIcons(map: MapLibreMap): void {
  addImageFromCanvas(map, OSIRIS_ICON_ID.war, 32, 32, (ctx, s) =>
    drawWarEmblem(ctx, s, OSIRIS_WARN_COLORS.war)
  );
  addImageFromCanvas(map, OSIRIS_ICON_ID.instability, 20, 20, (ctx, s) =>
    drawWarningTriangle(ctx, s, OSIRIS_WARN_COLORS.instability, "!")
  );
  addImageFromCanvas(map, OSIRIS_ICON_ID.threat, 20, 20, (ctx, s) =>
    drawWarningTriangle(ctx, s, OSIRIS_WARN_COLORS.threat, "!")
  );
  addImageFromCanvas(map, "warn-icon", 32, 32, (ctx, s) =>
    drawWarEmblem(ctx, s, OSIRIS_WARN_COLORS.war)
  );

  if (styleImageHookedMaps.has(map)) return;
  styleImageHookedMaps.add(map);
  map.on("styleimagemissing", (e) => {
    const id = e.id;
    if (id === OSIRIS_ICON_ID.war || id === "warn-icon") {
      setTimeout(() => registerConflictWarningIcons(map), 0);
    } else if (id === OSIRIS_ICON_ID.instability || id === OSIRIS_ICON_ID.threat) {
      setTimeout(() => registerConflictWarningIcons(map), 0);
    }
  });
}
