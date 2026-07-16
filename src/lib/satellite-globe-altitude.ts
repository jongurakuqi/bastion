const EARTH_RADIUS_KM = 6371;

/** react-globe.gl object altitude from orbital height (km), capped for overview LOD. */
export function satelliteGlobeAltitude(altKm: number): number {
  return Math.min(0.55, Math.max(0.02, altKm / EARTH_RADIUS_KM));
}

/** Uncapped SGP4 height — hologram sits at true NORAD altitude (Earth radii). */
export function satelliteGlobeAltitudeExact(altKm: number): number {
  if (!Number.isFinite(altKm) || altKm < 0) return 0.02;
  return Math.max(0.02, altKm / EARTH_RADIUS_KM);
}
