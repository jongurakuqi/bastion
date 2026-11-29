/**
 * Roads, rail and air links for the population worker.
 *
 * Road and rail are gravity corridors between major cities in the same
 * country, stepped through the population cells that lie on the great circle.
 * The strongest corridor in a country is rail. The rest are roads.
 * Air links are OpenFlights routes, weighted by how many airlines fly them
 * (the file has no passenger counts). Raw OpenFlights tables are read from
 * /tmp and are not copied into the repo.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { MAJOR_CITIES, cityCenter } from "../src/lib/preparedness/major-cities.ts";

const root = new URL("..", import.meta.url).pathname;
const grid = JSON.parse(readFileSync(root + "public/data/population/grid.json", "utf8")) as {
  iso: string[];
  cells: number[][];
};

type City = { lng: number; lat: number; pop: number; iso: string; cell: number };
const cities: City[] = [];
for (const c of MAJOR_CITIES) {
  const p = cityCenter(c);
  const cell = nearest(p.lng, p.lat, 2);
  if (cell < 0) continue;
  cities.push({ lng: p.lng, lat: p.lat, pop: Math.max(1, c.population), iso: c.countryCode, cell });
}

function cellLL(i: number): { lng: number; lat: number; iso: string } {
  const c = grid.cells[i]!;
  return { lng: c[0]! / 100, lat: c[1]! / 100, iso: grid.iso[c[3]!] ?? "" };
}

function nearest(lng: number, lat: number, maxDeg: number): number {
  let best = -1;
  let bestD = maxDeg * maxDeg;
  const cos = Math.cos((lat * Math.PI) / 180);
  for (let i = 0; i < grid.cells.length; i++) {
    const c = grid.cells[i]!;
    const dx = (c[0]! / 100 - lng) * cos;
    const dy = c[1]! / 100 - lat;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

function distKm(ax: number, ay: number, bx: number, by: number): number {
  const cos = Math.cos((((ay + by) / 2) * Math.PI) / 180);
  const dx = (ax - bx) * 111 * cos;
  const dy = (ay - by) * 111;
  return Math.hypot(dx, dy);
}

function slerp(ax: number, ay: number, bx: number, by: number, t: number): { lng: number; lat: number } {
  const to = (lng: number, lat: number) => {
    const p = (lat * Math.PI) / 180;
    const l = (lng * Math.PI) / 180;
    return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  };
  const a = to(ax, ay);
  const b = to(bx, by);
  let dot = a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  dot = Math.max(-1, Math.min(1, dot));
  const th = Math.acos(dot);
  if (th < 1e-4) return { lng: ax, lat: ay };
  const s = Math.sin(th);
  const v = [0, 1, 2].map((i) => (Math.sin((1 - t) * th) * a[i]! + Math.sin(t * th) * b[i]!) / s);
  return {
    lng: (Math.atan2(v[1]!, v[0]!) * 180) / Math.PI,
    lat: (Math.asin(Math.max(-1, Math.min(1, v[2]!))) * 180) / Math.PI,
  };
}

type Corridor = { w: number; iso: string; edges: [number, number][] };

const corridors: Corridor[] = [];
for (const a of cities) {
  const scored = cities
    .filter((b) => b !== a && b.iso === a.iso && b.cell !== a.cell)
    .map((b) => {
      const km = distKm(a.lng, a.lat, b.lng, b.lat);
      return { b, km, g: km > 4200 ? 0 : (a.pop * b.pop) / Math.max(80, km) ** 2 };
    })
    .filter((x) => x.g > 0)
    .sort((p, q) => q.g - p.g)
    .slice(0, 4);
  for (const { b, km, g } of scored) {
    if (a.cell > b.cell) continue;
    const steps = Math.max(1, Math.ceil(km / 80));
    const idx: number[] = [];
    let prev = -1;
    for (let s = 0; s <= steps; s++) {
      const p = slerp(a.lng, a.lat, b.lng, b.lat, s / steps);
      const hit = nearest(p.lng, p.lat, 1.2);
      if (hit < 0 || hit === prev) continue;
      if (cellLL(hit).iso !== a.iso) continue;
      idx.push(hit);
      prev = hit;
    }
    const edges: [number, number][] = [];
    for (let i = 1; i < idx.length; i++) edges.push([idx[i - 1]!, idx[i]!]);
    if (edges.length) corridors.push({ w: g, iso: a.iso, edges });
  }
}

const bestRail = new Map<string, number>();
corridors.forEach((c, i) => {
  const cur = bestRail.get(c.iso);
  if (cur === undefined || c.w > corridors[cur]!.w) bestRail.set(c.iso, i);
});
const railSet = new Set(bestRail.values());

function pack(list: Corridor[], kind: number): number[] {
  let max = 0;
  for (const c of list) if (c.w > max) max = c.w;
  const out: number[] = [];
  const seen = new Set<string>();
  for (const c of list) {
    const weight = Math.max(1, Math.round((1000 * c.w) / (max || 1)));
    for (const [a, b] of c.edges) {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(a, b, kind, weight);
    }
  }
  return out;
}

const road = pack(corridors.filter((_, i) => !railSet.has(i)), 1);
const rail = pack(corridors.filter((_, i) => railSet.has(i)), 2);

const airEdges: number[] = [];
const airArcs: number[] = [];
const airports = "/tmp/of-airports.dat";
const routes = "/tmp/of-routes.dat";
if (existsSync(airports) && existsSync(routes)) {
  const byIata = new Map<string, { lng: number; lat: number; cell: number }>();
  for (const line of readFileSync(airports, "utf8").split("\n")) {
    const f = splitCsv(line);
    const iata = f[4] ?? "";
    const lat = Number(f[6]);
    const lng = Number(f[7]);
    if (!iata || iata === "\\N" || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const cell = nearest(lng, lat, 1.6);
    if (cell < 0) continue;
    byIata.set(iata, { lng, lat, cell });
  }
  const count = new Map<string, { a: number; b: number; n: number; alng: number; alat: number; blng: number; blat: number }>();
  for (const line of readFileSync(routes, "utf8").split("\n")) {
    const f = line.split(",");
    const src = byIata.get(f[2] ?? "");
    const dst = byIata.get(f[4] ?? "");
    if (!src || !dst || src.cell === dst.cell) continue;
    if (cellLL(src.cell).iso === cellLL(dst.cell).iso) continue;
    const key = src.cell < dst.cell ? `${src.cell}:${dst.cell}` : `${dst.cell}:${src.cell}`;
    const row = count.get(key);
    if (row) row.n += 1;
    else {
      count.set(key, {
        a: Math.min(src.cell, dst.cell),
        b: Math.max(src.cell, dst.cell),
        n: 1,
        alng: src.cell < dst.cell ? src.lng : dst.lng,
        alat: src.cell < dst.cell ? src.lat : dst.lat,
        blng: src.cell < dst.cell ? dst.lng : src.lng,
        blat: src.cell < dst.cell ? dst.lat : src.lat,
      });
    }
  }
  const top = [...count.values()].sort((p, q) => q.n - p.n).slice(0, 220);
  const max = top[0]?.n ?? 1;
  for (const r of top) {
    const w = Math.max(1, Math.round((1000 * r.n) / max));
    airEdges.push(r.a, r.b, 3, w);
    airArcs.push(Math.round(r.alng * 100), Math.round(r.alat * 100), Math.round(r.blng * 100), Math.round(r.blat * 100), w);
  }
}

const work: number[] = [];
for (const c of cities) if (!work.includes(c.cell)) work.push(c.cell);

const out = { road, rail, air: airEdges, arcs: airArcs, work };
writeFileSync(root + "public/data/population/routes.json", JSON.stringify(out));
console.log(
  JSON.stringify({
    cities: cities.length,
    corridors: corridors.length,
    roadEdges: road.length / 4,
    railEdges: rail.length / 4,
    air: airEdges.length / 4,
    work: work.length,
  }),
);

function splitCsv(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') q = !q;
    else if (ch === "," && !q) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}
