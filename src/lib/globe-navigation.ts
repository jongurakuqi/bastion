/** Tuned OrbitControls defaults for react-globe.gl (Stellar 3D). */

export type GlobePov = { lat: number; lng: number; altitude: number };

/** Globe altitude at which country street overlay can auto-offer (manual entry still primary). */
export const GLOBE_STREET_OFFER_ALTITUDE = 0.52;

export const GLOBE_NAV = {
  /** Idle spin when nothing is selected */
  autoRotateSpeed: 0.2,
  /** Ms before idle spin resumes after interaction */
  idleResumeMs: 18_000,
  enableDamping: true,
  /** Lower = less post-drag lag (snappier tool feel) */
  dampingFactor: 0.045,
  rotateSpeed: 1.38,
  rotateSpeedFast: 2.1,
  zoomSpeed: 1.42,
  minDistance: 82,
  maxDistance: 580,
  enablePan: false,
  defaultAltitude: 2.12,
  minAltitude: 0.08,
  maxAltitude: 4.35,
  /** Fly animation ms for toolbar / selection */
  flyDurationMs: 900,
  wheelZoomFactor: 0.92,
};

/** Human-readable zoom tier from globe altitude. */
export function altitudeToZoomLabel(altitude: number): string {
  if (altitude >= 2.2) return "WORLD";
  if (altitude >= 1.5) return "REGION";
  if (altitude >= 0.85) return "COUNTRY";
  if (altitude >= 0.35) return "DETAIL";
  return "LOCAL";
}

/** Map 2D-style zoom query param to globe altitude. */
export function zoomParamToAltitude(zoom: number): number {
  if (!Number.isFinite(zoom)) return GLOBE_NAV.defaultAltitude;
  const alt = 2.85 / Math.pow(1.42, Math.max(0.5, zoom));
  return Math.min(GLOBE_NAV.maxAltitude, Math.max(GLOBE_NAV.minAltitude, alt));
}

export function readInitialGlobePov(): { lat: number; lng: number; altitude: number } {
  if (typeof window === "undefined") {
    return { lat: 22, lng: 10, altitude: GLOBE_NAV.defaultAltitude };
  }
  const p = new URLSearchParams(window.location.search);
  const lat = Number(p.get("lat"));
  const lon = Number(p.get("lon"));
  const zoom = Number(p.get("zoom"));
  return {
    lat: Number.isFinite(lat) ? lat : 22,
    lng: Number.isFinite(lon) ? lon : 10,
    altitude: zoomParamToAltitude(zoom),
  };
}

export function syncGlobePovToUrl(lat: number, lng: number, altitude: number) {
  if (typeof window === "undefined") return;
  const zoom = Math.log(2.85 / Math.max(altitude, 0.12)) / Math.log(1.42);
  const url = new URL(window.location.href);
  url.searchParams.set("lat", lat.toFixed(4));
  url.searchParams.set("lon", lng.toFixed(4));
  url.searchParams.set("zoom", zoom.toFixed(2));
  url.searchParams.set("view", "3d");
  window.history.replaceState({}, "", url);
}
