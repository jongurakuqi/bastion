/**
 * Hospital clusters drawn as GPU instances in the map's own GL pass.
 *
 * - Clustering happens in a Web Worker (hospital-cluster.worker.ts).
 * - One instanced draw call per level, positions projected on the GPU with MapLibre's own
 *   `projectTile`, so globe, mercator and the blend between them all work and the camera
 *   never needs a per-frame JavaScript projection.
 * - Zooming one level splits (or merges) clusters with a short animation: children grow
 *   out of the parent bubble, or slide back into it.
 * - Counts are drawn from a small digit atlas inside the same shader.
 * - A hover ring and a selection ring are two more single instances.
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";

import {
  RAW_LEVEL,
  mercXToLng,
  mercYToLat,
  type ClusterIndex,
} from "@/lib/preparedness/hospital-cluster";

const FLOATS = 12;
const STRIDE = FLOATS * 4;
const ANIM_MS = 340;
const GLYPH_CELLS = 13;

export type ClusterHit = {
  kind: "cluster" | "hospital";
  level: number;
  item: number;
  lng: number;
  lat: number;
  radiusPx: number;
  count: number;
  beds: number;
  city: string;
  id?: string;
  name?: string;
};

type Ring = {
  buf: WebGLBuffer;
  vao: WebGLVertexArrayObject;
  active: boolean;
  data: Float32Array;
  t0: number;
};

type Program = {
  program: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
};

const UNIFORMS = [
  "u_projection_matrix",
  "u_projection_tile_mercator_coords",
  "u_projection_clipping_plane",
  "u_projection_transition",
  "u_projection_fallback_matrix",
  "u_viewport",
  "u_split",
  "u_alpha",
  "u_scale",
  "u_mode",
  "u_ring",
  "u_atlas",
] as const;

function vertexSource(prelude: string, define: string) {
  return `#version 300 es
precision highp float;
${prelude}
${define}
layout(location = 0) in vec2 a_corner;
layout(location = 1) in vec2 a_pos;
layout(location = 2) in vec2 a_parent;
layout(location = 3) in vec4 a_info;
layout(location = 4) in vec4 a_glyphs;
uniform vec2 u_viewport;
uniform float u_split;
uniform float u_scale;
out vec2 v_c;
out float v_r;
out float v_n;
out vec4 v_glyphs;
out vec3 v_fill;
out vec3 v_stroke;
out float v_opacity;
void main() {
  vec2 pos = mix(a_parent, a_pos, u_split);
  vec4 p = projectTile(pos);
  float r = a_info.x * u_scale;
  float reach = r + 3.0;
  p.xy += a_corner * reach * 2.0 / u_viewport * p.w;
  gl_Position = p;
  v_c = a_corner * reach;
  v_r = r;
  v_n = a_info.z;
  v_glyphs = a_glyphs;
  bool single = a_info.w > 0.5;
  float count = a_info.y;
  if (single) {
    v_fill = vec3(0.369, 0.918, 0.831);
    v_stroke = vec3(0.043, 0.071, 0.094);
    v_opacity = 0.9;
  } else {
    v_fill = count < 25.0 ? vec3(0.059, 0.463, 0.431) : (count < 100.0 ? vec3(0.078, 0.722, 0.651) : vec3(0.369, 0.918, 0.831));
    v_stroke = vec3(0.016, 0.184, 0.180);
    v_opacity = 0.88;
  }
}
`;
}

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_c;
in float v_r;
in float v_n;
in vec4 v_glyphs;
in vec3 v_fill;
in vec3 v_stroke;
in float v_opacity;
uniform float u_alpha;
uniform int u_mode;
uniform vec4 u_ring;
uniform sampler2D u_atlas;
out vec4 fragColor;
const float GW = 7.0;
const float GH = 10.5;
const float CELLS = ${GLYPH_CELLS}.0;
float digits(vec2 c) {
  if (v_n < 0.5) return 0.0;
  float w = v_n * GW;
  vec2 q = vec2(c.x + w * 0.5, GH * 0.5 - c.y);
  if (q.x < 0.0 || q.x >= w || q.y < 0.0 || q.y >= GH) return 0.0;
  float cell = floor(q.x / GW);
  float idx = cell < 0.5 ? v_glyphs.x : (cell < 1.5 ? v_glyphs.y : (cell < 2.5 ? v_glyphs.z : v_glyphs.w));
  float fx = clamp(fract(q.x / GW), 0.04, 0.96);
  return texture(u_atlas, vec2((idx + fx) / CELLS, q.y / GH)).a;
}
void main() {
  float d = length(v_c);
  if (u_mode == 1) {
    float ring = clamp(1.75 - abs(d - (v_r - 1.0)), 0.0, 1.0);
    float a = ring * u_ring.a;
    if (a <= 0.003) discard;
    fragColor = vec4(u_ring.rgb * a, a);
    return;
  }
  float edge = v_r - d;
  float cover = clamp(edge + 0.5, 0.0, 1.0);
  if (cover <= 0.003) discard;
  float inner = clamp(edge - 1.0, 0.0, 1.0);
  vec3 col = mix(v_stroke, v_fill, inner);
  float t = digits(v_c);
  col = mix(col, vec3(0.016, 0.063, 0.086), t);
  float a = cover * v_opacity * u_alpha;
  fragColor = vec4(col * a, a);
}
`;

function ease(t: number) {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

function smooth(a: number, b: number, t: number) {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function glyphsFor(count: number): { n: number; g: [number, number, number, number] } {
  const text =
    count >= 1000 ? `${(count / 1000).toFixed(count >= 10000 ? 0 : 1).replace(/\.0$/, "")}k` : String(count);
  const g: [number, number, number, number] = [12, 12, 12, 12];
  const n = Math.min(4, text.length);
  for (let i = 0; i < n; i++) {
    const ch = text[i]!;
    g[i] = ch === "k" ? 10 : ch === "." ? 11 : ch.charCodeAt(0) - 48;
  }
  return { n, g };
}

export function radiusFor(count: number): number {
  return count <= 1 ? 4.6 : 8 + 2.05 * Math.log2(count);
}

/**
 * Fades in once the camera is down at continent scale (the full globe belongs to the country
 * names and the population), and out again as the photograph of the city takes over.
 */
