#!/usr/bin/env node
/**
 * Builds the far-zoom geography from Natural Earth (public domain).
 *
 *   node scripts/build-geo.mjs
 *
 * Reads the 1:110m, 1:50m and 1:10m country polygons, coastlines and land borders, plus 1:10m
 * admin-1 regions and populated places. Writes small GeoJSON files to public/data/geo:
 *
 *   countries-{110,50,10}.json   polygons, properties: iso, name
 *   coast-{110,50,10}.json       coastlines
 *   borders-{110,50,10}.json     land borders
 *   graticule.json               lat/long lines
 *   label-continents.json        one point per continent
 *   label-countries.json         ONE point per country, on its largest polygon (pole of inaccessibility)
 *   label-regions.json           admin-1 regions, one point on the largest polygon
 *   label-places.json            populated places
 *
 * Source files are cached in $NE_CACHE (default: the OS temp dir) so reruns are fast.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const BASE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/";
const CACHE = process.env.NE_CACHE || path.join(os.tmpdir(), "bastion-ne");
const OUT = path.join(process.cwd(), "public", "data", "geo");
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

async function load(name) {
  // The tool-side cache in /tmp/ne is used first when present (same files).
  for (const dir of [CACHE, "/tmp/ne"]) {
    const f = path.join(dir, `${name}.geojson`);
    if (fs.existsSync(f)) {
      try {
        return JSON.parse(fs.readFileSync(f, "utf8"));
      } catch {
        /* partial download: fetch again */
      }
    }
  }
  const f = path.join(CACHE, `${name}.geojson`);
  process.stdout.write(`downloading ${name} ... `);
  const res = await fetch(BASE + name + ".geojson");
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  fs.writeFileSync(f, Buffer.from(await res.arrayBuffer()));
  console.log("ok");
  return JSON.parse(fs.readFileSync(f, "utf8"));
}

/* ---------------------------------------------------------------- geometry helpers */

const R = 6371.0088;
const rad = (d) => (d * Math.PI) / 180;

/** Spherical polygon ring area in km2 (signed by winding; take abs). */
function ringArea(ring) {
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    s += rad(x2 - x1) * (2 + Math.sin(rad(y1)) + Math.sin(rad(y2)));
  }
  return Math.abs((s * R * R) / 2);
}

function polyArea(poly) {
  let a = ringArea(poly[0]);
  for (let i = 1; i < poly.length; i++) a -= ringArea(poly[i]);
  return Math.max(0, a);
}

function polygonsOf(geom) {
  if (!geom) return [];
  if (geom.type === "Polygon") return [geom.coordinates];
  if (geom.type === "MultiPolygon") return geom.coordinates;
  return [];
}

/** Douglas-Peucker on an open or closed coordinate list (iterative). */
function simplify(pts, tol) {
  if (pts.length <= 2 || tol <= 0) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0;
    let idx = -1;
    const [ax, ay] = pts[a];
    const [bx, by] = pts[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = pts[i];
      let d2;
      if (len2 === 0) d2 = (px - ax) ** 2 + (py - ay) ** 2;
      else {
        let t = ((px - ax) * dx + (py - ay) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        d2 = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
      }
      if (d2 > max) {
        max = d2;
        idx = i;
      }
    }
    if (max > t2 && idx > 0) {
      keep[idx] = 1;
      stack.push([a, idx], [idx, b]);
    }
  }
  const out = [];
  for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(pts[i]);
  return out;
}

const q = (v, p) => Math.round(v * 10 ** p) / 10 ** p;

function prepRing(ring, tol, prec) {
  let r = simplify(ring, tol).map(([x, y]) => [q(x, prec), q(y, prec)]);
  // drop consecutive duplicates created by rounding
  r = r.filter((p, i) => i === 0 || p[0] !== r[i - 1][0] || p[1] !== r[i - 1][1]);
  return r;
}

function prepPolygon(poly, tol, prec, minArea) {
  if (minArea > 0 && polyArea(poly) < minArea) return null;
  const outer = prepRing(poly[0], tol, prec);
  if (outer.length < 4) return null;
  const rings = [outer];
  for (let i = 1; i < poly.length; i++) {
    const h = prepRing(poly[i], tol, prec);
    if (h.length >= 4) rings.push(h);
  }
  return rings;
}

function prepGeometry(geom, tol, prec, minArea = 0) {
  const polys = polygonsOf(geom)
    .map((p) => prepPolygon(p, tol, prec, minArea))
    .filter(Boolean);
  if (!polys.length) return null;
  return polys.length === 1 ? { type: "Polygon", coordinates: polys[0] } : { type: "MultiPolygon", coordinates: polys };
}

function prepLines(geom, tol, prec) {
  const lines = geom.type === "LineString" ? [geom.coordinates] : geom.type === "MultiLineString" ? geom.coordinates : [];
  return lines
    .map((l) => simplify(l, tol).map(([x, y]) => [q(x, prec), q(y, prec)]))
    .filter((l) => l.length >= 2);
}

