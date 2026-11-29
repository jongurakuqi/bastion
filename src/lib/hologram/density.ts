/**
 * People per km2 near a point, used to decide how many generated blocks a tile gets when
 * OpenStreetMap has no building footprints there, and how tall they are.
 *
 * This is a stand-in model (two Gaussians per major city, scaled to the city's population). It
 * is replaced by the gridded population data in the dots workstream; the call site does not
 * change, only this function.
 */

import { MAJOR_CITIES, cityCenter } from "@/lib/preparedness/major-cities";

const DEG = Math.PI / 180;

type Source = { lat: number; lng: number; cos: number; pop: number; core: number; metro: number };

let sources: Source[] | null = null;

function build(): Source[] {
  return MAJOR_CITIES.map((c) => {
    const centre = cityCenter(c);
    const popM = Math.max(0.1, c.population / 1e6);
    return {
      lat: centre.lat,
      lng: centre.lng,
      cos: Math.cos(centre.lat * DEG),
      pop: c.population,
      core: 3 + 2 * Math.sqrt(popM),
      metro: 8 + 6 * Math.sqrt(popM),
    };
  });
}

/** Modelled people per km2 at (lng, lat). 0 far from any major city. */
export function densityAt(lng: number, lat: number): number {
  sources ??= build();
  let total = 0;
  for (const s of sources) {
    const dy = (lat - s.lat) * 111.32;
    if (Math.abs(dy) > 160) continue;
    const dx = (lng - s.lng) * 111.32 * s.cos;
    const d2 = dx * dx + dy * dy;
    if (d2 > 160 * 160) continue;
    const g = (sigma: number) => Math.exp(-d2 / (2 * sigma * sigma)) / (2 * Math.PI * sigma * sigma);
    total += s.pop * (0.35 * g(s.core) + 0.65 * g(s.metro));
  }
  return total;
}
