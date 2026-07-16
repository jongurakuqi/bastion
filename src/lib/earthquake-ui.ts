import type { Earthquake } from "@/lib/earthquakes";
import { formatEarthquakeTitle } from "@/lib/earthquakes";

export function formatEarthquakeCoords(lat: number, lng: number): string {
  return `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
}

/** OSIRIS-style hazard popup (orange header, USGS link). */
export function earthquakePopupHtml(
  q: Pick<Earthquake, "magnitude" | "place" | "lat" | "lng" | "depth" | "url" | "time">,
  opts?: { showClose?: boolean }
): string {
  const title = formatEarthquakeTitle(q.magnitude);
  const depthKm = Number.isFinite(q.depth) ? Math.abs(q.depth).toFixed(1) : "—";
  const coords = formatEarthquakeCoords(q.lat, q.lng);
  const when = new Date(q.time).toUTCString();
  const closeBtn = opts?.showClose
    ? `<button type="button" class="conflict-popup-close" aria-label="Close">×</button>`
    : "";
  const usgsLink = q.url
    ? `<a href="${q.url}" target="_blank" rel="noopener noreferrer" class="eq-popup-usgs">USGS DETAILS ↗</a>`
    : "";

  return `<div class="conflict-popup-inner eq-popup-inner" style="font-family:ui-monospace,monospace">
    <div class="conflict-popup-head">
      <span class="conflict-popup-glyph" style="color:#f97316" aria-hidden="true">◆</span>
      <div class="conflict-popup-title" style="color:#f97316">${title}</div>
      ${closeBtn}
    </div>
    <p class="conflict-popup-lead eq-popup-place">${escapeHtml(q.place)}</p>
    <div class="conflict-popup-grid">
      <div class="conflict-popup-k">DEPTH</div>
      <div class="conflict-popup-v">${depthKm} km</div>
      <div class="conflict-popup-k">COORDS</div>
      <div class="conflict-popup-v">${coords}</div>
      <div class="conflict-popup-k">TIME (UTC)</div>
      <div class="conflict-popup-v eq-popup-time">${escapeHtml(when)}</div>
    </div>
    ${usgsLink}
  </div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