/** Pole of inaccessibility (Mapbox polylabel), on lon/lat scaled so degrees are roughly equal-area. */
function polylabel(poly, precision = 0.02) {
  const k = Math.cos(rad(poly[0].reduce((s, p) => s + p[1], 0) / poly[0].length));
  const scaled = poly.map((r) => r.map(([x, y]) => [x * k, y]));
  const segDist = (px, py, a, b) => {
    let x = a[0];
    let y = a[1];
    let dx = b[0] - x;
    let dy = b[1] - y;
    if (dx !== 0 || dy !== 0) {
      const t = ((px - x) * dx + (py - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = b[0];
        y = b[1];
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = px - x;
    dy = py - y;
    return dx * dx + dy * dy;
  };
  const pointDist = (px, py) => {
    let inside = false;
    let min = Infinity;
    for (const ring of scaled) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (a[1] > py !== b[1] > py && px < ((b[0] - a[0]) * (py - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
        min = Math.min(min, segDist(px, py, a, b));
      }
    }
    return (inside ? 1 : -1) * Math.sqrt(min);
  };
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of scaled[0]) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  const cs = Math.min(w, h);
  if (cs === 0) return [minX / k, minY];
  let hh = cs / 2;
  const cell = (x, y, hf) => {
    const d = pointDist(x, y);
    return { x, y, h: hf, d, max: d + hf * Math.SQRT2 };
  };
  const queue = [];
  for (let x = minX; x < maxX; x += cs) for (let y = minY; y < maxY; y += cs) queue.push(cell(x + hh, y + hh, hh));
  let best = cell(minX + w / 2, minY + h / 2, 0);
  while (queue.length) {
    queue.sort((a, b) => b.max - a.max);
    const c = queue.shift();
    if (c.d > best.d) best = c;
    if (c.max - best.d <= precision) continue;
    hh = c.h / 2;
    queue.push(cell(c.x - hh, c.y - hh, hh), cell(c.x + hh, c.y - hh, hh), cell(c.x - hh, c.y + hh, hh), cell(c.x + hh, c.y + hh, hh));
  }
  return [best.x / k, best.y];
}

function largestPolygon(geom) {
  let best = null;
  let ba = -1;
  for (const p of polygonsOf(geom)) {
    const a = polyArea(p);
    if (a > ba) {
      ba = a;
      best = p;
    }
  }
  return { poly: best, area: ba };
}

const fc = (features) => ({ type: "FeatureCollection", features });
const write = (name, obj) => {
  const f = path.join(OUT, name);
  fs.writeFileSync(f, JSON.stringify(obj));
  console.log(`  ${name.padEnd(24)} ${(fs.statSync(f).size / 1024).toFixed(0).padStart(6)} KB`);
};

/* ---------------------------------------------------------------- build */

// Resolution -> [simplify tolerance (deg), decimals]
const RES = {
  110: [0, 2],
  50: [0.004, 3],
  10: [0.003, 3],
};

const NAME_FIX = {
  // Natural Earth already gives the full English name; only fix the few that read badly on a map.
  "Republic of Serbia": "Serbia",
  "eSwatini": "Eswatini",
  "The Bahamas": "Bahamas",
  "People's Republic of China": "China",
  "United States of America": "United States",
  "Turkish Republic of Northern Cyprus": "Northern Cyprus",
};

// Military bases, glaciers, buffer zones and the like are drawn, but never labelled.
const NO_LABEL = /Cantonment|Naval Base|Buffer Zone|Siachen|Patagonian|Bir Tawil|Brazilian Island|Baikonur|Clipperton|Scarborough|Coral Sea|Ashmore|Minor Outlying|Indian Ocean Territories|Sovereign Base/;

const nameOf = (p) => {
  const n = p.NAME_EN || p.NAME_LONG || p.NAME;
  return NAME_FIX[n] || n;
};
const isoOf = (p) => p.ADM0_A3 || p.ISO_A3;

console.log("countries, coastlines and borders");
let countries10 = null;
for (const res of [110, 50, 10]) {
  const [tol, prec] = RES[res];
  const src = await load(`ne_${res}m_admin_0_countries`);
  if (res === 10) countries10 = src;
  const feats = [];
  for (const f of src.features) {
    const p = f.properties;
    if (isoOf(p) === "ATA" && res !== 110) {
      // keep Antarctica but at the coarse tolerance so it stays light
    }
    const g = prepGeometry(f.geometry, res === 10 && isoOf(p) === "ATA" ? 0.02 : tol, prec, res === 10 ? 4 : 0);
    if (!g) continue;
    feats.push({ type: "Feature", properties: { iso: isoOf(p), name: nameOf(p) }, geometry: g });
  }
  write(`countries-${res}.json`, fc(feats));

  const coast = await load(`ne_${res}m_coastline`);
  const cl = [];
  for (const f of coast.features) cl.push(...prepLines(f.geometry, tol, prec));
  write(`coast-${res}.json`, fc([{ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: cl } }]));

  const borders = await load(`ne_${res}m_admin_0_boundary_lines_land`);
  const bl = [];
  for (const f of borders.features) bl.push(...prepLines(f.geometry, tol, prec));
  write(`borders-${res}.json`, fc([{ type: "Feature", properties: {}, geometry: { type: "MultiLineString", coordinates: bl } }]));
}

console.log("graticule");
{
  const lines = [];
  for (let lng = -180; lng <= 180; lng += 15) {
    const pts = [];
    for (let lat = -80; lat <= 80; lat += 4) pts.push([lng, lat]);
    lines.push({ type: "Feature", properties: { major: lng % 30 === 0 ? 1 : 0 }, geometry: { type: "LineString", coordinates: pts } });
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const pts = [];
    for (let lng = -180; lng <= 180; lng += 4) pts.push([lng, lat]);
    lines.push({ type: "Feature", properties: { major: lat % 30 === 0 ? 1 : 0 }, geometry: { type: "LineString", coordinates: pts } });
  }
  write("graticule.json", fc(lines));
}

console.log("country labels (one per country, on the largest polygon)");
{
  const rows = [];
  for (const f of countries10.features) {
    const p = f.properties;
    const iso = isoOf(p);
    if (iso === "ATA" || NO_LABEL.test(nameOf(p))) continue;
    const total = polygonsOf(f.geometry).reduce((s, poly) => s + polyArea(poly), 0);
    const { poly, area: largest } = largestPolygon(f.geometry);
    if (!poly) continue;
    const [lng, lat] = polylabel(poly, 0.05);
    rows.push({
      iso,
      name: nameOf(p),
      lng: q(lng, 3),
      lat: q(lat, 3),
      area: Math.round(total),
      largest: Math.round(largest),
      pop: p.POP_EST ?? 0,
      continent: p.CONTINENT,
      type: p.TYPE,
      sov: p.SOV_A3,
      minLat: 0,
    });
  }
  // Sovereign states and "Country" parts first, ranked by area; dependencies and disputed bits after.
  const main = (r) => /Sovereign|Country|Sovereignty|Disputed/i.test(r.type) || r.name === "Palestine" || r.name === "Western Sahara";
  rows.sort((a, b) => (main(b) ? 1 : 0) - (main(a) ? 1 : 0) || b.area - a.area);
  const feats = rows.map((r, i) => {
    const rank = i + 1;
    // Letter-spacing and size follow the area of the country, not its rank.
    const lg = Math.log10(Math.max(r.area, 1));
    const k = Math.max(0.78, Math.min(1.6, 0.78 + (lg - 3) * 0.2)); // 1,000 km2 -> .78, 10M km2 -> 1.6
    const ls = Math.max(0.04, Math.min(0.34, (lg - 3.2) * 0.085));
    return {
      type: "Feature",
      properties: {
        iso: r.iso,
        name: r.name,
        rank,
        main: main(r) ? 1 : 0,
        area: r.area,
        pop: r.pop,
        continent: r.continent,
        k: +k.toFixed(2),
        ls: +ls.toFixed(2),
        // Natural Earth anchors labels well for a few countries whose largest polygon is awkward.
      },
      geometry: { type: "Point", coordinates: [r.lng, r.lat] },
    };
  });
  write("label-countries.json", fc(feats));
  const mainCount = rows.filter(main).length;
  console.log(`  ${rows.length} labels (${mainCount} sovereign or main, ${rows.length - mainCount} dependencies)`);
}

console.log("continent labels");
write(
  "label-continents.json",
  fc(
    [
      ["Africa", 20, 5],
      ["Asia", 90, 48],
      ["Europe", 20, 54],
      ["North America", -102, 48],
      ["South America", -60, -14],
      ["Oceania", 134, -25],
      ["Antarctica", 20, -80],
    ].map(([name, lng, lat]) => ({ type: "Feature", properties: { name }, geometry: { type: "Point", coordinates: [lng, lat] } })),
  ),
);

console.log("admin-1 region labels");
{
  const src = await load("ne_10m_admin_1_states_provinces");
  const feats = [];
  for (const f of src.features) {
    const p = f.properties;
    const { poly, area } = largestPolygon(f.geometry);
    if (!poly || area < 400) continue;
    const [lng, lat] = polylabel(poly, 0.08);
    const name = p.name_en || p.name;
    if (!name) continue;
    feats.push({
      type: "Feature",
      properties: { name, country: p.admin || "", area: Math.round(area) },
      geometry: { type: "Point", coordinates: [q(lng, 3), q(lat, 3)] },
    });
  }
  write("label-regions.json", fc(feats));
}

console.log("populated places");
{
  const src = await load("ne_10m_populated_places_simple");
  const feats = [];
  for (const f of src.features) {
    const p = f.properties;
    const pop = p.pop_max || p.pop_min || 0;
    const name = p.name;
    if (!name || pop < 20000) continue;
    const capital = /Admin-0 capital/i.test(p.featurecla || "") ? 1 : 0;
    feats.push({
      type: "Feature",
      properties: { name, pop, cap: capital, country: p.adm0name || "" },
      geometry: { type: "Point", coordinates: [q(f.geometry.coordinates[0], 3), q(f.geometry.coordinates[1], 3)] },
    });
  }
  feats.sort((a, b) => b.properties.pop - a.properties.pop);
  write("label-places.json", fc(feats));
}
console.log("done");
