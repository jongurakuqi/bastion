import { bboxForRadiusKm } from "@/lib/marinetraffic";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";

/** Web Mercator bounds around a maritime zone center (degrees). */
export function corridorLngLatBounds(
  lng: number,
  lat: number,
  spanDeg: number
): [[number, number], [number, number]] {
  return [
    [lng - spanDeg, lat - spanDeg * 0.72],
    [lng + spanDeg, lat + spanDeg * 0.72],
  ];
}

/** Map bounds matching the AIS query radius (default 50 km). */
export function corridorBoundsForRadiusKm(
  lat: number,
  lng: number,
  radiusKm = MARITIME_AIS_RADIUS_KM
): [[number, number], [number, number]] {
  const bb = bboxForRadiusKm(lat, lng, radiusKm);
  const pad = 0.08;
  return [
    [bb.minLng - pad, bb.minLat - pad],
    [bb.maxLng + pad, bb.maxLat + pad],
  ];
}

/** GeoJSON polygon approximating a circle on the Earth's surface. */
export function circlePolygonGeoJson(
  lat: number,
  lng: number,
  radiusKm: number,
  points = 64
): GeoJSON.Feature {
  const coords: [number, number][] = [];
  const earthRadius = 6371;
  const latRad = (lat * Math.PI) / 180;
  const cosLat = Math.max(0.15, Math.abs(Math.cos(latRad)));

  for (let i = 0; i <= points; i++) {
    const angle = (i / points) * 2 * Math.PI;
    const dx = (radiusKm / earthRadius) * Math.cos(angle);
    const dy = (radiusKm / earthRadius) * Math.sin(angle);
    const newLat = lat + (dy * 180) / Math.PI;
    const newLng = lng + (dx * 180) / Math.PI / cosLat;
    coords.push([newLng, newLat]);
  }

  return {
    type: "Feature",
    properties: { radiusKm },
    geometry: { type: "Polygon", coordinates: [coords] },
  };
}

/** Pick a MapLibre zoom level that frames a circle of `radiusKm` on screen. */
export function zoomForRadiusKm(
  lat: number,
  radiusKm: number,
  viewportWidthPx: number,
  fillRatio = 0.82
): number {
  const diameterM = radiusKm * 2 * 1000;
  const cosLat = Math.max(0.15, Math.abs(Math.cos((lat * Math.PI) / 180)));
  const metersPerPixel = diameterM / Math.max(280, viewportWidthPx * fillRatio);
  const z = Math.log2((156543 * cosLat) / metersPerPixel);
  return Math.min(13.5, Math.max(8.5, z));
}
