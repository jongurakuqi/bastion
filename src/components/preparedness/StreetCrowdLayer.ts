/**
 * Draws the sidewalk crowd in the map's own GL pass.
 * One point per person. No GeoJSON, so the clock does not rebuild tiles.
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";

import { computeCityMetrics } from "@/lib/preparedness/map-features";
import { cityCovers, findNearestCity, getMajorCity, type MajorCity } from "@/lib/preparedness/major-cities";
import { grainFor, MAX_PEOPLE, StreetCrowd } from "@/lib/preparedness/street-crowd";
import type { Scenario, WorldSnapshot } from "@/lib/preparedness/types";
import { smoothstep } from "@/lib/hologram/geo";

import { HOLO_FADE_FROM, HOLO_FADE_TO } from "./HologramCityLayer";

/** People appear once the whole city is in frame, and stay as you drop to the street. */
const PEOPLE_ZOOM = 11.15;

const VERT = `#version 300 es
in vec2 a_pos;
in float a_state;
in float a_alpha;
uniform float u_size;
out float v_state;
out float v_alpha;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  gl_PointSize = u_size * (1.0 + 0.55 * a_state);
  v_state = a_state;
  v_alpha = a_alpha;
}
`;

const FRAG = `#version 300 es
precision mediump float;
in float v_state;
in float v_alpha;
uniform float u_alpha;
out vec4 fragColor;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d = dot(c, c);
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.62, d) * u_alpha * v_alpha;
  vec3 well = vec3(0.20, 0.95, 0.55);
  vec3 sick = vec3(1.0, 0.18, 0.22);
  float rim = smoothstep(0.35, 0.95, d);
  vec3 col = mix(mix(well, sick, v_state), vec3(0.02, 0.03, 0.04), rim);
  fragColor = vec4(col * a, a);
}
`;

type WorldGetter = () => { scenario: Scenario; snap: WorldSnapshot } | null;

export class StreetCrowdLayer implements CustomLayerInterface {
  id = "pp-street-people";
  type = "custom" as const;
  renderingMode = "2d" as const;

  private map: MapLibreMap | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private posLoc = -1;
  private stateLoc = -1;
  private sizeLoc: WebGLUniformLocation | null = null;
  private alphaLoc: WebGLUniformLocation | null = null;
  private alphaAttrib = -1;
  private timer = 0;
  private readonly crowd = new StreetCrowd();
  private readonly xy = new Float32Array(MAX_PEOPLE * 4);
  private readonly focusedCityId: () => string | null;
  private readonly world: WorldGetter;

