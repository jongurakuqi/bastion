/**
 * Samples a dotted land mask from the Natural Earth 1:110m countries.
 * Run: node scripts/build-land-dots.mjs
 * Writes src/lib/gate/land-dots.json for the sign-in globe.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const geo = JSON.parse(fs.readFileSync(path.join(root, "public/data/geo/countries-110.json"), "utf8"));

const polys = [];
for (const feature of geo.features) {
  const geom = feature.geometry;
  const multi = geom?.type === "Polygon" ? [geom.coordinates] : geom?.type === "MultiPolygon" ? geom.coordinates : [];
  for (const rings of multi) {
    let minX = 180;
    let minY = 90;
    let maxX = -180;
    let maxY = -90;
    for (const p of rings[0]) {
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
    }
    polys.push({ rings, minX, minY, maxX, maxY });
  }
}

function inRing(lng, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function onLand(lng, lat) {
  for (const poly of polys) {
    if (lng < poly.minX || lng > poly.maxX || lat < poly.minY || lat > poly.maxY) continue;
    if (!inRing(lng, lat, poly.rings[0])) continue;
    let hole = false;
    for (let h = 1; h < poly.rings.length; h++) {
      if (inRing(lng, lat, poly.rings[h])) {
        hole = true;
        break;
      }
    }
    if (!hole) return true;
  }
  return false;
}

const probes = [
  [40.71, -74.0, true],
  [51.5, -0.12, true],
  [-23.55, -46.63, true],
  [0, -150, false],
  [35, -40, false],
];
for (const [lat, lng, land] of probes) {
  if (onLand(lng, lat) !== land) {
    throw new Error(`land probe failed at ${lat},${lng}`);
  }
}

const step = 1.5;
const dots = [];
for (let lat = -56; lat <= 78; lat += step) {
  const cos = Math.cos((lat * Math.PI) / 180);
  const lngStep = step / Math.max(0.34, cos);
  for (let lng = -180; lng < 180; lng += lngStep) {
    if (!onLand(lng, lat)) continue;
    dots.push(Math.round(lat * 10) / 10, Math.round(lng * 10) / 10);
  }
}

const out = path.join(root, "src/lib/gate/land-dots.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ dots }));
console.log(`wrote ${dots.length / 2} dots`);
