/**
 * Population dots. One dot stands for N people, N coming from the camera band.
 * Placement is the gridded file (cities dense, ocean empty). The infection
 * sim runs in a worker; this file only interpolates and draws.
 *
 * Drawing fades out as the hologram city takes over, so the two people-layers
 * do not sit on top of each other.
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";

import { PEOPLE_PER_DOT, type BandId } from "@/lib/camera/rig";
import { allocateDots, represent } from "@/lib/population/counts";
import { PALETTES, getPrefs, hexToRgb, subscribePrefs, type InfectionStateId } from "@/lib/ui/prefs";
import type { MapCamera } from "./map-camera";

const MAX_DRAWN = 200_000;
const SLICE = 12_000;

/** [lng100, lat100, pop, iso, parentLng100, parentLat100, span100] */
type Grid = { iso: string[]; cells: number[][] };
type Arrival = { id: string; lng: number; lat: number; people: number };

type Drive = {
  hour: number;
  weekend: boolean;
  schoolClosed: boolean;
  severity: number;
  mobility: number;
  arrivals: Arrival[];
};

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 a_pos;
layout(location=1) in vec2 a_parent;
layout(location=2) in float a_state;
layout(location=3) in float a_hash;
uniform mat4 u_mvp;
uniform float u_age;
uniform float u_zoom;
out float v_state;
out float v_grain;
void main() {
  float settle = smoothstep(0.0, 0.3, u_age);
  vec2 p = mix(a_parent, a_pos, settle);
  gl_Position = u_mvp * vec4(p, 0.0, 1.0);
  // Country altitude is a glow. Closer in, the same marks tighten into people.
  float mist = 1.0 - smoothstep(4.6, 7.6, u_zoom);
  float crisp = clamp(1.55 + u_zoom * 0.26, 1.55, 5.2);
  float glow = 10.5 * (0.74 + 0.52 * a_hash);
  gl_PointSize = mix(crisp, glow, mist) * (0.84 + 0.16 * settle);
  v_state = a_state;
  v_grain = a_hash;
}`;

const FS = `#version 300 es
precision highp float;
in float v_state;
in float v_grain;
uniform float u_alpha;
uniform float u_ink;
uniform float u_zoom;
uniform vec3 u_col[5];
out vec4 o;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  if (r > 0.5) discard;
  float mist = 1.0 - smoothstep(4.6, 7.6, u_zoom);
  float body = smoothstep(0.50, 0.08, r);
  float core = smoothstep(0.18, 0.0, r);
  float crisp = mix(body * 0.55, body, core);
  // A wide falloff, so neighbouring marks read as one field instead of stars.
  float halo = exp(-r * r * (5.2 + v_grain));
  float glow = halo * (0.62 + 0.38 * core);
  int s = int(clamp(v_state + 0.5, 0.0, 4.0));
  o = vec4(u_col[s] * u_ink, u_alpha * mix(crisp, glow, mist));
}`;

const DOT_STATES: InfectionStateId[] = ["neutral", "light", "serious", "recovered", "dead"];
const dotColorBuf = new Float32Array(15);
function dotColors(): Float32Array {
  const pal = PALETTES[getPrefs().palette];
  DOT_STATES.forEach((id, i) => dotColorBuf.set(hexToRgb(pal[id]), i * 3));
  return dotColorBuf;
}

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export class PopulationLayer implements CustomLayerInterface {
  id = "pp-population";
  type = "custom" as const;
  renderingMode = "2d" as const;

  private map: MapLibreMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private buf: WebGLBuffer | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private grid: Grid | null = null;
  private state: Uint8Array | null = null;
  private worker: Worker | null = null;
  private band: BandId = "GLOBE";
  private born = 0;
  private built = 0;
  private drawn = 0;
  private data = new Float32Array(MAX_DRAWN * 6);
  private dotCell = new Uint32Array(MAX_DRAWN);
  private dirty = false;
  private cursor = 0;
  private order: number[] = [];
  /** Dots per cell at the current band, allocated so a country total stays inside 2%. */
  private dotCount: Uint32Array | null = null;
  private cellDot = 0;
  private mvp32 = new Float32Array(16);
  private introduced = new Set<string>();
  private arcProg: WebGLProgram | null = null;
  private arcMvp: WebGLUniformLocation | null = null;
  private arcAlpha: WebGLUniformLocation | null = null;
  private arcBuf: WebGLBuffer | null = null;
  private arcVao: WebGLVertexArrayObject | null = null;
  private arcVerts = 0;
  private edges = new Int32Array(0);
  private work = new Uint8Array(0);
  /** 0.1 degree land mask. Built once so the draw loop never walks country outlines. */
  private landMask: Uint8Array | null = null;
  private unpref: (() => void) | null = null;

  constructor(
    private camera: MapCamera,
    private drive: () => Drive,
  ) {}

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    if (!("createVertexArray" in gl)) return;
    this.map = map;
    const g = gl as WebGL2RenderingContext;
    this.gl = g;
    const vs = compile(g, g.VERTEX_SHADER, VS);
    const fs = compile(g, g.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return;
    const p = g.createProgram();
    if (!p) return;
    g.attachShader(p, vs);
    g.attachShader(p, fs);
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) {
      console.error(g.getProgramInfoLog(p));
      return;
    }
    this.prog = p;
    for (const name of ["u_mvp", "u_age", "u_zoom", "u_alpha", "u_ink", "u_col"]) this.u[name] = g.getUniformLocation(p, name);
    this.buf = g.createBuffer();
    this.vao = g.createVertexArray();
    g.bindVertexArray(this.vao);
    g.bindBuffer(g.ARRAY_BUFFER, this.buf);
    g.bufferData(g.ARRAY_BUFFER, this.data.byteLength, g.DYNAMIC_DRAW);
    const stride = 24;
    const f = (loc: number, size: number, off: number) => {
      g.enableVertexAttribArray(loc);
      g.vertexAttribPointer(loc, size, g.FLOAT, false, stride, off);
    };
    f(0, 2, 0);
    f(1, 2, 8);
    f(2, 1, 16);
    f(3, 1, 20);
    g.bindVertexArray(null);
    if (!this.worker) void this.load();
    if (!this.unpref) this.unpref = subscribePrefs(() => this.map?.triggerRepaint());
    const canvas = map.getCanvas();
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.gl = null;
      this.prog = null;
    });
  }

  private async load() {
    try {
      const [res, shoreRes] = await Promise.all([
        fetch("/data/population/grid.json"),
        fetch("/data/geo/countries-110.json"),
      ]);
      if (!res.ok) return;
      this.grid = (await res.json()) as Grid;
      if (shoreRes.ok) {
        this.landMask = landMaskFrom(indexShores(this.grid.iso, (await shoreRes.json()) as ShoreFile));
      }
      const routes = await fetch("/data/population/routes.json").then((r) => (r.ok ? r.json() : null)).catch(() => null) as {
        road?: number[];
        rail?: number[];
        air?: number[];
        arcs?: number[];
        work?: number[];
      } | null;
      const parts = [...(routes?.road ?? []), ...(routes?.rail ?? []), ...(routes?.air ?? [])];
      this.edges = Int32Array.from(parts);
      this.work = new Uint8Array(this.grid.cells.length);
      for (const i of routes?.work ?? []) if (i >= 0 && i < this.work.length) this.work[i] = 1;
      this.buildArcs(routes?.arcs ?? []);
      const pop = new Float32Array(this.grid.cells.length);
      for (let i = 0; i < pop.length; i++) pop[i] = this.grid.cells[i]![2];
      const edges = this.edges;
      const work = this.work;
      this.worker = new Worker(new URL("../../lib/population/sim.worker.ts", import.meta.url));
      this.worker.onmessage = (e: MessageEvent<{ type: string; state: Uint8Array }>) => {
        if (e.data?.state) {
          this.state = e.data.state;
          for (let d = 0; d < this.built; d++) {
            const cell = this.dotCell[d]!;
            this.data[d * 6 + 4] = cell < this.state.length ? this.state[cell]! : 0;
          }
          this.dirty = true;
          this.map?.triggerRepaint();
        }
      };
      this.worker.postMessage({ type: "init", pop, edges, work }, [pop.buffer, edges.buffer, work.buffer]);
      this.retarget();
    } catch {
      /* the map still works without the grid */
    }
  }

  /** Start the dot list again when the band changes, so children grow out of the parent cell. */
  private retarget() {
    this.band = this.camera.view.band;
    this.born = performance.now();
    this.cursor = 0;
    this.cellDot = 0;
    this.built = 0;
    this.drawn = 0;
    this.dotCount = this.allocate();
    this.order = this.visibleCells();
    this.dirty = true;
  }

  /** Largest-remainder dots for every cell, grouped by country. */
  private allocate(): Uint32Array | null {
    const grid = this.grid;
    if (!grid) return null;
    const n = PEOPLE_PER_DOT[this.band];
    const counts = new Uint32Array(grid.cells.length);
    const byIso = new Map<number, number[]>();
    for (let i = 0; i < grid.cells.length; i++) {
      const id = grid.cells[i]![3];
      const list = byIso.get(id);
      if (list) list.push(i);
      else byIso.set(id, [i]);
    }
    for (const list of byIso.values()) {
      const pops = list.map((i) => grid.cells[i]![2]);
      const people = pops.reduce((a, b) => a + b, 0);
      const got = allocateDots(pops, represent(people, n).dots);
      for (let k = 0; k < list.length; k++) counts[list[k]!] = got[k]!;
    }
    return counts;
  }

  private visibleCells(): number[] {
    const grid = this.grid;
    const map = this.map;
    if (!grid || !map) return [];
    let west = -180, east = 180, south = -85, north = 85;
    try {
      const b = map.getBounds();
      west = b.getWest();
      east = b.getEast();
      south = b.getSouth();
      north = b.getNorth();
    } catch {
      /* whole world */
    }
    const idx: number[] = [];
    for (let i = 0; i < grid.cells.length; i++) {
      const c = grid.cells[i]!;
      const lng = c[0]! / 100;
      const lat = c[1]! / 100;
      const span = (c[6] ?? 100) / 100;
      if (lat < south - span || lat > north + span) continue;
      if (east >= west) {
        if (lng < west - span || lng > east + span) continue;
      }
      if ((this.dotCount?.[i] ?? 0) <= 0) continue;
      idx.push(i);
    }
    return idx;
  }

  private fillSlice() {
    const grid = this.grid;
    if (!grid) return;
    let guard = 0;
    while (this.cursor < this.order.length && this.built < MAX_DRAWN && guard < SLICE) {
      const i = this.order[this.cursor]!;
      const c = grid.cells[i]!;
      const dots = this.dotCount?.[i] ?? 0;
      const lng = c[0]! / 100;
      const lat = c[1]! / 100;
      const span = (c[6] ?? 100) / 100;
      const plng = (c[4] ?? c[0]!) / 100;
      const plat = (c[5] ?? c[1]!) / 100;
      const px = (plng + 180) / 360;
      const py = mercY(plat);
      const st = this.state ? this.state[i]! : 0;
      const room = Math.min(dots - this.cellDot, MAX_DRAWN - this.built, SLICE - guard);
      for (let k = 0; k < room; k++) {
        const h = hash(i * 131 + this.cellDot + k);
        // Cover the cell so neighbours join into one field, then pull sea samples
        // back to the shore. The hard tile over the gulf was the cell, not the coast.
        const spin = hash(h + 29) * Math.PI * 2;
        const radius = span * 0.52 * Math.sqrt(Math.max(1e-4, hash(h * 17 + 3)));
        const jx = Math.cos(spin) * radius;
        const jy = Math.sin(spin) * radius;
        const place = this.placeOnLand(lng, lat, jx, jy);
        const o = this.built * 6;
        this.data[o] = (place[0] + 180) / 360;
        this.data[o + 1] = mercY(place[1]);
        this.data[o + 2] = px;
        this.data[o + 3] = py;
        this.data[o + 4] = st;
        this.data[o + 5] = h;
        this.dotCell[this.built] = i;
        this.built++;
        guard++;
      }
      this.cellDot += room;
      if (this.cellDot >= dots) {
        this.cursor++;
        this.cellDot = 0;
      }
    }
    this.drawn = this.built;
    this.dirty = true;
  }

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: CustomRenderMethodInput) {
    if (!this.gl || this.gl !== gl) {
      if (this.map) this.onAdd(this.map, gl);
    }
    const g = this.gl;
    const prog = this.prog;
    if (!g || !prog || !this.grid || !this.buf || !this.vao) return;
    const band = this.camera.view.band;
    if (band !== this.band) this.retarget();
    if (this.cursor < this.order.length && this.built < MAX_DRAWN) this.fillSlice();
    const zoom = this.map?.getZoom() ?? 2;
    // Hand the city to the hologram. Dots are the far and middle view.
    const fade = 1 - smooth(zoom, 10.4, 12.2);
    if (fade < 0.02 || this.drawn === 0) return;
    if (this.dirty) {
      g.bindBuffer(g.ARRAY_BUFFER, this.buf);
      g.bufferSubData(g.ARRAY_BUFFER, 0, this.data.subarray(0, this.drawn * 6));
      this.dirty = false;
    }
    const src = (options.defaultProjectionData?.mainMatrix ?? options.projectionMatrix) as ArrayLike<number>;
    for (let i = 0; i < 16; i++) this.mvp32[i] = src[i] ?? 0;
    g.enable(g.BLEND);
    g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
    // Flight paths are a simulation input. Drawing all of them on the world
    // view stacks into a white web. A few busy corridors appear only once the
    // camera is close enough to read one.
    const arcFade = fade * smooth(zoom, 7.0, 8.4) * 0.12;
    if (arcFade > 0.02 && this.arcProg && this.arcVao && this.arcVerts > 1) {
      g.useProgram(this.arcProg);
      g.uniformMatrix4fv(this.arcMvp, false, this.mvp32);
      g.uniform1f(this.arcAlpha, arcFade);
      g.bindVertexArray(this.arcVao);
      g.drawArrays(g.LINES, 0, this.arcVerts);
    }
    g.useProgram(prog);
    g.uniformMatrix4fv(this.u.u_mvp!, false, this.mvp32);
    g.uniform1f(this.u.u_age!, (performance.now() - this.born) / 1000);
    g.uniform1f(this.u.u_zoom!, zoom);
    const presence = smooth(zoom, 3.2, 7.2);
    const mist = 1 - smooth(zoom, 4.6, 7.6);
    // Far away the marks are faint on purpose, so they stack into a glow.
    g.uniform1f(this.u.u_alpha!, fade * ((0.1 + 0.7 * presence) * (1 - mist) + 0.16 * mist));
    g.uniform1f(this.u.u_ink!, 0.28 + 0.72 * presence);
    g.uniform3fv(this.u.u_col!, dotColors());
    g.bindVertexArray(this.vao);
    g.drawArrays(g.POINTS, 0, this.drawn);
    g.bindVertexArray(null);
  }

  /**
   * A sample that falls in the sea walks back toward the land centre.
   * The mask is a flat lookup, so this stays out of the way of the frame.
   */
  private placeOnLand(lng: number, lat: number, jx: number, jy: number): [number, number] {
    const mask = this.landMask;
    if (!mask || landAt(mask, lng + jx, lat + jy)) return [lng + jx, lat + jy];
    let lo = 0;
    let hi = 1;
    for (let s = 0; s < 6; s++) {
      const mid = (lo + hi) / 2;
      if (landAt(mask, lng + jx * mid, lat + jy * mid)) lo = mid;
      else hi = mid;
    }
    const t = lo * 0.92;
    if (t < 0.04) return [lng, lat];
    return [lng + jx * t, lat + jy * t];
  }

  /** Called a few times a second from the map, never from the draw loop. */
  pump() {
    if (!this.worker || !this.grid) return;
    const d = this.drive();
    const introduce: { index: number; people: number }[] = [];
    for (const a of d.arrivals) {
      if (this.introduced.has(a.id)) continue;
      const index = this.nearest(a.lng, a.lat);
      if (index < 0) continue;
      this.introduced.add(a.id);
      introduce.push({ index, people: a.people });
    }
    this.worker.postMessage({
      type: "tick",
      hour: d.hour,
      weekend: d.weekend,
      schoolClosed: d.schoolClosed,
      severity: d.severity,
      mobility: d.mobility,
      introduce,
    });
  }

  private nearest(lng: number, lat: number): number {
    const cells = this.grid?.cells;
    if (!cells) return -1;
    let best = -1;
    let bestD = 4;
    const cos = Math.cos((lat * Math.PI) / 180);
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i]!;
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

  /** Great-circle segments for the busiest air routes. Dim, so they don't compete with infection. */
  private buildArcs(arcs: number[]) {
    const g = this.gl;
    if (!g || arcs.length < 5) return;
    const vs = compile(g, g.VERTEX_SHADER, ARC_VS);
    const fs = compile(g, g.FRAGMENT_SHADER, ARC_FS);
    if (!vs || !fs) return;
    const p = g.createProgram();
    if (!p) return;
    g.attachShader(p, vs);
    g.attachShader(p, fs);
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) return;
    this.arcMvp = g.getUniformLocation(p, "u_mvp");
    this.arcAlpha = g.getUniformLocation(p, "u_alpha");
    const pts: number[] = [];
    for (let i = 0; i + 4 < arcs.length; i += 5) {
      if ((arcs[i + 4] ?? 0) < 550) continue;
      const a = ll3(arcs[i]! / 100, arcs[i + 1]! / 100);
      const b = ll3(arcs[i + 2]! / 100, arcs[i + 3]! / 100);
      let prev: [number, number] | null = null;
      for (let s = 0; s <= 12; s++) {
        const q = slerp(a, b, s / 12);
        if (prev) pts.push((prev[0] + 180) / 360, mercY(prev[1]), (q[0] + 180) / 360, mercY(q[1]));
        prev = q;
      }
    }
    this.arcProg = p;
    this.arcBuf = g.createBuffer();
    this.arcVao = g.createVertexArray();
    this.arcVerts = pts.length / 2;
    g.bindVertexArray(this.arcVao);
    g.bindBuffer(g.ARRAY_BUFFER, this.arcBuf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(pts), g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 8, 0);
    g.bindVertexArray(null);
  }
}

const ARC_VS = `#version 300 es
layout(location=0) in vec2 a_pos;
uniform mat4 u_mvp;
void main() { gl_Position = u_mvp * vec4(a_pos, 0.0, 1.0); }`;

const ARC_FS = `#version 300 es
precision mediump float;
uniform float u_alpha;
out vec4 o;
void main() { o = vec4(0.45, 0.55, 0.72, u_alpha); }`;

function ll3(lng: number, lat: number): [number, number, number] {
  const p = (lat * Math.PI) / 180;
  const l = (lng * Math.PI) / 180;
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}

function slerp(a: [number, number, number], b: [number, number, number], t: number): [number, number] {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  dot = Math.max(-1, Math.min(1, dot));
  const th = Math.acos(dot);
  const s = Math.sin(th) || 1;
  const v = [
    (Math.sin((1 - t) * th) * a[0] + Math.sin(t * th) * b[0]) / s,
    (Math.sin((1 - t) * th) * a[1] + Math.sin(t * th) * b[1]) / s,
    (Math.sin((1 - t) * th) * a[2] + Math.sin(t * th) * b[2]) / s,
  ];
  return [(Math.atan2(v[1]!, v[0]!) * 180) / Math.PI, (Math.asin(Math.max(-1, Math.min(1, v[2]!))) * 180) / Math.PI];
}

function mercY(lat: number): number {
  const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}

function hash(n: number): number {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

type LngLat = [number, number];
type Shore = { bbox: [number, number, number, number]; rings: LngLat[][] };
type ShoreFile = {
  features: { properties: { iso: string }; geometry: { type: string; coordinates: unknown } }[];
};

function indexShores(iso: string[], file: ShoreFile): Shore[][] {
  const byIso = new Map<string, Shore[]>();
  for (const feature of file.features) {
    const rings = outerRings(feature.geometry);
    if (!rings.length) continue;
    let minX = 180;
    let minY = 90;
    let maxX = -180;
    let maxY = -90;
    for (const ring of rings) {
      for (const p of ring) {
        if (p[0] < minX) minX = p[0];
        if (p[0] > maxX) maxX = p[0];
        if (p[1] < minY) minY = p[1];
        if (p[1] > maxY) maxY = p[1];
      }
    }
    const shore: Shore = { bbox: [minX, minY, maxX, maxY], rings };
    const list = byIso.get(feature.properties.iso);
    if (list) list.push(shore);
    else byIso.set(feature.properties.iso, [shore]);
  }
  return iso.map((code) => byIso.get(code) ?? []);
}

function outerRings(geometry: { type: string; coordinates: unknown }): LngLat[][] {
  if (geometry.type === "Polygon") {
    const coords = geometry.coordinates as LngLat[][];
    const ring = coords[0];
    return ring && ring.length > 2 ? [ring] : [];
  }
  if (geometry.type === "MultiPolygon") {
    const coords = geometry.coordinates as LngLat[][][];
    const rings: LngLat[][] = [];
    for (const poly of coords) {
      const ring = poly[0];
      if (ring && ring.length > 2) rings.push(ring);
    }
    return rings;
  }
  return [];
}

const MASK_STEP = 0.1;
const MASK_COLS = 3600;
const MASK_ROWS = 1800;

/** Even-odd fill of one outline, then the next. Shared borders stay land. */
function landMaskFrom(shores: Shore[][]): Uint8Array {
  const mask = new Uint8Array(MASK_COLS * MASK_ROWS);
  for (const list of shores) {
    for (const shore of list) {
      for (const ring of shore.rings) fillRing(mask, ring);
    }
  }
  return mask;
}

function fillRing(mask: Uint8Array, ring: LngLat[]) {
  const hits: number[][] = [];
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    let x0 = ring[j]![0];
    let y0 = ring[j]![1];
    let x1 = ring[i]![0];
    let y1 = ring[i]![1];
    if (y0 === y1 || Math.abs(x1 - x0) > 180) continue;
    if (y0 > y1) {
      const sx = x0;
      x0 = x1;
      x1 = sx;
      const sy = y0;
      y0 = y1;
      y1 = sy;
    }
    const row0 = Math.max(0, Math.ceil((y0 + 90) / MASK_STEP));
    const row1 = Math.min(MASK_ROWS - 1, Math.floor((y1 + 90) / MASK_STEP - 1e-9));
    for (let row = row0; row <= row1; row++) {
      const lat = -90 + (row + 0.5) * MASK_STEP;
      const lng = x0 + ((lat - y0) / (y1 - y0)) * (x1 - x0);
      const col = Math.max(0, Math.min(MASK_COLS - 1, Math.floor((lng + 180) / MASK_STEP)));
      const rowHits = hits[row];
      if (rowHits) rowHits.push(col);
      else hits[row] = [col];
    }
  }
  for (let row = 0; row < hits.length; row++) {
    const rowHits = hits[row];
    if (!rowHits || rowHits.length < 2) continue;
    rowHits.sort((a, b) => a - b);
    for (let k = 0; k + 1 < rowHits.length; k += 2) {
      const start = rowHits[k]!;
      const end = rowHits[k + 1]!;
      const base = row * MASK_COLS;
      for (let col = start; col < end; col++) mask[base + col] = 1;
    }
  }
}

function landAt(mask: Uint8Array, lng: number, lat: number): boolean {
  const col = Math.floor((lng + 180) / MASK_STEP);
  const row = Math.floor((lat + 90) / MASK_STEP);
  if (col < 0 || row < 0 || col >= MASK_COLS || row >= MASK_ROWS) return false;
  return mask[row * MASK_COLS + col] === 1;
}

function smooth(x: number, a: number, b: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