  constructor(focusedCityId: () => string | null, world: WorldGetter) {
    this.focusedCityId = focusedCityId;
    this.world = world;
  }

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    const program = gl.createProgram();
    if (!program) return;
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    this.program = program;
    this.posLoc = gl.getAttribLocation(program, "a_pos");
    this.stateLoc = gl.getAttribLocation(program, "a_state");
    this.sizeLoc = gl.getUniformLocation(program, "u_size");
    this.alphaLoc = gl.getUniformLocation(program, "u_alpha");
    this.alphaAttrib = gl.getAttribLocation(program, "a_alpha");
    this.buffer = gl.createBuffer();
    // Keep walking after the camera leaves the city. The map itself is not
    // redrawn for this; the next time you come down, people have moved.
    this.timer = window.setInterval(() => {
      const live = this.map;
      if (!live || !this.crowd.hasCity()) return;
      if (live.getZoom() >= PEOPLE_ZOOM) return;
      this.crowd.step(performance.now());
    }, 100);
  }

  onRemove(_map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = 0;
    if (this.buffer) gl.deleteBuffer(this.buffer);
    if (this.program) gl.deleteProgram(this.program);
    this.buffer = null;
    this.program = null;
    this.map = null;
  }

  private readonly homography = new Float64Array(8);

  /**
   * Turns (lng, lat) of every person into clip-space x/y in place. A flat map under a camera is
   * exactly a projective plane-to-plane map, so four real map.project() calls give the whole
   * transform and the 10,000 people cost a handful of multiplies each (map.project per person
   * was the frame-time hotspot). Mercator is expanded around the camera latitude to third
   * order, which is exact to well under a pixel across a metropolis. Valid below the globe
   * blend, i.e. at street zoom, which is the only place the crowd is drawn.
   */
  private projectCrowd(
    map: MapLibreMap,
    n: number,
    lng0: number,
    lat0: number,
    padM: number,
    width: number,
    height: number
  ) {
    const phi0 = lat0 * DEG;
    const cosL = Math.cos(phi0);
    const tanL = Math.tan(phi0);
    const secL = 1 / cosL;
    const y0 = Math.log(Math.tan(Math.PI / 4 + phi0 / 2));
    const S = Math.max(padM, 200) / (EARTH_R * cosL);
    const src: number[] = [];
    const dst: number[] = [];
    for (const [cu, cv] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      const u = cu * S;
      const v = cv * S;
      const lng = lng0 + u / DEG;
      const lat = (2 * Math.atan(Math.exp(y0 + v)) - Math.PI / 2) / DEG;
      const pt = map.project([lng, lat]);
      // Normalised to +-1 so the 8x8 solve is well conditioned.
      src.push(cu, cv);
      dst.push(pt.x, pt.y);
    }
    const h = this.homography;
    if (!solveHomography(src, dst, h)) {
      for (let i = 0; i < n; i++) this.xy[i * 4 + 3] = 0;
      return;
    }
    const h0 = h[0]!, h1 = h[1]!, h2 = h[2]!, h3 = h[3]!, h4 = h[4]!, h5 = h[5]!, h6 = h[6]!, h7 = h[7]!;
    const c3 = (tanL * tanL + secL * secL) / 6;
    const invS = 1 / S;
    const xy = this.xy;
    for (let i = 0; i < n; i++) {
      const o = i * 4;
      const u = (xy[o]! - lng0) * DEG * invS;
      const dphi = (xy[o + 1]! - lat0) * DEG;
      const v = (secL * dphi + 0.5 * secL * tanL * dphi * dphi + secL * c3 * dphi * dphi * dphi) * invS;
      const w = h6 * u + h7 * v + 1;
      if (w < 1e-3) {
        xy[o + 3] = 0; // behind the camera plane: hide
        continue;
      }
      xy[o] = ((h0 * u + h1 * v + h2) / w / width) * 2 - 1;
      xy[o + 1] = 1 - ((h3 * u + h4 * v + h5) / w / height) * 2;
    }
  }

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: CustomRenderMethodInput) {
    void options;
    const map = this.map;
    const program = this.program;
    const buffer = this.buffer;
    if (!map || !program || !buffer) return;

    const zoom = map.getZoom();
    const center = map.getCenter();
    const lat = center.lat;
    const mpp = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
    const box = map.getContainer();
    const pitch = (map.getPitch() * Math.PI) / 180;
    const stretch = Math.min(2.4, 1 / Math.max(0.42, Math.cos(pitch)));
    const widthM = Math.max(160, box.clientWidth * mpp);
    const heightM = Math.max(160, box.clientHeight * mpp * stretch);

    if (zoom >= PEOPLE_ZOOM) {
      const city = cityInView(this.focusedCityId(), center.lng, lat);
      if (city) {
        const packed = this.world();
        let prevalence = 0;
        if (packed) {
          const metrics = computeCityMetrics(city, packed.scenario, packed.snap, undefined);
          prevalence = metrics.population > 0 ? metrics.infectious / metrics.population : 0;
        }
        this.crowd.configure(grainFor(city), lat, center.lng, widthM, heightM, prevalence, city.population);
        if (packed) this.crowd.setClock(packed.snap.time);
      }
    }

    if (zoom < PEOPLE_ZOOM) return;
    if (this.crowd.hasCity()) this.crowd.step(performance.now());

    const n = this.crowd.write(this.xy, lat, center.lng, Math.max(widthM, heightM) * 0.72);
    if (n === 0) return;

    const width = map.getContainer().clientWidth || 1;
    const height = map.getContainer().clientHeight || 1;
    this.projectCrowd(map, n, center.lng, lat, Math.max(widthM, heightM) * 0.72, width, height);

    const pixelRatio = map.getPixelRatio?.() ?? 1;
    const size =
      (zoom < 13.1
        ? Math.max(2.3, (zoom - 10.9) * 2.05)
        : Math.max(4.5, Math.min(16, (zoom - 12.2) * 4.6))) * Math.max(1, pixelRatio);
    // The hologram city draws its own, individual, people from here down: hand over by zoom.
    const holo = smoothstep(HOLO_FADE_FROM, HOLO_FADE_TO, zoom);
    const alpha = Math.max(0, Math.min(1, (zoom - PEOPLE_ZOOM) / 0.8)) * (1 - holo);
    if (alpha < 0.004) return;

    const gl2 = gl as WebGL2RenderingContext;
    const prevVao = typeof gl2.bindVertexArray === "function" ? gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) : null;
    if (typeof gl2.bindVertexArray === "function") gl2.bindVertexArray(null);
    const prevViewport = gl.getParameter(gl.VIEWPORT) as Int32Array;
    const scissor = gl.isEnabled(gl.SCISSOR_TEST);
    const prevProgram = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram | null;
    const prevBuffer = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
    const depth = gl.isEnabled(gl.DEPTH_TEST);
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.DEPTH_TEST);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.xy.subarray(0, n * 4), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(this.posLoc);
    gl.vertexAttribPointer(this.posLoc, 2, gl.FLOAT, false, 16, 0);
    if (this.stateLoc >= 0) {
      gl.enableVertexAttribArray(this.stateLoc);
      gl.vertexAttribPointer(this.stateLoc, 1, gl.FLOAT, false, 16, 8);
    }
    if (this.alphaAttrib >= 0) {
      gl.enableVertexAttribArray(this.alphaAttrib);
      gl.vertexAttribPointer(this.alphaAttrib, 1, gl.FLOAT, false, 16, 12);
    }
    gl.uniform1f(this.sizeLoc, size);
    gl.uniform1f(this.alphaLoc, alpha);
    gl.drawArrays(gl.POINTS, 0, n);
    gl.viewport(prevViewport[0], prevViewport[1], prevViewport[2], prevViewport[3]);
    if (scissor) gl.enable(gl.SCISSOR_TEST);
    if (depth) gl.enable(gl.DEPTH_TEST);
    if (typeof gl2.bindVertexArray === "function") gl2.bindVertexArray(prevVao);
    gl.useProgram(prevProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, prevBuffer);
    map.triggerRepaint();
  }
}

