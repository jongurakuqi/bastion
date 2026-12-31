/**
 * Shared view across Satellite and Simulation.
 * The map instance stays mounted, so a mode switch must leave camera and selection alone.
 */

export type SharedCamera = {
  lng: number;
  lat: number;
  altitude: number;
  bearing: number;
  pitch: number;
};

export type SharedSelection = {
  regionId: string | null;
  cityId: string | null;
  hospitalId: string | null;
  day: number;
};

const LNG_EPS = 1e-6;
const LAT_EPS = 1e-6;
const ALT_EPS = 0.5;
const ANGLE_EPS = 0.05;

export function cameraHeld(before: SharedCamera, after: SharedCamera): boolean {
  return (
    Math.abs(before.lng - after.lng) <= LNG_EPS &&
    Math.abs(before.lat - after.lat) <= LAT_EPS &&
    Math.abs(before.altitude - after.altitude) <= ALT_EPS &&
    Math.abs(before.bearing - after.bearing) <= ANGLE_EPS &&
    Math.abs(before.pitch - after.pitch) <= ANGLE_EPS
  );
}

export function selectionHeld(before: SharedSelection, after: SharedSelection): boolean {
  return (
    before.regionId === after.regionId &&
    before.cityId === after.cityId &&
    before.hospitalId === after.hospitalId &&
    before.day === after.day
  );
}

export function linkedDayLabel(day: number): string {
  const safe = Number.isFinite(day) ? Math.max(0, Math.floor(day)) : 0;
  return `Simulation day ${safe}. No satellite scene is linked yet.`;
}
