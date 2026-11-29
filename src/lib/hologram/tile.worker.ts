/**
 * Worker: turns one OpenMapTiles z14 vector tile (OpenStreetMap data, served by OpenFreeMap) into
 * GPU-ready arrays: extruded building meshes with tagged hospitals, schools, stations and
 * airports, flat water / park / road geometry, and walking routes along the real street graph.
 *
 * Where a tile has far fewer footprints than its population density implies (OpenStreetMap is thin
 * in places), blocks are generated along the real streets from that density instead.
 *
 * Nothing here touches the DOM or GL. Typed arrays go back to the main thread by transfer.
 */

import Pbf from "pbf";
import { VectorTile } from "@mapbox/vector-tile";
import earcut from "earcut";

import { hash01, metresPerUnit } from "./geo";
import {
  B_STRIDE,
  FILL,
  KIND,
  LINE,
  R_STRIDE,
  TILE_EXTENT,
  type PlaceLabel,
  type PoiLabel,
  type TileMesh,
  type TileRequest,
  type WorkerReply,
} from "./types";

type Scope = {
  onmessage: ((e: MessageEvent<TileRequest>) => void) | null;
  postMessage(message: WorkerReply, transfer?: Transferable[]): void;
};
const scope = self as unknown as Scope;

/* ---- small growable typed arrays ---- */

class GrowI16 {
  a = new Int16Array(4096);
  n = 0;
  push(...v: number[]) {
    for (let i = 0; i < v.length; i++) {
      if (this.n === this.a.length) {
        const b = new Int16Array(this.a.length * 2);
        b.set(this.a);
        this.a = b;
      }
      this.a[this.n++] = v[i]!;
    }
  }
  done() {
    return this.a.slice(0, this.n);
  }
}
class GrowU32 {
  a = new Uint32Array(4096);
  n = 0;
  push(...v: number[]) {
    for (let i = 0; i < v.length; i++) {
      if (this.n === this.a.length) {
        const b = new Uint32Array(this.a.length * 2);
        b.set(this.a);
        this.a = b;
      }
      this.a[this.n++] = v[i]!;
    }
  }
  done() {
    return this.a.slice(0, this.n);
  }
}
class GrowF32 {
  a = new Float32Array(4096);
  n = 0;
  push(...v: number[]) {
    for (let i = 0; i < v.length; i++) {
      if (this.n === this.a.length) {
        const b = new Float32Array(this.a.length * 2);
        b.set(this.a);
        this.a = b;
      }
      this.a[this.n++] = v[i]!;
    }
  }
  done() {
    return this.a.slice(0, this.n);
  }
}

/* ---- tiles ---- */

const raw = new Map<string, Uint8Array>();
const RAW_CAP = 48;

