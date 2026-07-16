import type { SatellitePosition, SatelliteKind } from "@/lib/satellites";

const KIND_LABEL: Record<SatelliteKind, string> = {
  iss: "Crewed Station",
  station: "Space Station",
  weather: "Weather Satellite",
  earth: "Earth Observation",
  comms: "Comms / Nav Satellite",
};

const KIND_COLOR: Record<SatelliteKind, string> = {
  iss: "#c4b5fd",
  station: "#93c5fd",
  weather: "#38bdf8",
  earth: "#34d399",
  comms: "#00e5ff",
};

export function satelliteKindLabel(kind?: SatelliteKind): string {
  return kind ? KIND_LABEL[kind] : "Satellite";
}

export function satelliteKindColor(kind?: SatelliteKind): string {
  return kind ? KIND_COLOR[kind] : "#00e5ff";
}

function orbitBand(altKm: number): string {
  if (altKm < 2000) return "LEO · Low Earth Orbit";
  if (altKm < 35000) return "MEO · Medium Earth Orbit";
  if (altKm < 37000) return "GEO · Geostationary";
  return "High / HEO";
}

export function satellitePopupHtml(
  sat: Pick<
    SatellitePosition,
    "name" | "noradId" | "altKm" | "velocityKmS" | "lat" | "lng" | "kind"
  >,
  opts?: { showClose?: boolean }
): string {
  const color = satelliteKindColor(sat.kind);
  const closeBtn = opts?.showClose
    ? `<button type="button" class="conflict-popup-close" aria-label="Close">×</button>`
    : "";
  const vel =
    sat.velocityKmS != null ? `${sat.velocityKmS.toFixed(2)} km/s` : "—";
  const coords = `${sat.lat.toFixed(2)}°${sat.lat >= 0 ? "N" : "S"}, ${sat.lng.toFixed(2)}°${sat.lng >= 0 ? "E" : "W"}`;

  return `<div class="conflict-popup-inner sat-popup-inner" style="font-family:ui-monospace,monospace">
    <div class="conflict-popup-head">
      <span class="conflict-popup-glyph" style="color:${color}" aria-hidden="true">&#9678;</span>
      <div class="conflict-popup-title" style="color:${color}">${sat.name}</div>
      ${closeBtn}
    </div>
    <p class="conflict-popup-lead">${satelliteKindLabel(sat.kind)} · live orbit</p>
    <div class="conflict-popup-grid">
      <div class="conflict-popup-k">NORAD</div>
      <div class="conflict-popup-v">${sat.noradId}</div>
      <div class="conflict-popup-k">ALTITUDE</div>
      <div class="conflict-popup-v">${Math.round(sat.altKm).toLocaleString()} km</div>
      <div class="conflict-popup-k">VELOCITY</div>
      <div class="conflict-popup-v">${vel}</div>
      <div class="conflict-popup-k">ORBIT</div>
      <div class="conflict-popup-v">${orbitBand(sat.altKm)}</div>
      <div class="conflict-popup-k">POSITION</div>
      <div class="conflict-popup-v">${coords}</div>
    </div>
    <p class="conflict-popup-detail">Tracked from CelesTrak NORAD elements · SGP4 propagation updating live.</p>
  </div>`;
}