function lift(zoom: number): number {
  const rise = smooth(2.2, 3.4, zoom);
  if (zoom <= 7.6) return rise;
  if (zoom >= 11.5) return 0;
  return 1 - (zoom - 7.6) / (11.5 - 7.6);
}

export class HospitalClusterLayer implements CustomLayerInterface {
  id = "pp-hospital-clusters-gpu";
  type = "custom" as const;
  renderingMode = "2d" as const;

  private map: MapLibreMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private programs = new Map<string, Program>();
  private cornerBuf: WebGLBuffer | null = null;
  private atlas: WebGLTexture | null = null;
  private levelBuf: (WebGLBuffer | null)[] = [];
  private levelVao: (WebGLVertexArrayObject | null)[] = [];
  private rings: { hover: Ring; select: Ring } | null = null;
  private worker: Worker | null = null;
  private index: ClusterIndex | null = null;
  private enabled = true;
  private cur = -1;
  private anim: { from: number; to: number; t0: number } | null = null;
  private grids = new Map<number, Map<number, number[]>>();
  private onReady: (() => void) | null = null;
  /** Latest level shown, for readouts and hit-testing. */
  get level() {
    return this.cur;
  }
  get ready() {
    return this.index !== null;
  }

  constructor(onReady?: () => void) {
    this.onReady = onReady ?? null;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.map?.triggerRepaint();
  }

  /** Starts the worker. Called once the first outbreak dots have painted. */
  start(url: string) {
    if (this.worker || typeof Worker === "undefined") return;
    const worker = new Worker(new URL("./hospital-cluster.worker.ts", import.meta.url));
    this.worker = worker;
    worker.onmessage = (e: MessageEvent<{ type: string; index?: ClusterIndex }>) => {
      if (e.data.type !== "ready" || !e.data.index) return;
      this.index = e.data.index;
      this.uploadLevels();
      this.onReady?.();
      this.map?.triggerRepaint();
      worker.terminate();
      this.worker = null;
    };
    worker.postMessage({ url: new URL(url, window.location.origin).href });
  }

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    if (!("createVertexArray" in gl)) return;
    this.gl = gl as WebGL2RenderingContext;
    const g = this.gl;

