/** Solar terminator polygon for OSIRIS-style day/night map overlay. */

function toRad(deg: number) {
  return (deg * Math.PI) / 180;
}

function toDeg(rad: number) {
  return (rad * 180) / Math.PI;
}

/** Subsolar point (lat/lng) for a UTC instant. */
export function subsolarPoint(date: Date = new Date()): { lat: number; lng: number } {
  const t = date.getTime() / 86400000 - 10957.5;
  const L = toRad(280.46 + 0.9856474 * t);
  const g = toRad(357.528 + 0.9856003 * t);
  const lambda =
    L +
    toRad(1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g) + 0.0003 * Math.sin(3 * g));
  const eps = toRad(23.439 - 0.0000004 * t);
  const decl = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmst =
    toRad(280.46061837 + 360.98564736629 * t) +
    toRad(date.getUTCHours() * 15 + date.getUTCMinutes() / 4 + date.getUTCSeconds() / 240);
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  let lng = toDeg(gmst - ra);
  while (lng > 180) lng -= 360;
  while (lng < -180) lng += 360;
  return { lat: toDeg(decl), lng };
}

const TERMINATOR_STEPS = 360;

/** Solar terminator ring [[lng, lat], ...] for the given UTC instant. */
export function terminatorRing(date: Date = new Date()): [number, number][] {
  const sun = subsolarPoint(date);
  const dec = toRad(sun.lat);
  const sunLng = toRad(sun.lng);
  const term: [number, number][] = [];

  for (let i = 0; i <= TERMINATOR_STEPS; i++) {
    const lngDeg = -180 + (i * 360) / TERMINATOR_STEPS;
    const lng = toRad(lngDeg);
    const hourAngle = lng - sunLng;
    const lat = Math.atan(
      -Math.cos(dec) * Math.cos(hourAngle) / Math.sin(dec || 1e-9)
    );
    term.push([lngDeg, toDeg(lat)]);
  }
  return term;
}

/** Night hemisphere as a GeoJSON polygon (MapLibre fill / globe cap). */
export function dayNightGeoJson(date: Date = new Date()): GeoJSON.FeatureCollection {
  const sun = subsolarPoint(date);
  const term = terminatorRing(date);
  const nightPole = sun.lat >= 0 ? -90 : 90;
  const ring: [number, number][] = [
    ...term,
    [180, nightPole],
    [-180, nightPole],
    term[0]!,
  ];

  const termClosed = [...term, term[0]!];

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { layer: "night" },
        geometry: {
          type: "Polygon",
          coordinates: [ring],
        },
      },
      {
        type: "Feature",
        properties: { layer: "terminator" },
        geometry: {
          type: "LineString",
          coordinates: termClosed,
        },
      },
    ],
  };
}

export function isDayNightFeature(feat: { properties?: Record<string, unknown> }): boolean {
  return Boolean(feat?.properties?._dayNight);
}

/** Globe.gl polygon feature for the night hemisphere. */
export function dayNightGlobePolygon(date: Date = new Date()) {
  const sun = subsolarPoint(date);
  const term = terminatorRing(date);
  const nightPole = sun.lat >= 0 ? -90 : 90;
  const ring: [number, number][] = [
    ...term,
    [180, nightPole],
    [-180, nightPole],
    term[0]!,
  ];
  return {
    type: "Feature",
    properties: { _dayNight: "night" },
    geometry: {
      type: "Polygon",
      coordinates: [ring],
    },
  };
}

/** Globe.gl path along the terminator (sunrise/sunset line). */
export function dayNightTerminatorPath(date: Date = new Date()) {
  const term = terminatorRing(date);
  return {
    points: term.map(([lng, lat]) => ({ lat, lng, alt: 0.012 })),
  };
}
