/**
 * Builds public/data/population/grid.json.
 *
 * Country outlines come from the Natural Earth file already in the repo, and
 * each country's cells are scaled so they sum to that country's published
 * population. City kernels pull people into cities. Heavy cells are split into
 * a quadtree (1° → 0.5° → 0.25°) so the mass stays in the city instead of a
 * degree-wide blob. Desert, ice and ocean stay empty.
 *
 * This is still not a WorldPop or GHSL raster. The file can be replaced by one
 * in the same leaf shape: [lng100, lat100, pop, iso, parentLng100, parentLat100, span100].
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { MAJOR_CITIES, cityCenter } from "../src/lib/preparedness/major-cities.ts";

type Ring = number[][];
type Poly = { iso: string; bbox: [number, number, number, number]; rings: Ring[] };

const root = new URL("..", import.meta.url).pathname;
const countries = JSON.parse(readFileSync(root + "public/data/geo/countries-110.json", "utf8")) as {
  features: { properties: { iso: string }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[];
};
const labels = JSON.parse(readFileSync(root + "public/data/geo/label-countries.json", "utf8")) as {
  features: { properties: { iso: string; pop: number } }[];
};
const popOf = new Map<string, number>();
for (const f of labels.features) popOf.set(f.properties.iso, Number(f.properties.pop) || 0);

function ringsOf(g: { type: string; coordinates: number[][][] | number[][][][] }): Ring[] {
  if (g.type === "Polygon") return [(g.coordinates as number[][][])[0]!];
  return (g.coordinates as number[][][][]).map((p) => p[0]!);
}

const polys: Poly[] = [];
for (const f of countries.features) {
  const rings = ringsOf(f.geometry).filter((r) => r && r.length > 2);
  if (!rings.length) continue;
  let minX = 180, minY = 90, maxX = -180, maxY = -90;
  for (const r of rings) for (const p of r) {
    if (p[0]! < minX) minX = p[0]!;
    if (p[0]! > maxX) maxX = p[0]!;
    if (p[1]! < minY) minY = p[1]!;
    if (p[1]! > maxY) maxY = p[1]!;
  }
  polys.push({ iso: f.properties.iso, bbox: [minX, minY, maxX, maxY], rings });
}

function inside(x: number, y: number, ring: Ring): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!, yi = ring[i]![1]!, xj = ring[j]![0]!, yj = ring[j]![1]!;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi) hit = !hit;
  }
  return hit;
}

function countryAt(lng: number, lat: number): string | null {
  for (const p of polys) {
    const [x0, y0, x1, y1] = p.bbox;
    if (lng < x0 || lng > x1 || lat < y0 || lat > y1) continue;
    for (const r of p.rings) if (inside(lng, lat, r)) return p.iso;
  }
  return null;
}

type City = { lng: number; lat: number; pop: number; cos: number };
const cities: City[] = MAJOR_CITIES.map((c) => {
  const p = cityCenter(c);
  return { lng: p.lng, lat: p.lat, pop: Math.max(1, c.population), cos: Math.cos((p.lat * Math.PI) / 180) };
});

function kernel(lng: number, lat: number): number {
  let w = 0.15;
  const cos = Math.cos((lat * Math.PI) / 180);
  for (const c of cities) {
    const dx = (lng - c.lng) * 111 * cos;
    const dy = (lat - c.lat) * 111;
    const d2 = dx * dx + dy * dy;
    if (d2 > 250 * 250) continue;
    const sigma = 18 + 40 * Math.sqrt(c.pop / 1e7);
    w += (c.pop / 1e6) * Math.exp(-d2 / (2 * sigma * sigma));
  }
  // Thin ice and the big hot deserts. Cities above still add their kernel.
  const desert =
    (lat > 15 && lat < 31 && lng > -15 && lng < 34) ||
    (lat > -32 && lat < -20 && lng > 118 && lng < 145) ||
    (lat > 28 && lat < 48 && lng > 50 && lng < 90);
  if (desert) w *= 0.04;
  if (lat > 70 || lat < -60) w *= 0.01;
  return w;
}

const STEP = 1;
const weight = new Map<string, { ix: number; iy: number; w: number }[]>();
let land = 0;
for (let iy = 0; iy < 180; iy++) {
  const lat = -90 + (iy + 0.5) * STEP;
  if (lat < -56 || lat > 78) continue;
  for (let ix = 0; ix < 360; ix++) {
    const lng = -180 + (ix + 0.5) * STEP;
    const iso = countryAt(lng, lat);
    if (!iso || !popOf.get(iso)) continue;
    const w = kernel(lng, lat);
    if (w < 0.02) continue;
    let list = weight.get(iso);
    if (!list) weight.set(iso, (list = []));
    list.push({ ix, iy, w });
    land++;
  }
}

/** [lng100, lat100, pop, iso, parentLng100, parentLat100, span100] */
const cells: number[][] = [];
const isoList: string[] = [];
const isoId = new Map<string, number>();

function handOut(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (total * w) / sum);
  const base = raw.map((v) => Math.floor(v));
  let left = total - base.reduce((a, b) => a + b, 0);
  if (left < 0) left = 0;
  const order = raw.map((v, i) => ({ i, f: v - Math.floor(v) })).sort((a, b) => b.f - a.f);
  for (let r = 0; r < left; r++) base[order[r % order.length]!.i]! += 1;
  return base;
}

/** Split a heavy cell into four children. Children sum to the parent. */
function emit(lng: number, lat: number, pop: number, iso: number, parentLng: number, parentLat: number, span: number, depth: number) {
  const limit = depth === 0 ? 200_000 : 1_000_000;
  if (pop < limit || depth >= 2) {
    cells.push([
      Math.round(lng * 100),
      Math.round(lat * 100),
      pop,
      iso,
      Math.round(parentLng * 100),
      Math.round(parentLat * 100),
      Math.round(span * 100),
    ]);
    return;
  }
  const h = span / 4;
  const qSpan = span / 2;
  const pos: [number, number][] = [];
  const ws: number[] = [];
  for (const dy of [-h, h]) {
    for (const dx of [-h, h]) {
      pos.push([lng + dx, lat + dy]);
      ws.push(Math.max(0.02, kernel(lng + dx, lat + dy)));
    }
  }
  const parts = handOut(pop, ws);
  for (let i = 0; i < 4; i++) {
    if (parts[i]! <= 0) continue;
    emit(pos[i]![0], pos[i]![1], parts[i]!, iso, parentLng, parentLat, qSpan, depth + 1);
  }
}

for (const [iso, list] of weight) {
  const pop = popOf.get(iso) ?? 0;
  if (pop <= 0 || list.length === 0) continue;
  let id = isoId.get(iso);
  if (id === undefined) {
    id = isoList.length;
    isoList.push(iso);
    isoId.set(iso, id);
  }
  const base = handOut(Math.round(pop), list.map((c) => c.w));
  for (let i = 0; i < list.length; i++) {
    const p = base[i]!;
    if (p <= 0) continue;
    const lng = -180 + (list[i]!.ix + 0.5) * STEP;
    const lat = -90 + (list[i]!.iy + 0.5) * STEP;
    emit(lng, lat, p, id, lng, lat, STEP, 0);
  }
}

mkdirSync(root + "public/data/population", { recursive: true });
const out = {
  source: "country-scaled quadtree, city kernels, not a WorldPop raster",
  iso: isoList,
  cells,
};
writeFileSync(root + "public/data/population/grid.json", JSON.stringify(out));
console.log(`cells ${cells.length} from ${land} land samples, countries ${isoList.length}`);