    this.cornerBuf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, this.cornerBuf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);

    // Digit atlas: 0-9, k, ., blank. Drawn once at 3x so the numbers stay crisp.
    const cw = 24;
    const ch = 36;
    const canvas = document.createElement("canvas");
    canvas.width = cw * GLYPH_CELLS;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#fff";
      ctx.font = "700 27px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const chars = "0123456789k.";
      for (let i = 0; i < chars.length; i++) ctx.fillText(chars[i]!, i * cw + cw / 2, ch / 2 + 1);
    }
    this.atlas = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, this.atlas);
    g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);

    this.rings = { hover: this.makeRing(g), select: this.makeRing(g) };
    if (this.index) this.uploadLevels();
  }

  onRemove() {
    const g = this.gl;
    this.worker?.terminate();
    this.worker = null;
    if (g) {
      for (const b of this.levelBuf) if (b) g.deleteBuffer(b);
      for (const v of this.levelVao) if (v) g.deleteVertexArray(v);
      if (this.rings) {
        for (const r of [this.rings.hover, this.rings.select]) {
          g.deleteBuffer(r.buf);
          g.deleteVertexArray(r.vao);
        }
      }
      if (this.cornerBuf) g.deleteBuffer(this.cornerBuf);
      if (this.atlas) g.deleteTexture(this.atlas);
      for (const p of this.programs.values()) g.deleteProgram(p.program);
    }
    this.programs.clear();
    this.levelBuf = [];
    this.levelVao = [];
    this.rings = null;
    this.gl = null;
    this.map = null;
  }

  private makeRing(g: WebGL2RenderingContext): Ring {
    const buf = g.createBuffer()!;
    const data = new Float32Array(FLOATS);
    g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW);
    const vao = this.makeVao(g, buf);
    return { buf, vao, active: false, data, t0: 0 };
  }

  private makeVao(g: WebGL2RenderingContext, instanceBuf: WebGLBuffer): WebGLVertexArrayObject {
    const vao = g.createVertexArray()!;
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, this.cornerBuf);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 8, 0);
    g.vertexAttribDivisor(0, 0);
    g.bindBuffer(g.ARRAY_BUFFER, instanceBuf);
    const attribs: [number, number, number][] = [
      [1, 2, 0],
      [2, 2, 8],
      [3, 4, 16],
      [4, 4, 32],
    ];
    for (const [loc, size, off] of attribs) {
      g.enableVertexAttribArray(loc);
      g.vertexAttribPointer(loc, size, g.FLOAT, false, STRIDE, off);
      g.vertexAttribDivisor(loc, 1);
    }
    g.bindVertexArray(null);
    return vao;
  }

  private uploadLevels() {
    const g = this.gl;
    const index = this.index;
    if (!g || !index) return;
    for (let l = 0; l < index.levels.length; l++) {
      const lv = index.levels[l]!;
      const coarser = index.levels[Math.max(0, l - 1)]!;
      const n = lv.x.length;
      const data = new Float32Array(n * FLOATS);
      for (let i = 0; i < n; i++) {
        const o = i * FLOATS;
        const parent = l === 0 ? i : lv.parent[i]!;
        const count = lv.count[i]!;
        const { n: chars, g: glyphs } = glyphsFor(count);
        data[o] = lv.x[i]!;
        data[o + 1] = lv.y[i]!;
        data[o + 2] = coarser.x[parent]!;
        data[o + 3] = coarser.y[parent]!;
        data[o + 4] = radiusFor(count);
        data[o + 5] = count;
        data[o + 6] = count <= 1 ? 0 : chars;
        data[o + 7] = count <= 1 ? 1 : 0;
        data[o + 8] = glyphs[0];
        data[o + 9] = glyphs[1];
        data[o + 10] = glyphs[2];
        data[o + 11] = glyphs[3];
      }
      const buf = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, buf);
      g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
      this.levelBuf[l] = buf;
      this.levelVao[l] = this.makeVao(g, buf!);
    }
  }

  private programFor(
    g: WebGL2RenderingContext,
    shader: CustomRenderMethodInput["shaderData"]
  ): Program | null {
    const cached = this.programs.get(shader.variantName);
    if (cached) return cached;
    const compile = (type: number, src: string) => {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      if (!g.getShaderParameter(s, g.COMPILE_STATUS)) {
        console.error(g.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const vs = compile(g.VERTEX_SHADER, vertexSource(shader.vertexShaderPrelude, shader.define));
    const fs = compile(g.FRAGMENT_SHADER, FRAGMENT);
    if (!vs || !fs) return null;
    const program = g.createProgram()!;
    g.attachShader(program, vs);
    g.attachShader(program, fs);
    g.linkProgram(program);
    if (!g.getProgramParameter(program, g.LINK_STATUS)) {
      console.error(g.getProgramInfoLog(program));
      return null;
    }
    const u: Program["u"] = {};
    for (const name of UNIFORMS) u[name] = g.getUniformLocation(program, name);
    const built = { program, u };
    this.programs.set(shader.variantName, built);
    return built;
  }

  /** Ring around a place on the map. `which` is the transient hover or the persistent selection. */
  setRing(which: "hover" | "select", lng: number, lat: number, radiusPx: number | null) {
    const g = this.gl;
    const ring = this.rings?.[which];
    if (!g || !ring) return;
    if (radiusPx === null) {
      if (!ring.active) return;
      ring.active = false;
      this.map?.triggerRepaint();
      return;
    }
    const x = (lng + 180) / 360;
    const s = Math.sin((Math.max(-85.05, Math.min(85.05, lat)) * Math.PI) / 180);
    const y = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    const d = ring.data;
    d[0] = x;
    d[1] = y;
    d[2] = x;
    d[3] = y;
    d[4] = radiusPx;
    g.bindBuffer(g.ARRAY_BUFFER, ring.buf);
    g.bufferSubData(g.ARRAY_BUFFER, 0, d);
    if (!ring.active || which === "select") ring.t0 = performance.now();
    ring.active = true;
    this.map?.triggerRepaint();
  }

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: CustomRenderMethodInput) {
    const map = this.map;
    const g = this.gl;
    const rings = this.rings;
    if (!map || !g || !rings || gl !== g) return;
    const prog = this.programFor(g, options.shaderData);
    if (!prog) return;

    const zoom = map.getZoom();
    const fade = this.enabled ? lift(zoom) : 0;
    const now = performance.now();
    const index = this.index;
    let animating = false;

    g.useProgram(prog.program);
    const pd = options.defaultProjectionData;
    const u = prog.u;
    g.uniformMatrix4fv(u.u_projection_matrix!, false, pd.mainMatrix as unknown as Float32Array);
    g.uniform4f(u.u_projection_tile_mercator_coords!, ...pd.tileMercatorCoords);
    g.uniform4f(u.u_projection_clipping_plane!, ...pd.clippingPlane);
    g.uniform1f(u.u_projection_transition!, pd.projectionTransition);
    g.uniformMatrix4fv(u.u_projection_fallback_matrix!, false, pd.fallbackMatrix as unknown as Float32Array);
    const box = map.getContainer();
    g.uniform2f(u.u_viewport!, box.clientWidth || 1, box.clientHeight || 1);
    g.uniform1i(u.u_atlas!, 0);
    g.activeTexture(g.TEXTURE0);
    g.bindTexture(g.TEXTURE_2D, this.atlas);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.DEPTH_TEST);
    g.disable(g.STENCIL_TEST);

    if (index && fade > 0.004) {
      // Level follows zoom, with a dead band so a hovering wheel does not flicker.
      let want = this.cur;
      if (want < 0 || zoom > this.cur + 0.62 || zoom < this.cur - 0.62) {
        want = Math.max(0, Math.min(RAW_LEVEL, Math.round(zoom)));
      }
      if (this.cur < 0) this.cur = want;
      else if (want !== this.cur) {
        this.anim = { from: this.cur, to: want, t0: now };
        this.cur = want;
      }
      if (this.anim && now - this.anim.t0 >= ANIM_MS) this.anim = null;

      g.uniform1i(u.u_mode!, 0);
      if (this.anim) {
        animating = true;
        const { from, to, t0 } = this.anim;
        const t = (now - t0) / ANIM_MS;
        const p = ease(t);
        if (to === from + 1) {
          this.drawLevel(g, u, from, 1, fade * (1 - smooth(0, 0.65, t)), 1);
          this.drawLevel(g, u, to, p, fade, 0.55 + 0.45 * p);
        } else if (to === from - 1) {
          this.drawLevel(g, u, to, 1, fade * smooth(0.35, 1, t), 1);
          this.drawLevel(g, u, from, 1 - p, fade * (1 - smooth(0.5, 1, t)), 1 - 0.45 * p);
        } else {
          this.drawLevel(g, u, from, 1, fade * (1 - p), 1);
          this.drawLevel(g, u, to, 1, fade * p, 1);
        }
      } else {
        this.drawLevel(g, u, this.cur, 1, fade, 1);
      }
    }

    // Rings: hover is a thin white halo, selection is the accent ring that pops in.
    // They belong to whatever is under the pointer (cluster, city, region), so they
    // follow the zoom fade of the operational symbols, not the hospital layer switch.
    const ringFade = lift(zoom);
    if (ringFade > 0.004 && (rings.hover.active || rings.select.active)) {
      g.uniform1i(u.u_mode!, 1);
      g.uniform1f(u.u_split!, 1);
      for (const which of ["hover", "select"] as const) {
        const ring = rings[which];
        if (!ring.active) continue;
        const age = now - ring.t0;
        const pop = which === "select" ? 1 + 0.55 * (1 - ease(age / 260)) : 1;
        if (age < 260) animating = true;
        g.uniform1f(u.u_scale!, pop);
        g.uniform1f(u.u_alpha!, 1);
        if (which === "hover") g.uniform4f(u.u_ring!, 0.9, 0.97, 0.96, 0.7 * ringFade);
        else g.uniform4f(u.u_ring!, 0.37, 0.92, 0.83, ringFade);
        g.bindVertexArray(ring.vao);
        g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, 1);
      }
    }
    g.bindVertexArray(null);
    if (animating) map.triggerRepaint();
  }

  private drawLevel(
    g: WebGL2RenderingContext,
    u: Program["u"],
    level: number,
    split: number,
    alpha: number,
    scale: number
  ) {
    const index = this.index;
    const vao = this.levelVao[level];
    if (!index || !vao || alpha <= 0.004) return;
    g.uniform1f(u.u_split!, split);
    g.uniform1f(u.u_alpha!, alpha);
    g.uniform1f(u.u_scale!, scale);
    g.bindVertexArray(vao);
    g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, index.levels[level]!.x.length);
  }

  // ---------------------------------------------------------------- picking

  private gridFor(level: number): Map<number, number[]> {
    let grid = this.grids.get(level);
    if (grid) return grid;
    grid = new Map();
    const lv = this.index!.levels[level]!;
    const cell = 64 / (512 * 2 ** level);
    for (let i = 0; i < lv.x.length; i++) {
      const k = Math.floor(lv.x[i]! / cell) * 100003 + Math.floor(lv.y[i]! / cell);
      const b = grid.get(k);
      if (b) b.push(i);
      else grid.set(k, [i]);
    }
    this.grids.set(level, grid);
    return grid;
  }

  /**
   * Nearest marker under a screen point. Only a handful of candidates near the pointer are
   * projected, so this stays cheap enough to run on every pointer move.
   */
  hit(point: { x: number; y: number }): ClusterHit | null {
    const map = this.map;
    const index = this.index;
    if (!map || !index || !this.enabled || this.cur < 0) return null;
    const zoom = map.getZoom();
    if (lift(zoom) < 0.25) return null;
    const ll = map.unproject([point.x, point.y]);
    if (!Number.isFinite(ll.lng) || !Number.isFinite(ll.lat)) return null;
    const mx = (ll.lng + 180) / 360;
    const s = Math.sin((Math.max(-85.05, Math.min(85.05, ll.lat)) * Math.PI) / 180);
    const my = 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
    const level = this.cur;
    const lv = index.levels[level]!;
    const cell = 64 / (512 * 2 ** level);
    const grid = this.gridFor(level);
    const cx = Math.floor(mx / cell);
    const cy = Math.floor(my / cell);
    let best: ClusterHit | null = null;
    let bestD = Infinity;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const bucket = grid.get((cx + dx) * 100003 + (cy + dy));
        if (!bucket) continue;
        for (const i of bucket) {
          const lng = mercXToLng(lv.x[i]!);
          const lat = mercYToLat(lv.y[i]!);
          const p = map.project([lng, lat]);
          const d = Math.hypot(p.x - point.x, p.y - point.y);
          const r = radiusFor(lv.count[i]!) + 4;
          if (d <= r && d < bestD) {
            bestD = d;
            const pointIdx = lv.point[i]!;
            best = {
              kind: pointIdx >= 0 ? "hospital" : "cluster",
              level,
              item: i,
              lng,
              lat,
              radiusPx: radiusFor(lv.count[i]!) + 3,
              count: lv.count[i]!,
              beds: lv.beds[i]!,
              city: index.names[lv.city[i]!] ?? "",
              id: pointIdx >= 0 ? index.ids[pointIdx] : undefined,
              name: pointIdx >= 0 ? index.hospitalNames[pointIdx] : undefined,
            };
          }
        }
      }
    }
    return best;
  }

  /**
   * One invisible symbol per marker currently drawn (inside the box), sized like the bubble.
   * The map's label placement treats them as obstacles, so no country, region or city name is
   * ever laid under a bubble. Cheap: it runs on level changes and move end, never per frame.
   */
  blockers(box: [number, number, number, number], max = 700) {
    const index = this.index;
    const features: GeoJSON.Feature<GeoJSON.Point, { r: number }>[] = [];
    const empty = { type: "FeatureCollection" as const, features };
    if (!index || !this.enabled || this.cur < 0 || !this.map) return empty;
    if (lift(this.map.getZoom()) < 0.08) return empty;
    const lv = index.levels[this.cur]!;
    const [w, s, e, n] = box;
    const wide = e - w >= 359;
    const rows: { i: number; r: number }[] = [];
    for (let i = 0; i < lv.count.length; i++) {
      const lat = mercYToLat(lv.y[i]!);
      if (lat < s - 2 || lat > n + 2) continue;
      if (!wide) {
        const lng = mercXToLng(lv.x[i]!);
        if (lng < w - 2 || lng > e + 2) continue;
      }
      rows.push({ i, r: radiusFor(lv.count[i]!) });
    }
    rows.sort((a, b) => b.r - a.r);
    for (const row of rows.slice(0, max)) {
      features.push({
        type: "Feature",
        properties: { r: +(row.r + 3).toFixed(1) },
        geometry: { type: "Point", coordinates: [mercXToLng(lv.x[row.i]!), mercYToLat(lv.y[row.i]!)] },
      });
    }
    return empty;
  }

  /** Bounding box of every hospital inside a cluster, for "zoom to what is in here". */
  bounds(level: number, item: number): [number, number, number, number] | null {
    const index = this.index;
    if (!index) return null;
    let members = new Set<number>([item]);
    for (let l = level + 1; l <= RAW_LEVEL; l++) {
      const parent = index.levels[l]!.parent;
      const next = new Set<number>();
      for (let i = 0; i < parent.length; i++) if (members.has(parent[i]!)) next.add(i);
      members = next;
    }
    const raw = index.levels[RAW_LEVEL]!;
    let w = Infinity;
    let s = Infinity;
    let e = -Infinity;
    let n = -Infinity;
    for (const i of members) {
      const lng = mercXToLng(raw.x[i]!);
      const lat = mercYToLat(raw.y[i]!);
      w = Math.min(w, lng);
      e = Math.max(e, lng);
      s = Math.min(s, lat);
      n = Math.max(n, lat);
    }
    return Number.isFinite(w) ? [w, s, e, n] : null;
  }
}
