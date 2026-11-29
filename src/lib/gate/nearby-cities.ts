import { cityCenter, MAJOR_CITIES } from "../preparedness/major-cities";

/** How far a touch on the sign-in globe looks for a city. */
export const DISCOVERY_RADIUS_KM = 820;

/** Cap so a touch stays a neighbourhood, not a catalogue. */
export const DISCOVERY_LIMIT = 6;

export type NearbyCity = {
  id: string;
  name: string;
  country: string;
  lat: number;
  lng: number;
  km: number;
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const radius = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * radius * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Cities within the discovery radius of a touch, nearest first.
 * An empty list means the place has nothing nearby to reveal.
 */
export function nearbyCities(
  lat: number,
  lng: number,
  radiusKm = DISCOVERY_RADIUS_KM,
  limit = DISCOVERY_LIMIT,
): NearbyCity[] {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];
  const found: NearbyCity[] = [];
  for (const city of MAJOR_CITIES) {
    const center = cityCenter(city);
    const km = haversineKm(lat, lng, center.lat, center.lng);
    if (km > radiusKm) continue;
    found.push({
      id: city.id,
      name: city.name,
      country: city.country,
      lat: center.lat,
      lng: center.lng,
      km,
    });
  }
  found.sort((a, b) => a.km - b.km || a.name.localeCompare(b.name));
  return found.slice(0, Math.max(0, limit));
}