const DEG = Math.PI / 180;
const EARTH_R = 6378137;

/**
 * Solves the 3x3 homography H (h8 = 1) that takes four points src[i] to dst[i]. Plain
 * Gaussian elimination on the 8x8 system; the numbers are tiny and well scaled.
 */
function solveHomography(src: number[], dst: number[], h: Float64Array): boolean {
  const a: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const x = src[i * 2]!;
    const y = src[i * 2 + 1]!;
    const X = dst[i * 2]!;
    const Y = dst[i * 2 + 1]!;
    a.push([x, y, 1, 0, 0, 0, -x * X, -y * X, X]);
    a.push([0, 0, 0, x, y, 1, -x * Y, -y * Y, Y]);
  }
  for (let c = 0; c < 8; c++) {
    let piv = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(a[r]![c]!) > Math.abs(a[piv]![c]!)) piv = r;
    if (Math.abs(a[piv]![c]!) < 1e-14) return false;
    [a[c], a[piv]] = [a[piv]!, a[c]!];
    const d = a[c]![c]!;
    for (let k = c; k < 9; k++) a[c]![k] = a[c]![k]! / d;
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = a[r]![c]!;
      if (f === 0) continue;
      for (let k = c; k < 9; k++) a[r]![k] = a[r]![k]! - f * a[c]![k]!;
    }
  }
  for (let i = 0; i < 8; i++) h[i] = a[i]![8]!;
  return true;
}

function cityInView(focusedId: string | null, lng: number, lat: number): MajorCity | null {
  const focused = focusedId ? getMajorCity(focusedId) : undefined;
  if (focused && cityCovers(focused, lng, lat, 1.2)) return focused;
  return findNearestCity(lng, lat, 40) ?? null;
}

function compile(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}
