/** Point-in-polygon (ray cast) for GeoJSON rings [lng, lat]. */

export function pointInRing(lng: number, lat: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInAnyPolygon(
  lat: number,
  lng: number,
  polygons: { ring: [number, number][] }[]
): boolean {
  return polygons.some((p) => pointInRing(lng, lat, p.ring));
}
