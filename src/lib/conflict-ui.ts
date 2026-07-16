import {
  CONFLICT_COLORS,
  GLOBAL_CONFLICTS,
  SEVERITY_DISPLAY,
  type ConflictSeverity,
  type GlobalConflict,
} from "@/lib/global-conflicts";

export { SEVERITY_DISPLAY };

export function formatConflictCoords(lat: number, lng: number): string {
  return `${Math.abs(lat).toFixed(3)}°${lat >= 0 ? "N" : "S"}, ${Math.abs(lng).toFixed(3)}°${lng >= 0 ? "E" : "W"}`;
}

export function conflictById(id: string | null): GlobalConflict | undefined {
  if (!id) return undefined;
  return GLOBAL_CONFLICTS.find((c) => c.id === id);
}

export type GlobeMapLabel = {
  lat: number;
  lng: number;
  text: string;
  size: number;
  iso3?: string;
  color?: string;
};

export function pickGlobeConflictLabels(altitude: number): GlobeMapLabel[] {
  if (altitude > 2.05) return [];
  const size = altitude > 1.45 ? 0.26 : 0.32;
  return GLOBAL_CONFLICTS.map((c) => ({
    lat: c.lat,
    lng: c.lng,
    text: c.name.toUpperCase(),
    size,
    color: CONFLICT_COLORS[c.severity],
  }));
}

export function mergeGlobeLabels(
  country: GlobeMapLabel[],
  conflicts: GlobeMapLabel[]
): GlobeMapLabel[] {
  return [...conflicts, ...country];
}

export function conflictSeverityGlyph(severity: ConflictSeverity): string {
  if (severity === "war") return "✚";
  if (severity === "instability") return "⚠";
  return "△";
}

export function conflictPopupHtml(
  c: Pick<GlobalConflict, "name" | "severity" | "lat" | "lng" | "summary">,
  opts?: { showClose?: boolean }
): string {
  const color = CONFLICT_COLORS[c.severity];
  const sev = SEVERITY_DISPLAY[c.severity];
  const coords = formatConflictCoords(c.lat, c.lng);
  const closeBtn = opts?.showClose
    ? `<button type="button" class="conflict-popup-close" aria-label="Close">×</button>`
    : "";
  const sevRaw = c.severity.toUpperCase();
  return `<div class="conflict-popup-inner" data-severity="${c.severity}" style="font-family:ui-monospace,monospace">
    <div class="conflict-popup-head">
      <span class="conflict-popup-glyph" style="color:${color}" aria-hidden="true">${conflictSeverityGlyph(c.severity)}</span>
      <div class="conflict-popup-title" style="color:${color}">${c.name.toUpperCase()}</div>
      ${closeBtn}
    </div>
    <p class="conflict-popup-lead">Global event detected at this location.</p>
    <div class="conflict-popup-grid">
      <div class="conflict-popup-k">SEVERITY</div>
      <div class="conflict-popup-v" style="color:${color}">${sevRaw} · ${sev}</div>
      <div class="conflict-popup-k">COORDS</div>
      <div class="conflict-popup-v">${c.lat.toFixed(3)}°, ${c.lng.toFixed(3)}°</div>
    </div>
    <p class="conflict-popup-detail">${c.summary}</p>
  </div>`;
}