async function loadBytes(url: string): Promise<Uint8Array> {
  const hit = raw.get(url);
  if (hit) {
    raw.delete(url);
    raw.set(url, hit);
    return hit;
  }
  let last: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url);
      if (res.status === 404 || res.status === 204) return new Uint8Array(0);
      if (!res.ok) throw new Error(`tile ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      raw.set(url, bytes);
      if (raw.size > RAW_CAP) raw.delete(raw.keys().next().value as string);
      return bytes;
    } catch (err) {
      last = err;
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  throw last instanceof Error ? last : new Error("tile fetch failed");
}

type Pt = { x: number; y: number };
type Ring = number[]; // flat x,y

function area2(r: Ring): number {
  let s = 0;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) s += r[j * 2]! * r[i * 2 + 1]! - r[i * 2]! * r[j * 2 + 1]!;
  return s; // positive = clockwise on screen (y down)
}

function reverseRing(r: Ring): Ring {
  const out: Ring = [];
  for (let i = r.length / 2 - 1; i >= 0; i--) out.push(r[i * 2]!, r[i * 2 + 1]!);
  return out;
}

function toRing(pts: Pt[]): Ring {
  const out: Ring = [];
  const n = pts.length;
  const closed = n > 1 && pts[0]!.x === pts[n - 1]!.x && pts[0]!.y === pts[n - 1]!.y;
  for (let i = 0; i < (closed ? n - 1 : n); i++) out.push(pts[i]!.x, pts[i]!.y);
  return out;
}

type Poly = { outer: Ring; holes: Ring[] };

/** Groups the rings of one feature into polygons: first ring's winding is the exterior winding. */
function polygonsOf(rings: Pt[][]): Poly[] {
  const polys: Poly[] = [];
  let cw: boolean | undefined;
  for (const pts of rings) {
    const r = toRing(pts);
    if (r.length < 6) continue;
    const a = area2(r);
    if (a === 0) continue;
    if (cw === undefined) cw = a > 0;
    if ((a > 0) === cw) {
      polys.push({ outer: a > 0 ? r : reverseRing(r), holes: [] });
    } else if (polys.length) {
      polys[polys.length - 1]!.holes.push(a < 0 ? r : reverseRing(r));
    }
  }
  return polys;
}

/** Douglas-Peucker on a closed ring. */
function simplifyRing(r: Ring, tol: number, minPts = 4): Ring {
  const n = r.length / 2;
  if (n <= minPts || tol <= 0) return r;
  // Split at the two farthest-apart points so the closed ring is two open lines.
  let a = 0;
  let b = 0;
  let best = -1;
  const step = Math.max(1, Math.floor(n / 24));
  for (let i = 0; i < n; i += step) {
    for (let j = i + 1; j < n; j += step) {
      const d = (r[i * 2]! - r[j * 2]!) ** 2 + (r[i * 2 + 1]! - r[j * 2 + 1]!) ** 2;
      if (d > best) {
        best = d;
        a = i;
        b = j;
      }
    }
  }
  const keep = new Uint8Array(n);
  keep[a] = 1;
  keep[b] = 1;
  const t2 = tol * tol;
  const dp = (lo: number, hi: number) => {
    // indices lo..hi along the ring, wrapping
    const stack: [number, number][] = [[lo, hi]];
    while (stack.length) {
      const [s, e] = stack.pop()!;
      const len = (e - s + n) % n;
      if (len < 2) continue;
      const ax = r[s * 2]!, ay = r[s * 2 + 1]!, bx = r[e * 2]!, by = r[e * 2 + 1]!;
      const dx = bx - ax, dy = by - ay;
      const l2 = dx * dx + dy * dy || 1e-9;
      let md = -1;
      let mi = -1;
      for (let k = 1; k < len; k++) {
        const i = (s + k) % n;
        const px = r[i * 2]!, py = r[i * 2 + 1]!;
        const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
        const d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
        if (d > md) {
          md = d;
          mi = i;
        }
      }
      if (md > t2 && mi >= 0) {
        keep[mi] = 1;
        stack.push([s, mi], [mi, e]);
      }
    }
  };
  dp(a, b);
  dp(b, a);
  const out: Ring = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(r[i * 2]!, r[i * 2 + 1]!);
  return out.length >= 6 ? out : r;
}

function pointInRing(x: number, y: number, r: Ring): boolean {
  let inside = false;
  const n = r.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2]!, yi = r[i * 2 + 1]!, xj = r[j * 2]!, yj = r[j * 2 + 1]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function bbox(r: Ring): [number, number, number, number] {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < r.length; i += 2) {
    const x = r[i]!, y = r[i + 1]!;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  return [x0, y0, x1, y1];
}

/* ---- building records ---- */

type Bld = {
  outer: Ring;
  holes: Ring[];
  h: number;
  minH: number;
  areaM2: number;
  cx: number;
  cy: number;
  radius: number;
  kind: number;
  name: string;
  synthetic: boolean;
};

const TAG_RANK: Record<number, number> = { 0: 0, 5: 0, 2: 1, 3: 2, 4: 3, 1: 4 };

function setKind(b: Bld, kind: number, name?: string) {
  if ((TAG_RANK[kind] ?? 0) >= (TAG_RANK[b.kind] ?? 0)) {
    b.kind = kind;
    if (name && !b.name) b.name = name;
  }
}

const label = (p: Record<string, unknown>): string => {
  const v = p.name_en ?? p.name_int ?? p.name;
  return typeof v === "string" ? v : "";
};

const WALK = new Set(["primary", "secondary", "tertiary", "minor", "service", "path", "track", "pedestrian"]);

function lineClass(cls: string): number {
  switch (cls) {
    case "motorway":
    case "trunk":
      return LINE.motorway;
    case "primary":
      return LINE.primary;
    case "secondary":
    case "tertiary":
      return LINE.secondary;
    case "minor":
    case "service":
      return LINE.minor;
    case "path":
    case "track":
    case "pedestrian":
      return LINE.path;
    case "rail":
    case "transit":
      return LINE.rail;
    default:
      return 0;
  }
}

/* ---- the tile ---- */

async function buildTile(req: TileRequest): Promise<TileMesh> {
  const url = req.template.replace("{z}", String(req.z)).replace("{x}", String(req.x)).replace("{y}", String(req.y));
  const bytes = await loadBytes(url);
  const mPerUnit = metresPerUnit(req.z, req.lat);
  const unitsPerM = 1 / mPerUnit;
  const tileKm2 = (mPerUnit * TILE_EXTENT) ** 2 / 1e6;
  const lod = req.lod;

  const vt = bytes.length ? new VectorTile(new Pbf(bytes)) : null;

  /* -- ground: water, parks, grounds, aprons -- */
  const gVerts = new GrowI16();
  const gFill = new GrowU32();
  const lVerts = new GrowI16();
  let gCount = 0;

  const waterPolys: { ring: Ring; box: [number, number, number, number] }[] = [];

  const addFill = (poly: Poly, cls: number, simplifyTol: number) => {
    const outer = simplifyTol ? simplifyRing(poly.outer, simplifyTol) : poly.outer;
    const flat: number[] = [...outer];
    const holeIdx: number[] = [];
    if (lod === 0) {
      for (const h of poly.holes) {
        holeIdx.push(flat.length / 2);
        flat.push(...(simplifyTol ? simplifyRing(h, simplifyTol) : h));
      }
    }
    const tris = earcut(flat, holeIdx.length ? holeIdx : undefined, 2);
    if (!tris.length) return;
    const base = gCount;
    for (let i = 0; i < flat.length; i += 2) {
      gVerts.push(flat[i]!, flat[i + 1]!, cls, 0);
      gCount++;
    }
    for (const t of tris) gFill.push(base + t);
  };

  const onEdge = (x0: number, y0: number, x1: number, y1: number) =>
    (x0 <= -60 && x1 <= -60) ||
    (x0 >= TILE_EXTENT + 60 && x1 >= TILE_EXTENT + 60) ||
    (y0 <= -60 && y1 <= -60) ||
    (y0 >= TILE_EXTENT + 60 && y1 >= TILE_EXTENT + 60);

  const addLine = (pts: Pt[], cls: number) => {
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i]!, b = pts[i + 1]!;
      lVerts.push(a.x, a.y, cls, 0, b.x, b.y, cls, 0);
    }
  };

  const addRingOutline = (r: Ring, cls: number) => {
    const n = r.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x0 = r[i * 2]!, y0 = r[i * 2 + 1]!, x1 = r[j * 2]!, y1 = r[j * 2 + 1]!;
      if (onEdge(x0, y0, x1, y1)) continue;
      lVerts.push(x0, y0, cls, 0, x1, y1, cls, 0);
    }
  };

  const campusPolys: { ring: Ring; box: [number, number, number, number]; kind: number }[] = [];
  const apronPolys: { ring: Ring; box: [number, number, number, number] }[] = [];
  const pois: PoiLabel[] = [];
  const places: PlaceLabel[] = [];
  const airportPts: { x: number; y: number }[] = [];
  const roads: { pts: Pt[]; cls: number; name: string }[] = [];

  const simpTol = lod === 0 ? 1.2 : lod === 1 ? 2.5 : 5;

  if (vt) {
    const water = vt.layers.water;
    for (let i = 0; water && i < water.length; i++) {
      const f = water.feature(i);
      if (f.type !== 3 || f.properties.class === "swimming_pool") continue;
      for (const poly of polygonsOf(f.loadGeometry())) {
        addFill(poly, FILL.water, simpTol);
        waterPolys.push({ ring: poly.outer, box: bbox(poly.outer) });
        addRingOutline(simplifyRing(poly.outer, simpTol), LINE.shore);
      }
    }
    const waterway = vt.layers.waterway;
    for (let i = 0; waterway && lod < 2 && i < waterway.length; i++) {
      const f = waterway.feature(i);
      if (f.properties.brunnel === "tunnel" || f.type !== 2) continue;
      const c = String(f.properties.class);
      if (c === "drain" || c === "ditch") continue;
      for (const l of f.loadGeometry()) addLine(l, LINE.waterway);
    }
    const park = vt.layers.park;
    for (let i = 0; park && i < park.length; i++) {
      const f = park.feature(i);
      if (f.type !== 3) continue;
      for (const poly of polygonsOf(f.loadGeometry())) addFill(poly, FILL.park, simpTol * 1.5);
    }
    const cover = vt.layers.landcover;
    for (let i = 0; cover && lod === 0 && i < cover.length; i++) {
      const f = cover.feature(i);
      const c = String(f.properties.class);
      if (f.type !== 3 || (c !== "wood" && c !== "grass" && c !== "wetland")) continue;
      for (const poly of polygonsOf(f.loadGeometry())) {
        if (Math.abs(area2(poly.outer)) < 1800) continue;
        addFill(poly, FILL.park, simpTol * 2);
      }
    }
    const landuse = vt.layers.landuse;
    for (let i = 0; landuse && i < landuse.length; i++) {
      const f = landuse.feature(i);
      const c = String(f.properties.class);
      const kind =
        c === "hospital"
          ? KIND.hospital
          : c === "school" || c === "college" || c === "university" || c === "kindergarten"
            ? KIND.school
            : 0;
      if (!kind || f.type !== 3) continue;
      for (const poly of polygonsOf(f.loadGeometry())) {
        addFill(poly, FILL.campus, simpTol * 1.5);
        campusPolys.push({ ring: poly.outer, box: bbox(poly.outer), kind });
      }
    }
    const aeroway = vt.layers.aeroway;
    for (let i = 0; aeroway && i < aeroway.length; i++) {
      const f = aeroway.feature(i);
      const c = String(f.properties.class);
      if (f.type === 3 && c === "apron") {
        for (const poly of polygonsOf(f.loadGeometry())) {
          addFill(poly, FILL.apron, simpTol * 2);
          apronPolys.push({ ring: poly.outer, box: bbox(poly.outer) });
        }
      } else if (f.type === 2 && (c === "runway" || c === "taxiway")) {
        for (const l of f.loadGeometry()) addLine(l, LINE.runway);
      } else if (f.type === 3 && (c === "runway" || c === "taxiway")) {
        for (const poly of polygonsOf(f.loadGeometry())) addRingOutline(poly.outer, LINE.runway);
      }
    }
    const aero = vt.layers.aerodrome_label;
    for (let i = 0; aero && i < aero.length; i++) {
      const f = aero.feature(i);
      const g = f.loadGeometry()[0]?.[0];
      if (!g) continue;
      airportPts.push({ x: g.x, y: g.y });
      pois.push({ kind: KIND.airport, name: label(f.properties) || String(f.properties.iata ?? "Airport"), x: g.x, y: g.y });
    }

    const tr = vt.layers.transportation;
    for (let i = 0; tr && i < tr.length; i++) {
      const f = tr.feature(i);
      if (f.type !== 2) continue;
      const brunnel = f.properties.brunnel;
      if (brunnel === "tunnel") continue;
      const cn = String(f.properties.class);
      if (cn.endsWith("_construction") || cn === "ferry" || cn === "pier") continue;
      const cls = lineClass(cn);
      if (!cls) continue;
      if (lod >= 1 && (cls === LINE.path || (cls === LINE.minor && cn === "service"))) continue;
      if (lod >= 2 && cls === LINE.minor) continue;
      for (const l of f.loadGeometry()) {
        addLine(l, cls);
        if (WALK.has(cn) && l.length > 1) roads.push({ pts: l, cls, name: cn });
      }
    }

    const place = vt.layers.place;
    for (let i = 0; place && i < place.length; i++) {
      const f = place.feature(i);
      const c = String(f.properties.class);
      if (!["suburb", "neighbourhood", "quarter", "city", "town"].includes(c)) continue;
      const g = f.loadGeometry()[0]?.[0];
      const nm = label(f.properties);
      if (!g || !nm || g.x < 0 || g.x > TILE_EXTENT || g.y < 0 || g.y > TILE_EXTENT) continue;
      places.push({ name: nm, x: g.x, y: g.y, cls: c });
    }
  }

  /* -- buildings -- */
  const blds: Bld[] = [];
  const poiPts: { x: number; y: number; kind: number; name: string }[] = [];
  if (vt) {
    const poi = vt.layers.poi;
    for (let i = 0; poi && i < poi.length; i++) {
      const f = poi.feature(i);
      const c = String(f.properties.class);
      const s = String(f.properties.subclass);
      let kind = 0;
      if (c === "hospital" && s === "hospital") kind = KIND.hospital;
      else if (c === "school" || c === "college" || c === "university" || c === "kindergarten") kind = KIND.school;
      else if (c === "railway" && (s === "station" || s === "halt")) kind = KIND.station;
      if (!kind) continue;
      const g = f.loadGeometry()[0]?.[0];
      if (!g || g.x < -64 || g.x > TILE_EXTENT + 64 || g.y < -64 || g.y > TILE_EXTENT + 64) continue;
      poiPts.push({ x: g.x, y: g.y, kind, name: label(f.properties) });
    }

    const bl = vt.layers.building;
    for (let i = 0; bl && i < bl.length; i++) {
      const f = bl.feature(i);
      if (f.type !== 3) continue;
      const h0 = Number(f.properties.render_height ?? 0);
      const minH = Math.max(0, Number(f.properties.render_min_height ?? 0));
      const h = Math.min(900, Math.max(3, h0 || 0));
      if (minH >= h) continue;
      for (const poly of polygonsOf(f.loadGeometry())) {
        const a = area2(poly.outer) / 2;
        const areaM2 = a * mPerUnit * mPerUnit;
        if (areaM2 < 6) continue;
        // centroid of the outer ring
        let cx = 0, cy = 0, sa = 0;
        const n = poly.outer.length / 2;
        for (let k = 0, j = n - 1; k < n; j = k++) {
          const xj = poly.outer[j * 2]!, yj = poly.outer[j * 2 + 1]!, xk = poly.outer[k * 2]!, yk = poly.outer[k * 2 + 1]!;
          const cr = xj * yk - xk * yj;
          sa += cr;
          cx += (xj + xk) * cr;
          cy += (yj + yk) * cr;
        }
        if (sa === 0) continue;
        cx /= 3 * sa;
        cy /= 3 * sa;
        let radius = 0;
        for (let k = 0; k < n; k++) radius = Math.max(radius, Math.hypot(poly.outer[k * 2]! - cx, poly.outer[k * 2 + 1]! - cy));
        blds.push({
          outer: poly.outer,
          holes: poly.holes,
          h,
          minH,
          areaM2,
          cx,
          cy,
          radius,
          kind: KIND.building,
          name: "",
          synthetic: false,
        });
      }
    }
  }
  const realBuildings = blds.length;

  /* -- tagging: hospitals, schools, stations, airports -- */
  const CELL = 128;
  const grid = new Map<number, number[]>();
  const cellOf = (x: number, y: number) => Math.floor((x + 256) / CELL) * 64 + Math.floor((y + 256) / CELL);
  blds.forEach((b, i) => {
    const key = cellOf(b.cx, b.cy);
    let l = grid.get(key);
    if (!l) grid.set(key, (l = []));
    l.push(i);
  });
  const near = (x: number, y: number, r: number, fn: (b: Bld) => void) => {
    const c0 = Math.floor((x - r + 256) / CELL), c1 = Math.floor((x + r + 256) / CELL);
    const d0 = Math.floor((y - r + 256) / CELL), d1 = Math.floor((y + r + 256) / CELL);
    for (let cx = c0; cx <= c1; cx++)
      for (let cy = d0; cy <= d1; cy++) {
        const l = grid.get(cx * 64 + cy);
        if (l) for (const i of l) fn(blds[i]!);
      }
  };

  for (const p of poiPts) {
    let hit: Bld | null = null;
    near(p.x, p.y, 8, (b) => {
      if (!hit && Math.abs(b.cx - p.x) <= b.radius + 2 && Math.abs(b.cy - p.y) <= b.radius + 2 && pointInRing(p.x, p.y, b.outer)) hit = b;
    });
    if (!hit) {
      let bestD = 28 * unitsPerM;
      near(p.x, p.y, bestD, (b) => {
        const d = Math.hypot(b.cx - p.x, b.cy - p.y) - b.radius * 0.6;
        if (d < bestD) {
          bestD = d;
          hit = b;
        }
      });
    }
    const target = hit as Bld | null;
    if (target) setKind(target, p.kind, p.name);
    if (p.kind !== KIND.school || p.name) pois.push({ kind: p.kind, name: p.name, x: target ? target.cx : p.x, y: target ? target.cy : p.y });
  }
  for (const c of campusPolys) {
    for (const b of blds) {
      if (b.kind !== 0 || b.areaM2 < 150) continue;
      if (b.cx < c.box[0] || b.cx > c.box[2] || b.cy < c.box[1] || b.cy > c.box[3]) continue;
      if (pointInRing(b.cx, b.cy, c.ring)) setKind(b, c.kind);
    }
  }
  for (const b of blds) {
    if (b.kind !== 0 || b.areaM2 < 800) continue;
    let air = false;
    for (const a of airportPts) if (Math.hypot(a.x - b.cx, a.y - b.cy) * mPerUnit < 700) air = true;
    if (!air) {
      for (const ap of apronPolys) {
        const m = 70 * unitsPerM;
        if (b.cx < ap.box[0] - m || b.cx > ap.box[2] + m || b.cy < ap.box[1] - m || b.cy > ap.box[3] + m) continue;
        air = true;
        break;
      }
    }
    if (air) setKind(b, KIND.airport);
  }

  /* -- generated blocks where OpenStreetMap is thin -- */
  const expected = (req.density * tileKm2) / 8;
  if (lod < 2 && expected >= 40 && realBuildings < expected * 0.35) {
    const want = Math.min(lod === 0 ? 3600 : 1000, Math.round(expected * 0.8 - realBuildings));
    const GC = 6;
    const gw = Math.ceil((TILE_EXTENT + 128) / (GC * unitsPerM));
    const occ = new Uint8Array(gw * gw);
    const cell = (x: number, y: number) => {
      const cx = Math.floor((x + 64) / (GC * unitsPerM));
      const cy = Math.floor((y + 64) / (GC * unitsPerM));
      return cx < 0 || cy < 0 || cx >= gw || cy >= gw ? -1 : cy * gw + cx;
    };
    const mark = (x0: number, y0: number, x1: number, y1: number, pad: number, v: number) => {
      const step = (GC * unitsPerM) / 2;
      const len = Math.hypot(x1 - x0, y1 - y0);
      const n = Math.max(1, Math.ceil(len / step));
      const r = Math.ceil(pad / (GC * unitsPerM));
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
        const c = cell(x, y);
        if (c < 0) continue;
        const cx = c % gw, cy = (c / gw) | 0;
        for (let dx = -r; dx <= r; dx++)
          for (let dy = -r; dy <= r; dy++) {
            const xx = cx + dx, yy = cy + dy;
            if (xx >= 0 && yy >= 0 && xx < gw && yy < gw) occ[yy * gw + xx] = Math.max(occ[yy * gw + xx]!, v);
          }
      }
    };
    for (const b of blds) {
      const bb = bbox(b.outer);
      for (let x = bb[0]; x <= bb[2]; x += GC * unitsPerM * 0.8)
        for (let y = bb[1]; y <= bb[3]; y += GC * unitsPerM * 0.8) {
          const c = cell(x, y);
          if (c >= 0) occ[c] = 2;
        }
    }
    const halfW: Record<number, number> = { 1: 14, 2: 8, 3: 6, 4: 4, 5: 1.5 };
    for (const r of roads) {
      if (r.cls === LINE.path) continue;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        mark(r.pts[i]!.x, r.pts[i]!.y, r.pts[i + 1]!.x, r.pts[i + 1]!.y, (halfW[r.cls] ?? 4) * unitsPerM, 1);
      }
    }
    const inWater = (x: number, y: number) => {
      for (const w of waterPolys) {
        if (x < w.box[0] || x > w.box[2] || y < w.box[1] || y > w.box[3]) continue;
        if (pointInRing(x, y, w.ring)) return true;
      }
      return false;
    };
    const dens = req.density;
    let made = 0;
    let seed = req.x * 73856093 ^ req.y * 19349663 ^ 0x1234;
    const rnd = () => hash01((seed = (seed + 0x6d2b79f5) | 0));
    outer: for (const r of roads) {
      // Nobody builds a block straight onto a motorway or a footpath.
      if (r.cls === LINE.path || r.cls === LINE.motorway) continue;
      const hw = (halfW[r.cls] ?? 4) + 6;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i]!, b = r.pts[i + 1]!;
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 4 * unitsPerM) continue;
        const tx = (b.x - a.x) / len, ty = (b.y - a.y) / len;
        const nx = -ty, ny = tx;
        for (let s = rnd() * 20 * unitsPerM; s < len; s += (24 + rnd() * 18) * unitsPerM) {
          for (const side of [-1, 1]) {
            if (made >= want) break outer;
            if (rnd() > 0.82) continue;
            const w = (11 + rnd() * 17) * unitsPerM; // along the street
            const d = (9 + rnd() * 13) * unitsPerM; // away from it
            const off = (hw + rnd() * 3) * unitsPerM + d / 2;
            const cx = a.x + tx * s + nx * off * side, cy = a.y + ty * s + ny * off * side;
            if (cx < -32 || cx > TILE_EXTENT + 32 || cy < -32 || cy > TILE_EXTENT + 32) continue;
            const hx = tx * w / 2, hy = ty * w / 2, kx = nx * d / 2, ky = ny * d / 2;
            const corners: [number, number][] = [
              [cx - hx - kx, cy - hy - ky],
              [cx + hx - kx, cy + hy - ky],
              [cx + hx + kx, cy + hy + ky],
              [cx - hx + kx, cy - hy + ky],
            ];
            let ok = true;
            for (const [px, py] of [[cx, cy], ...corners] as [number, number][]) {
              const c = cell(px, py);
              if (c < 0 || occ[c]) {
                ok = false;
                break;
              }
            }
            if (!ok || inWater(cx, cy)) continue;
            // Taller where people are denser, with a few towers in the dense core.
            const floors = Math.max(1, Math.round((1 + dens / 1500) * (0.5 + rnd() * 1.1) + (dens > 5000 && rnd() > 0.93 ? 8 : 0)));
            const flat: Ring = [];
            for (const [px, py] of corners) flat.push(Math.round(px), Math.round(py));
            if (area2(flat) < 0) {
              const rv = reverseRing(flat);
              flat.length = 0;
              flat.push(...rv);
            }
            blds.push({
              outer: flat,
              holes: [],
              h: Math.min(120, 3.2 * floors),
              minH: 0,
              areaM2: w * d * mPerUnit * mPerUnit,
              cx,
              cy,
              radius: Math.hypot(w, d) / 2,
              kind: KIND.generated,
              name: "",
              synthetic: true,
            });
            made++;
            for (const [px, py] of [[cx, cy], ...corners] as [number, number][]) {
              const c = cell(px, py);
              if (c >= 0) occ[c] = 2;
            }
          }
        }
      }
    }
  }

  /* -- mesh -- */
  const keepB = (b: Bld) => {
    if (b.kind !== KIND.building && b.kind !== KIND.generated) return true;
    if (lod === 0) return true;
    if (lod === 1) return b.areaM2 >= 80 || b.h >= 12;
    return b.areaM2 >= 400 || b.h >= 25;
  };
  const bVerts = new GrowI16();
  const bIds = new GrowF32();
  const bFill = new GrowU32();
  const bWire = new GrowU32();
  const bInfo = new GrowF32();
  const bRing = new GrowI16();
  const bRingOff = new GrowU32();
  const names: string[] = [];
  const nameIdx = new Map<string, number>();
  const kept: Bld[] = [];
  let vcount = 0;

  const pushV = (x: number, y: number, z16: number, nk: number, id: number) => {
    bVerts.push(x, y, z16, nk);
    bIds.push(id);
    return vcount++;
  };
  const normalIdx = (nx: number, ny: number) => {
    const ang = Math.atan2(ny, nx);
    return Math.round((((ang + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 62) % 62;
  };

  for (const b of blds) {
    if (!keepB(b)) continue;
    const local = kept.length;
    kept.push(b);
    const id = req.idBase + local;
    const top = Math.min(32000, Math.round(b.h * 16));
    const bot = Math.round(b.minH * 16);
    const kindBase = b.kind * 64;

    let outer = b.outer;
    let holes = lod === 0 ? b.holes : [];
    if (lod === 2) {
      const bb = bbox(outer);
      outer = [bb[0], bb[1], bb[2], bb[1], bb[2], bb[3], bb[0], bb[3]];
      holes = [];
    } else {
      outer = simplifyRing(outer, lod === 0 ? 0.9 : 2.2);
      if (outer.length / 2 > 48) outer = simplifyRing(outer, 3);
      holes = holes.map((h) => simplifyRing(h, 1.5)).filter((h) => h.length >= 6 && h.length / 2 <= 24).slice(0, 4);
    }

    // Roof
    const roofBase = vcount;
    const flat: number[] = [];
    const holeIdx: number[] = [];
    const rings: Ring[] = [outer, ...holes];
    for (let r = 0; r < rings.length; r++) {
      if (r > 0) holeIdx.push(flat.length / 2);
      flat.push(...rings[r]!);
    }
    for (let i = 0; i < flat.length; i += 2) pushV(flat[i]!, flat[i + 1]!, top, kindBase + 62, id);
    const tris = earcut(flat, holeIdx.length ? holeIdx : undefined, 2);
    for (const t of tris) bFill.push(roofBase + t);

    // Roof outline, then walls.
    let ringStart = roofBase;
    const small = b.areaM2 < 40;
    for (const r of rings) {
      const n = r.length / 2;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        bWire.push(ringStart + i, ringStart + j);
      }
      ringStart += n;
    }
    for (const r of rings) {
      const n = r.length / 2;
      let prevDx = 0, prevDy = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x0 = r[i * 2]!, y0 = r[i * 2 + 1]!, x1 = r[j * 2]!, y1 = r[j * 2 + 1]!;
        const dx = x1 - x0, dy = y1 - y0;
        const len = Math.hypot(dx, dy);
        if (len < 1e-6) continue;
        const nk = kindBase + normalIdx(dy / len, -dx / len);
        const v0 = pushV(x0, y0, bot, nk, id);
        const v1 = pushV(x1, y1, bot, nk, id);
        const v2 = pushV(x1, y1, top, nk, id);
        const v3 = pushV(x0, y0, top, nk, id);
        bFill.push(v0, v1, v2, v0, v2, v3);
        if (!small) {
          if (b.minH === 0) bWire.push(v0, v1);
          // Vertical edge at real corners only: a curved wall would be a comb.
          const cosT = (prevDx * dx + prevDy * dy) / ((Math.hypot(prevDx, prevDy) || 1) * len);
          if (i === 0 || cosT < 0.9) bWire.push(v0, v3);
        }
        prevDx = dx;
        prevDy = dy;
      }
    }

    let ni = -1;
    if (b.name) {
      ni = nameIdx.get(b.name) ?? -1;
      if (ni < 0) {
        ni = names.length;
        names.push(b.name);
        nameIdx.set(b.name, ni);
      }
    }
    bInfo.push(id, b.kind, b.h, b.minH, b.areaM2, b.cx, b.cy, b.radius, ni);
    bRingOff.push(bRing.n / 2);
    for (const v of b.outer.length / 2 > 64 ? simplifyRing(b.outer, 2.5) : b.outer) bRing.push(v);
  }
  bRingOff.push(bRing.n / 2);

  /* -- walking routes along the real street graph -- */
  const routePts = new GrowI16();
  const routeOff = new GrowU32();
  const routeMeta = new GrowF32();
  let routeCount = 0;
  if (req.routes > 0 && lod === 0 && roads.length && kept.length > 12) {
    routeOff.push(0);
    const key = (x: number, y: number) => (x + 128) * 6000 + (y + 128);
    const nodeId = new Map<number, number>();
    const nx: number[] = [];
    const ny: number[] = [];
    const edgesA: number[] = [];
    const edgesB: number[] = [];
    const getNode = (x: number, y: number) => {
      const k = key(x, y);
      let id = nodeId.get(k);
      if (id === undefined) {
        id = nx.length;
        nodeId.set(k, id);
        nx.push(x);
        ny.push(y);
      }
      return id;
    };
    for (const r of roads) {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = getNode(r.pts[i]!.x, r.pts[i]!.y);
        const b = getNode(r.pts[i + 1]!.x, r.pts[i + 1]!.y);
        if (a !== b) {
          edgesA.push(a);
          edgesB.push(b);
        }
      }
    }
    const N = nx.length;
    const deg = new Uint32Array(N + 1);
    for (let i = 0; i < edgesA.length; i++) {
      deg[edgesA[i]! + 1]!++;
      deg[edgesB[i]! + 1]!++;
    }
    for (let i = 0; i < N; i++) deg[i + 1]! += deg[i]!;
    const adj = new Uint32Array(deg[N]!);
    const fill = deg.slice(0, N);
    for (let i = 0; i < edgesA.length; i++) {
      adj[fill[edgesA[i]!]!++] = edgesB[i]!;
      adj[fill[edgesB[i]!]!++] = edgesA[i]!;
    }
    // Spatial hash of nodes for snapping buildings to the street.
    const NC = 96;
    const nGrid = new Map<number, number[]>();
    for (let i = 0; i < N; i++) {
      const k = Math.floor((nx[i]! + 256) / NC) * 128 + Math.floor((ny[i]! + 256) / NC);
      let l = nGrid.get(k);
      if (!l) nGrid.set(k, (l = []));
      l.push(i);
    }
    // A door on the outside of the wall, facing the street. People start and stop here,
    // never at the centre of the footprint.
    const door = (b: Bld, sx: number, sy: number) => {
      const ring = b.outer;
      const n = ring.length / 2;
      if (n < 3) return null;
      let bestX = b.cx;
      let bestY = b.cy;
      let bestD = Infinity;
      for (let i = 0; i < n; i++) {
        const x0 = ring[i * 2]!;
        const y0 = ring[i * 2 + 1]!;
        const x1 = ring[((i + 1) % n) * 2]!;
        const y1 = ring[((i + 1) % n) * 2 + 1]!;
        const dx = x1 - x0;
        const dy = y1 - y0;
        const len2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((sx - x0) * dx + (sy - y0) * dy) / len2));
        const x = x0 + dx * t;
        const y = y0 + dy * t;
        const d = (x - sx) ** 2 + (y - sy) ** 2;
        if (d < bestD) {
          bestD = d;
          bestX = x;
          bestY = y;
        }
      }
      let vx = sx - bestX;
      let vy = sy - bestY;
      if (pointInRing(sx, sy, ring)) {
        vx = bestX - b.cx;
        vy = bestY - b.cy;
      }
      const hyp = Math.hypot(vx, vy) || 1;
      const step = 3.4 * unitsPerM;
      return { x: bestX + (vx / hyp) * step, y: bestY + (vy / hyp) * step };
    };
    const snap = (x: number, y: number, maxM: number) => {
      let best = -1;
      let bd = (maxM * unitsPerM) ** 2;
      const cx = Math.floor((x + 256) / NC), cy = Math.floor((y + 256) / NC);
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const l = nGrid.get((cx + dx) * 128 + (cy + dy));
          if (!l) continue;
          for (const i of l) {
            const d = (nx[i]! - x) ** 2 + (ny[i]! - y) ** 2;
            if (d < bd) {
              bd = d;
              best = i;
            }
          }
        }
      return best;
    };

    // Where people go: schools, hospitals, stations and big blocks pull harder than a house.
    const weightOf = (b: Bld) => {
      switch (b.kind) {
        case KIND.school:
          return 6;
        case KIND.hospital:
          return 5;
        case KIND.station:
        case KIND.airport:
          return 5;
        default:
          if (b.h >= 25 && b.areaM2 >= 300) return 3;
          if (b.areaM2 >= 1500 && b.h < 20) return 2;
          return 0.12;
      }
    };
    const homes: number[] = [];
    const dests: number[] = [];
    const cum: number[] = [];
    let acc = 0;
    kept.forEach((b, i) => {
      if (b.h <= 40 && b.areaM2 >= 40 && b.areaM2 <= 2500 && (b.kind === 0 || b.kind === 5)) homes.push(i);
      acc += weightOf(b);
      dests.push(i);
      cum.push(acc);
    });
    let rs = req.x * 2654435761 ^ req.y * 40503 ^ 0xbeef;
    const rr = () => hash01((rs = (rs + 0x9e3779b9) | 0));

    // A* over the street graph.
    const g = new Float64Array(N);
    const from = new Int32Array(N);
    const stamp = new Uint32Array(N);
    let run = 0;
    const route = (s: number, t: number, limit: number): number[] | null => {
      run++;
      const heap: [number, number][] = [];
      const push = (f: number, v: number) => {
        heap.push([f, v]);
        let i = heap.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p]![0] <= heap[i]![0]) break;
          [heap[p], heap[i]] = [heap[i]!, heap[p]!];
          i = p;
        }
      };
      const pop = () => {
        const top = heap[0]!;
        const last = heap.pop()!;
        if (heap.length) {
          heap[0] = last;
          let i = 0;
          for (;;) {
            const l = i * 2 + 1, r = l + 1;
            let m = i;
            if (l < heap.length && heap[l]![0] < heap[m]![0]) m = l;
            if (r < heap.length && heap[r]![0] < heap[m]![0]) m = r;
            if (m === i) break;
            [heap[m], heap[i]] = [heap[i]!, heap[m]!];
            i = m;
          }
        }
        return top;
      };
      const h = (v: number) => Math.hypot(nx[v]! - nx[t]!, ny[v]! - ny[t]!);
      stamp[s] = run;
      g[s] = 0;
      from[s] = -1;
      push(h(s), s);
      let pops = 0;
      while (heap.length && pops++ < limit) {
        const [, v] = pop();
        if (v === t) {
          const path: number[] = [];
          for (let c = t; c >= 0; c = from[c]!) path.push(c);
          return path.reverse();
        }
        for (let e = deg[v]!; e < deg[v + 1]!; e++) {
          const w = adj[e]!;
          const nd = g[v]! + Math.hypot(nx[v]! - nx[w]!, ny[v]! - ny[w]!);
          if (stamp[w] !== run || nd < g[w]!) {
            stamp[w] = run;
            g[w] = nd;
            from[w] = v;
            push(nd + h(w), w);
          }
        }
      }
      return null;
    };

    const tries = req.routes * 4;
    for (let t = 0; t < tries && routeCount < req.routes && homes.length; t++) {
      const hi = homes[Math.floor(rr() * homes.length)]!;
      const home = kept[hi]!;
      // Weighted pick of a destination that is a walk away.
      let di = -1;
      for (let k = 0; k < 6 && di < 0; k++) {
        const pick = rr() * acc;
        let lo = 0, hiI = cum.length - 1;
        while (lo < hiI) {
          const mid = (lo + hiI) >> 1;
          if (cum[mid]! < pick) lo = mid + 1;
          else hiI = mid;
        }
        const cand = dests[lo]!;
        const d = Math.hypot(kept[cand]!.cx - home.cx, kept[cand]!.cy - home.cy) * mPerUnit;
        if (cand !== hi && d > 120 && d < 1100) di = cand;
      }
      if (di < 0) continue;
      const dest = kept[di]!;
      const s = snap(home.cx, home.cy, 55);
      const e = snap(dest.cx, dest.cy, 55);
      if (s < 0 || e < 0 || s === e) continue;
      const path = route(s, e, 5000);
      if (!path || path.length < 2) continue;
      const homeDoor = door(home, nx[s]!, ny[s]!);
      const destDoor = door(dest, nx[e]!, ny[e]!);
      if (!homeDoor || !destDoor) continue;
      // A long chord from the door to the kerb means the link cuts across a block. Drop it.
      const approach = (px: number, py: number, nid: number) =>
        Math.hypot(px - nx[nid]!, py - ny[nid]!) * mPerUnit;
      if (approach(homeDoor.x, homeDoor.y, s) > 42 || approach(destDoor.x, destDoor.y, e) > 42) continue;
      let metres = approach(homeDoor.x, homeDoor.y, path[0]!);
      for (let i = 1; i < path.length; i++) metres += Math.hypot(nx[path[i]!]! - nx[path[i - 1]!]!, ny[path[i]!]! - ny[path[i - 1]!]!) * mPerUnit;
      metres += approach(destDoor.x, destDoor.y, path[path.length - 1]!);
      if (metres < 80 || metres > 1900) continue;
      routePts.push(Math.round(homeDoor.x), Math.round(homeDoor.y));
      for (const v of path) routePts.push(nx[v]!, ny[v]!);
      routePts.push(Math.round(destDoor.x), Math.round(destDoor.y));
      routeOff.push(routePts.n / 2);
      routeMeta.push(hi, di, metres, dest.kind);
      routeCount++;
    }
    if (routeCount === 0) routeOff.n = 0;
  }
  if (routeOff.n === 0) routeOff.push(0);

  void B_STRIDE;
  void R_STRIDE;

  return {
    key: `${req.z}/${req.x}/${req.y}`,
    z: req.z,
    x: req.x,
    y: req.y,
    lod,
    empty: kept.length === 0 && gCount === 0 && lVerts.n === 0,
    realBuildings,
    generated: kept.filter((b) => b.synthetic).length,
    bVerts: bVerts.done(),
    bIds: bIds.done(),
    bFill: bFill.done(),
    bWire: bWire.done(),
    bCount: kept.length,
    bInfo: bInfo.done(),
    bRing: bRing.done(),
    bRingOff: bRingOff.done(),
    names,
    gVerts: gVerts.done(),
    gFill: gFill.done(),
    lVerts: lVerts.done(),
    pois,
    places,
    routePts: routePts.done(),
    routeOff: routeOff.done(),
    routeMeta: routeMeta.done(),
  };
}

scope.onmessage = async (event) => {
  const req = event.data;
  try {
    const mesh = await buildTile(req);
    const transfer: Transferable[] = [
      mesh.bVerts.buffer,
      mesh.bIds.buffer,
      mesh.bFill.buffer,
      mesh.bWire.buffer,
      mesh.bInfo.buffer,
      mesh.bRing.buffer,
      mesh.bRingOff.buffer,
      mesh.gVerts.buffer,
      mesh.gFill.buffer,
      mesh.lVerts.buffer,
      mesh.routePts.buffer,
      mesh.routeOff.buffer,
      mesh.routeMeta.buffer,
    ];
    scope.postMessage({ type: "tile", id: req.id, mesh }, transfer);
  } catch (err) {
    scope.postMessage({ type: "error", id: req.id, message: String(err) });
  }
};
