/**
 * The hologram city: a MapLibre custom layer that draws real OpenStreetMap geometry as a
 * translucent blue-violet hologram once the camera is down at city scale.
 *
 * Pipeline per frame (WebGL2, one local metric frame, everything in float64 on the CPU until the
 * last cast):
 *   scene FBO   ground plate per loaded tile (dot matrix, red-orange grid) -> water / parks / roads / rail ->
 *               building depth pre-pass -> fresnel volumes -> glowing wireframe -> contact arcs ->
 *               people (points + short trails)
 *   post        downsample -> separable blur (bloom + depth of field) -> composite with moving
 *               scanlines and flicker, cross-faded over the map by zoom.
 *
 * Tiles come from the worker (`tile.worker.ts`), progressively, nearest first, at three levels of
 * detail. The simulation side lives in `city-engine.ts`; this file only draws and picks.
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";

import { HologramOverlay } from "./HologramOverlay";
import { computeCityMetrics } from "@/lib/preparedness/map-features";
import { findNearestCity } from "@/lib/preparedness/major-cities";
import type { Scenario, WorldSnapshot } from "@/lib/preparedness/types";
import { densityAt } from "@/lib/hologram/density";
import {
  AGENT,
  CityCrowd,
  NO_SHARES,
  activityAt,
  describeBuilding,
  stateOf,
  streetSample,
  type Activity,
  type BuildingState,
  type CityShares,
  type Frame,
  type PersonGlance,
} from "@/lib/hologram/city-engine";
import {
  latOf,
  lngOf,
  mat4TranslateScale,
  mercPerMetre,
  mercX,
  mercY,
  metresPerUnit,
  projectPoint,
  smoothstep,
  tileCentreLat,
  tileKey,
  tileOf,
} from "@/lib/hologram/geo";
import { FIGURE_HEIGHT_M, type FigureMesh } from "@/lib/hologram/figure";
import {
  B,
  B_STRIDE,
  KIND,
  TILE_ZOOM,
  type TileMesh,
  type TileRequest,
  type WorkerReply,
} from "@/lib/hologram/types";
import { altitudeFor } from "@/lib/camera/rig";
import { PALETTES, getPrefs, hexToRgb, subscribePrefs, type PaletteId } from "@/lib/ui/prefs";
import {
  BLD_VS,
  DEPTH_FS,
  FILL_FS,
  KIND_COLORS,
  LOGZ,
  V3,
  WIRE_FS,
  hologramFlicker,
  program,
  type GL,
  type Prog,
} from "@/lib/hologram/material";

/** Tiles start loading during the approach, so the city is drawn when the camera arrives. */
const LOAD_FROM = 9.0;
export const HOLO_FADE_FROM = 10.4;
export const HOLO_FADE_TO = 12.2;

const MAX_TILES = 26;
const MAX_INFLIGHT = 6;
const GPU_BUDGET = 190 * 1024 * 1024;
const MAX_AGENTS = 9000;
const MAX_TRAIL_VERTS = 40000;

const TEMPLATE_URL = "https://tiles.openfreemap.org/planet";

export type HoloStats = {
  tiles: number;
  loading: number;
  buildings: number;
  generated: number;
  agents: number;
  walking: number;
  fade: number;
  gpuMb: number;
};

export type HoloWorld = { scenario: Scenario; snap: WorldSnapshot } | null;

export type HoloOptions = {
  world: () => HoloWorld;
  /** Called with the selected building's numbers, refreshed about once a second, or null. */
  onSelect: (s: BuildingState | null) => void;
  /** A person on the street was clicked, or the click missed every person. */
  onPerson: (p: PersonGlance | null) => void;
  /** Follow mode asks the camera controller to look here. The layer does not move the camera. */
  onTrack?: (lng: number, lat: number) => void;
  container: HTMLElement;
  clockSec: () => number;
};

type GpuTile = {
  key: string;
  mesh: TileMesh;
  lod: number;
  frame: Frame;
  born: number;
  lastWanted: number;
  vaoFill: WebGLVertexArrayObject;
  vaoWire: WebGLVertexArrayObject;
  vaoGround: WebGLVertexArrayObject;
  vaoLines: WebGLVertexArrayObject;
  bufs: WebGLBuffer[];
  nFill: number;
  nWire: number;
  nGround: number;
  nLines: number;
  bytes: number;
  dist: number;
};

/* ------------------------------------------------------------------ shaders */

const FLAT_VS = `${V3}
layout(location=0) in vec4 a_g;
uniform mat4 u_mvp;
uniform vec2 u_off;
uniform float u_unit;
uniform float u_z;
${LOGZ}
out vec3 v_pos;
flat out float v_cls;
void main() {
  vec3 p = vec3(a_g.xy * u_unit + u_off, u_z);
  v_pos = p;
  v_cls = a_g.z;
  gl_Position = u_mvp * vec4(p, 1.0);
  applyLogZ();
}`;

const FILLFLAT_FS = `${V3}
precision highp float;
in vec3 v_pos;
flat in float v_cls;
uniform vec3 u_focus;
uniform float u_time;
uniform float u_flick;
uniform float u_tf;
out vec4 o;
void main() {
  float fade = (1.0 - smoothstep(2200.0, 9000.0, length(v_pos.xy - u_focus.xy))) * u_tf;
  vec3 c; float a;
  if (v_cls < 1.5) {            // water
    c = vec3(0.04, 0.16, 0.42); a = 0.82;
  } else if (v_cls < 2.5) {     // park
    c = vec3(0.04, 0.28, 0.18); a = 0.55;
  } else if (v_cls < 3.5) {     // hospital / school grounds
    c = vec3(0.28, 0.2, 0.05); a = 0.42;
  } else {                      // apron
    c = vec3(0.12, 0.16, 0.3); a = 0.62;
  }
  o = vec4(c * a * fade, a * fade);
}`;

const LINE_FS = `${V3}
precision highp float;
in vec3 v_pos;
flat in float v_cls;
uniform vec3 u_focus;
uniform float u_time;
uniform float u_flick;
uniform float u_tf;
out vec4 o;
void main() {
  float d = length(v_pos.xy - u_focus.xy);
  float fade = (1.0 - smoothstep(1500.0, 8000.0, d)) * u_tf;
  vec3 c; float k;
  if (v_cls < 1.5)      { c = vec3(1.00, 0.62, 0.28); k = 0.85; }  // motorway
  else if (v_cls < 2.5) { c = vec3(0.55, 0.86, 1.00); k = 0.9; }   // primary
  else if (v_cls < 3.5) { c = vec3(0.50, 0.78, 1.00); k = 0.72; }  // secondary
  else if (v_cls < 4.5) { c = vec3(0.42, 0.66, 0.98); k = 0.5; }   // minor
  else if (v_cls < 5.5) { c = vec3(0.35, 0.55, 0.90); k = 0.28; }  // path
  else if (v_cls < 6.5) { c = vec3(1.00, 0.76, 0.30); k = 0.7; }   // rail
  else if (v_cls < 7.5) { c = vec3(0.22, 0.52, 1.00); k = 0.7; }   // waterway
  else if (v_cls < 8.5) { c = vec3(0.40, 0.70, 1.00); k = 0.85; }  // shoreline
  else                  { c = vec3(0.92, 0.94, 1.00); k = 0.85; }  // runway
  float tw = 0.9 + 0.1 * u_flick * sin(u_time * 2.0 + v_pos.x * 0.03 + v_pos.y * 0.02);
  o = vec4(c * k * fade * tw, k * fade * 0.6);
}`;

const GROUND_VS = `${V3}
layout(location=0) in vec2 a_xy;
uniform mat4 u_mvp;
uniform vec2 u_focus2;
uniform float u_r;
${LOGZ}
out vec3 v_pos;
void main() {
  vec3 p = vec3(u_focus2 + a_xy * u_r, 0.0);
  v_pos = p;
  gl_Position = u_mvp * vec4(p, 1.0);
  applyLogZ();
}`;

const GROUND_FS = `${V3}
precision highp float;
in vec3 v_pos;
uniform vec3 u_focus;
uniform float u_time;
uniform float u_tf;
out vec4 o;
float gridLine(vec2 p, float spacing, float px) {
  vec2 g = p / spacing;
  vec2 d = abs(fract(g - 0.5) - 0.5) / max(fwidth(g), vec2(1e-5));
  return 1.0 - min(min(d.x, d.y) / px, 1.0);
}
void main() {
  vec2 p = v_pos.xy;
  float dist = length(p - u_focus.xy);
  float pix = max(fwidth(p.x), fwidth(p.y));          // metres per pixel
  // Fine dot matrix every 12 m.
  vec2 q = fract(p / 12.0) - 0.5;
  float dd = length(q) * 12.0;
  float r = max(0.55, pix * 0.7);
  // The 12 m dots only exist in a middle band. On the street they crawl against the buildings,
  // and past a couple of metres per pixel each dot is one flickering pixel.
  float dotBand = smoothstep(0.55, 1.15, pix) * (1.0 - smoothstep(1.6, 3.2, pix));
  float dots = (1.0 - smoothstep(r - pix * 0.6, r + pix * 0.6, dd)) * dotBand;
  float minor = gridLine(p, 100.0, 1.6) * smoothstep(0.45, 1.1, pix) * (1.0 - smoothstep(18.0, 48.0, pix));
  float major = gridLine(p, 500.0, 2.2) * 0.55;
  float far = 1.0 - smoothstep(1800.0, 9000.0, dist);
  // This quad is one loaded tile. It fades in with that tile, and it never
  // paints the parts of the view whose tiles have not arrived.
  float arrive = far * u_tf;
  vec3 glow = vec3(0.45, 0.62, 1.0) * dots * 0.16;
  glow += vec3(0.45, 0.62, 1.0) * minor * 0.1;
  glow += vec3(1.0, 0.42, 0.18) * major * 0.28;
  vec3 dark = vec3(0.012, 0.028, 0.06);
  // Opaque once the tile is in. A veil over the street map beats against it while panning.
  float plate = arrive;
  vec3 rgb = dark * plate + glow * arrive;
  float lines = clamp(max(glow.r, max(glow.g, glow.b)) * 1.6, 0.0, 0.6) * arrive;
  o = vec4(rgb, max(plate, lines));
}`;

const POINT_VS = `${V3}
layout(location=0) in vec3 a_p;
layout(location=1) in float a_state;
layout(location=2) in float a_alpha;
layout(location=3) in float a_head;
uniform mat4 u_mvp;
uniform float u_ptScale;
${LOGZ}
out float v_state;
out float v_alpha;
out float v_head;
void main() {
  vec4 c = u_mvp * vec4(a_p, 1.0);
  gl_Position = c;
  applyLogZ();
  float boost = a_state > 1.5 && a_state < 2.5 ? 1.25 : 1.0;
  // An ant on the pavement: a few pixels, with a heading tick, so a block reads as a crowd.
  gl_PointSize = clamp(160.0 * boost / sqrt(max(c.w, 1.0)), 5.0, 12.0) * u_ptScale;
  v_state = a_state;
  v_alpha = a_alpha;
  v_head = a_head;
}`;

const POINT_FS = `${V3}
precision mediump float;
in float v_state;
in float v_alpha;
in float v_head;
uniform vec3 u_state[6];
uniform float u_tf;
out vec4 o;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float r = length(c);
  if (r > 1.0) discard;
  float body = smoothstep(1.0, 0.45, r);
  float edge = smoothstep(0.55, 0.92, r);
  float co = cos(v_head);
  float si = sin(v_head);
  vec2 d = vec2(c.x * co + c.y * si, -c.x * si + c.y * co);
  float tick = (1.0 - smoothstep(0.08, 0.22, abs(d.x))) * smoothstep(0.12, 0.28, d.y) * (1.0 - smoothstep(0.78, 0.98, d.y));
  int s = int(v_state + 0.5);
  vec3 col = u_state[s];
  // Well people are pale, so they show on the dark street. Sick colours stay as they are.
  if (s == 0) col = mix(col, vec3(1.0), 0.72);
  col = mix(vec3(0.02, 0.035, 0.06), col, 1.0 - edge);
  col = mix(col, vec3(0.95, 0.97, 1.0), tick);
  float k = body * v_alpha * u_tf;
  o = vec4(col * k, k);
}`;

const LINE2_VS = `${V3}
layout(location=0) in vec3 a_p;
layout(location=1) in float a_t;
layout(location=2) in float a_state;
uniform mat4 u_mvp;
${LOGZ}
out float v_t;
out float v_state;
void main() {
  gl_Position = u_mvp * vec4(a_p, 1.0);
  applyLogZ();
  v_t = a_t;
  v_state = a_state;
}`;

const LINE2_FS = `${V3}
precision mediump float;
in float v_t;
in float v_state;
uniform vec3 u_state[6];
uniform float u_mode;
uniform float u_time;
uniform float u_tf;
out vec4 o;
void main() {
  vec3 col = u_state[int(v_state + 0.5)];
  float a;
  if (u_mode < 0.5) {
    a = v_t * 0.75;
  } else {
    float ph = fract(v_t - u_time * 0.22);
    a = 0.16 + 0.84 * exp(-pow(ph - 0.12, 2.0) * 60.0);
    col = mix(col, vec3(1.0), 0.45);
  }
  o = vec4(col * a * u_tf, a * u_tf * 0.7);
}`;

const FULL_VS = `${V3}
out vec2 v_uv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v_uv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const DOWN_FS = `${V3}
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_px;
out vec4 o;
void main() {
  vec4 c = texture(u_src, v_uv + u_px * vec2(-1.5, -1.5)) + texture(u_src, v_uv + u_px * vec2(1.5, -1.5))
         + texture(u_src, v_uv + u_px * vec2(-1.5, 1.5)) + texture(u_src, v_uv + u_px * vec2(1.5, 1.5));
  o = c * 0.25;
}`;

const BLUR_FS = `${V3}
precision mediump float;
in vec2 v_uv;
uniform sampler2D u_src;
uniform vec2 u_dir;
out vec4 o;
void main() {
  vec4 c = texture(u_src, v_uv) * 0.2270270270;
  c += (texture(u_src, v_uv + u_dir * 1.3846153846) + texture(u_src, v_uv - u_dir * 1.3846153846)) * 0.3162162162;
  c += (texture(u_src, v_uv + u_dir * 3.2307692308) + texture(u_src, v_uv - u_dir * 3.2307692308)) * 0.0702702703;
  o = c;
}`;

const COMP_FS = `${V3}
precision highp float;
in vec2 v_uv;
uniform sampler2D u_scene;
uniform sampler2D u_blur;
uniform sampler2D u_depth;
uniform vec2 u_proj;       // projection matrix [10], [14]
uniform float u_focusDepth;
uniform float u_fade;
uniform float u_time;
uniform float u_flick;
uniform float u_bloom;
uniform float u_dof;
uniform vec2 u_res;
out vec4 o;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // The scene buffer is the canvas size. Sample texel centres so a 1px edge does not
  // blend with its neighbour and crawl as the camera moves.
  vec2 uv = (floor(gl_FragCoord.xy) + 0.5) / max(u_res, vec2(1.0));
  vec4 sharp = texture(u_scene, uv);
  vec4 soft = texture(u_blur, v_uv);
  float zn = texture(u_depth, uv).r * 2.0 - 1.0;
  float d = u_proj.y / (zn + u_proj.x);
  // Depth of field stays off unless asked. The buffer is logarithmic, and treating it
  // as a normal perspective depth paints a soft copy over the sharp one in patches.
  float coc = u_dof * (smoothstep(u_focusDepth * 1.15, u_focusDepth * 3.4, d) * 0.95
            + smoothstep(u_focusDepth * 0.5, u_focusDepth * 0.12, d) * 0.5);
  vec4 c = mix(sharp, soft, clamp(coc, 0.0, 1.0));
  // High threshold: only real highlights bloom. Building fills sit under it.
  float lum = max(max(soft.r, soft.g), soft.b);
  float bloom = smoothstep(0.45, 0.85, lum) * u_bloom;
  c.rgb += soft.rgb * bloom;
  c.a = min(1.0, c.a + lum * bloom * 0.25);
  // Scanlines stay faint and slow. The fast term is the flicker, and it is off unless asked for.
  float y = gl_FragCoord.y;
  float scanAmt = min(u_flick, 0.22);
  float twitch = step(0.5, u_flick);
  float lines = 1.0 - scanAmt * 0.035 * (0.5 + 0.5 * sin(y * 1.15 + u_time * 1.6));
  float band = exp(-pow((fract(v_uv.y - u_time * 0.025) - 0.5) / 0.02, 2.0)) * 0.04 * scanAmt;
  float fl = 1.0 + twitch * (0.012 * sin(u_time * 18.0) + 0.008 * (hash(vec2(floor(u_time * 8.0), 3.0)) - 0.5));
  c.rgb = c.rgb * lines * fl + c.rgb * band;
  o = c * u_fade;
}`;

/* ------------------------------------------------------------------ helpers */

function stateColors(id: PaletteId): Float32Array {
  const p = PALETTES[id];
  const out = new Float32Array(18);
  const list = [p.neutral, p.light, p.serious, p.recovered, p.dead];
  list.forEach((hex, i) => out.set(hexToRgb(hex), i * 3));
  // 5: supply routes
  out.set([0.3, 0.95, 0.85], 15);
  return out;
}

/* ------------------------------------------------------------------ layer */

export class HologramCityLayer implements CustomLayerInterface {
  id = "pp-hologram-city";
  type = "custom" as const;
  renderingMode = "2d" as const;

  private map: MapLibreMap | null = null;
  private gl: GL | null = null;
  private opts: HoloOptions;
  private overlay: HologramOverlay;

  private worker: Worker | null = null;
  private template: string | null = null;
  private templateTried = 0;
  private nextReq = 1;
  private inflight = new Map<number, { key: string; lod: number }>();
  private queue: { key: string; z: number; x: number; y: number; lod: number; dist: number }[] = [];
  /** Meshes waiting for a quiet frame. One upload per frame, so a burst cannot stall the picture. */
  private uploadQueue: TileMesh[] = [];
  private tiles = new Map<string, GpuTile>();
  private idCursor = 1;
  private lastWantedAt = 0;
  private scanZoom = 0;
  private scanLng = 0;
  private scanLat = 0;
  private gpuBytes = 0;

  private progs: Record<string, Prog | null> = {};
  private quadBuf: WebGLBuffer | null = null;
  private quadIdx: WebGLBuffer | null = null;
  private quadCount = 0;
  private quadVao: WebGLVertexArrayObject | null = null;
  private emptyVao: WebGLVertexArrayObject | null = null;
  private dynBuf: WebGLBuffer | null = null;
  private dynVao: WebGLVertexArrayObject | null = null;
  private trailBuf: WebGLBuffer | null = null;
  private trailVao: WebGLVertexArrayObject | null = null;
  private arcBuf: WebGLBuffer | null = null;
  private arcVao: WebGLVertexArrayObject | null = null;
  private arcVerts = 0;

  private fbo: WebGLFramebuffer | null = null;
  private sceneTex: WebGLTexture | null = null;
  private depthTex: WebGLTexture | null = null;
  private blurFbo: [WebGLFramebuffer | null, WebGLFramebuffer | null] = [null, null];
  private blurTex: [WebGLTexture | null, WebGLTexture | null] = [null, null];
  private fw = 0;
  private fh = 0;

  // Frame origin (mercator) and metric scale at it.
  private ox = 0;
  private oy = 0;
  private mpm = 1;
  private haveOrigin = false;

  private mvp = new Float64Array(16);
  private mvp32 = new Float32Array(16);
  private cam = { x: 0, y: 0, z: 0 };
  private focus = { x: 0, y: 0 };
  private focusDepth = 1000;

  private fade = 0;
  private flick = 1;
  private palette: PaletteId = "standard";
  private stateCols = stateColors("standard");
  private unsub: (() => void) | null = null;

  private crowd = new CityCrowd();
  private agentBuf = new Float32Array(MAX_AGENTS * 6);
  private linkBuf = new Float32Array(8000);
  private followId: string | null = null;
  private readonly stopFollow = () => {
    this.followId = null;
  };
  private trailData = new Float32Array(MAX_TRAIL_VERTS * 5);
  private lastFrame = 0;
  private activity: Activity = { hour: 9, weekend: false, flow: 0.5, outbound: true };
  private shares: CityShares = NO_SHARES;
  private visualShares: CityShares = NO_SHARES;
  private tickAt = 0;
  private chainsAt = 0;
  private chainCount = 0;

  private selId = -1;
  private hoverId = -1;
  private selKey = "";
  private selIndex = -1;
  private hoverTimer = 0;
  private pendingHover: { x: number; y: number } | null = null;
  private selectedPush = 0;
  private lastPolicy = { distancing: 0, travelReduction: 0, schoolClosed: false };

  /** Test hook: pins the local hour (0 to 24) so the day cycle can be inspected while paused. */
  forceHour: number | null = null;
  /** Test hook: scales the density model, to force generated blocks where OpenStreetMap is dense. */
  densityBoost = 1;
  /** Test hook: forget every loaded tile so the next frame fetches them again. */
  reloadTiles() {
    for (const key of [...this.tiles.keys()]) this.dropTile(key);
    this.lastWantedAt = 0;
    this.map?.triggerRepaint();
  }
  /** Test hook: pins the infection shares so the colours can be inspected on a clean scenario. */
  forceShares: CityShares | null = null;

  /** One light figure at the camera target. Absent on the live map until a review page sets it. */
  private figureMesh: FigureMesh | null = null;
  private figureVaoFill: WebGLVertexArrayObject | null = null;
  private figureVaoWire: WebGLVertexArrayObject | null = null;
  private figureBufs: WebGLBuffer[] = [];
  private figurePx = 0;
  onFigurePixels: (px: number) => void = () => undefined;

  setFigure(mesh: FigureMesh) {
    this.figureMesh = mesh;
    if (this.gl) this.uploadFigure(this.gl);
    this.map?.triggerRepaint();
  }

  stats: HoloStats = { tiles: 0, loading: 0, buildings: 0, generated: 0, agents: 0, walking: 0, fade: 0, gpuMb: 0 };
  /** Draw calls and milliseconds of the last hologram frame, for the dev overlay. */
  draws = 0;
  frameMs = 0;
  private depthFar = 100000;
  private wanted = new Set<string>();
  private listening = false;
  private chip: HTMLDivElement | null = null;

  constructor(opts: HoloOptions) {
    this.opts = opts;
    this.overlay = new HologramOverlay(opts.container);
    const chip = document.createElement("div");
    chip.setAttribute("role", "tooltip");
    chip.hidden = true;
    chip.style.position = "absolute";
    chip.style.zIndex = "6";
    chip.style.pointerEvents = "none";
    chip.style.padding = "4px 8px";
    chip.style.borderRadius = "6px";
    chip.style.border = "1px solid rgba(94, 234, 212, 0.35)";
    chip.style.background = "rgba(5, 8, 14, 0.94)";
    chip.style.color = "#e7fff8";
    chip.style.font = "12px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace";
    chip.style.whiteSpace = "nowrap";
    opts.container.appendChild(chip);
    this.chip = chip;
  }

  /* ---------------------------------------------------------- lifecycle */

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    if (!("createVertexArray" in gl)) return;
    this.map = map;
    this.gl = gl as GL;
    map.on("dragstart", this.stopFollow);
    map.on("wheel", this.stopFollow);
    const g = this.gl;

    const pick = (name: string, p: Prog | null) => {
      this.progs[name] = p;
    };
    const bu = ["u_mvp", "u_off", "u_unit", "u_far", "u_cam", "u_focus", "u_time", "u_flick", "u_sel", "u_hover", "u_tf", "u_kind"];
    pick("bFill", program(g, BLD_VS, FILL_FS, bu));
    pick("bWire", program(g, BLD_VS, WIRE_FS, bu));
    pick("bDepth", program(g, BLD_VS, DEPTH_FS, ["u_mvp", "u_off", "u_unit", "u_far"]));
    const fu = ["u_mvp", "u_off", "u_unit", "u_far", "u_z", "u_focus", "u_time", "u_flick", "u_tf"];
    pick("flat", program(g, FLAT_VS, FILLFLAT_FS, fu));
    pick("lines", program(g, FLAT_VS, LINE_FS, fu));
    pick("ground", program(g, GROUND_VS, GROUND_FS, ["u_mvp", "u_far", "u_focus2", "u_r", "u_focus", "u_time", "u_tf"]));
    pick("points", program(g, POINT_VS, POINT_FS, ["u_mvp", "u_far", "u_ptScale", "u_state", "u_tf"]));
    pick("line2", program(g, LINE2_VS, LINE2_FS, ["u_mvp", "u_far", "u_state", "u_mode", "u_time", "u_tf"]));
    pick("down", program(g, FULL_VS, DOWN_FS, ["u_src", "u_px"]));
    pick("blur", program(g, FULL_VS, BLUR_FS, ["u_src", "u_dir"]));
    pick("comp", program(g, FULL_VS, COMP_FS, [
      "u_scene", "u_blur", "u_depth", "u_proj", "u_focusDepth", "u_fade", "u_time", "u_flick", "u_bloom", "u_dof", "u_res",
    ]));

    // A single quad the size of a tile has corners behind a street camera. Some
    // clippers then drop the whole triangle and the plate never appears, so the
    // plate is a grid of blocks that sit in front of the camera.
    const cells = 16;
    const edge = cells + 1;
    const xy = new Float32Array(edge * edge * 2);
    const idx = new Uint16Array(cells * cells * 6);
    let vp = 0;
    for (let y = 0; y < edge; y++) {
      for (let x = 0; x < edge; x++) {
        xy[vp++] = -1 + (2 * x) / cells;
        xy[vp++] = -1 + (2 * y) / cells;
      }
    }
    let ip = 0;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const i = y * edge + x;
        idx[ip++] = i;
        idx[ip++] = i + 1;
        idx[ip++] = i + edge;
        idx[ip++] = i + 1;
        idx[ip++] = i + edge + 1;
        idx[ip++] = i + edge;
      }
    }
    this.quadBuf = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, this.quadBuf);
    g.bufferData(g.ARRAY_BUFFER, xy, g.STATIC_DRAW);
    this.quadIdx = g.createBuffer();
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.quadIdx);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
    this.quadCount = idx.length;
    this.quadVao = g.createVertexArray();
    g.bindVertexArray(this.quadVao);
    g.bindBuffer(g.ARRAY_BUFFER, this.quadBuf);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.quadIdx);
    this.emptyVao = g.createVertexArray();

    const dyn = (stride: number, attrs: [number, number, number][]) => {
      const buf = g.createBuffer();
      const vao = g.createVertexArray();
      g.bindVertexArray(vao);
      g.bindBuffer(g.ARRAY_BUFFER, buf);
      for (const [loc, size, off] of attrs) {
        g.enableVertexAttribArray(loc);
        g.vertexAttribPointer(loc, size, g.FLOAT, false, stride, off);
      }
      return { buf, vao };
    };
    const a = dyn(24, [[0, 3, 0], [1, 1, 12], [2, 1, 16], [3, 1, 20]]);
    this.dynBuf = a.buf;
    this.dynVao = a.vao;
    const t = dyn(20, [[0, 3, 0], [1, 1, 12], [2, 1, 16]]);
    this.trailBuf = t.buf;
    this.trailVao = t.vao;
    const c = dyn(20, [[0, 3, 0], [1, 1, 12], [2, 1, 16]]);
    this.arcBuf = c.buf;
    this.arcVao = c.vao;
    g.bindVertexArray(null);

    if (typeof Worker !== "undefined" && !this.worker) {
      this.worker = new Worker(new URL("../../lib/hologram/tile.worker.ts", import.meta.url));
      this.worker.onmessage = (e: MessageEvent<WorkerReply>) => this.onWorker(e.data);
    }

    const canvasEl = map.getCanvas();
    const onLost = (e: Event) => {
      e.preventDefault();
      this.forgetGpu();
    };
    if (!this.listening) canvasEl.addEventListener("webglcontextlost", onLost);

    const syncPrefs = () => {
      const p = getPrefs();
      // Flicker is off unless asked for. Reduce motion removes scanlines as well.
      this.flick = hologramFlicker(p);
      if (p.palette !== this.palette) {
        this.palette = p.palette;
        this.stateCols = stateColors(p.palette);
      }
      map.triggerRepaint();
    };
    syncPrefs();
    if (!this.unsub) this.unsub = subscribePrefs(syncPrefs);
    if (this.listening) return;
    this.listening = true;

    const canvas = map.getCanvasContainer();
    const onMove = (e: MouseEvent) => {
      if (this.fade < 0.5) return;
      const r = canvas.getBoundingClientRect();
      this.pendingHover = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (!this.hoverTimer) this.hoverTimer = window.setTimeout(() => this.runHover(), 70);
    };
    const onLeave = () => {
      this.pendingHover = null;
      this.hideChip();
      if (this.hoverId !== -1) {
        this.hoverId = -1;
        map.triggerRepaint();
      }
      map.getCanvas().style.cursor = "";
    };
    const onClick = (e: { point: { x: number; y: number } }) => {
      if (this.fade < 0.55) return;
      this.selectAt(e.point.x, e.point.y);
    };
    canvas.addEventListener("mousemove", onMove);
    canvas.addEventListener("mouseleave", onLeave);
    map.on("click", onClick);
    // The tile address is known before the camera reaches the city, so the first buildings
    // do not wait on a style request.
    void this.ensureTemplate();
    this.teardown = () => {
      canvas.removeEventListener("mousemove", onMove);
      canvas.removeEventListener("mouseleave", onLeave);
      map.off("click", onClick);
    };
  }

  private teardown: (() => void) | null = null;

  onRemove(_map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    const g = gl as GL;
    this.map?.off("dragstart", this.stopFollow);
    this.map?.off("wheel", this.stopFollow);
    this.teardown?.();
    this.unsub?.();
    this.worker?.terminate();
    this.worker = null;
    for (const t of this.tiles.values()) this.freeTile(g, t);
    this.tiles.clear();
    for (const p of Object.values(this.progs)) if (p) g.deleteProgram(p.p);
    this.dropFigure(g);
    for (const b of [this.quadBuf, this.quadIdx, this.dynBuf, this.trailBuf, this.arcBuf]) if (b) g.deleteBuffer(b);
    for (const v of [this.quadVao, this.emptyVao, this.dynVao, this.trailVao, this.arcVao]) if (v) g.deleteVertexArray(v);
    this.freeTargets(g);
    this.overlay.dispose();
    this.chip?.remove();
    this.chip = null;
    window.clearTimeout(this.hoverTimer);
    this.map = null;
    this.gl = null;
  }

  /** Debug and test hook: the layer's current numbers. */
  get debug() {
    return {
      tiles: this.tiles,
      crowd: this.crowd,
      frame: { ox: this.ox, oy: this.oy, mpm: this.mpm },
      fade: this.fade,
      cam: this.cam,
    };
  }

  /* ---------------------------------------------------------- tiles */

  private origin(lng: number, lat: number) {
    // Snapped to 100 m so the ground grid keeps its phase when the frame is moved.
    const mpm = mercPerMetre(lat);
    const step = 100 * mpm;
    this.ox = Math.round(mercX(lng) / step) * step;
    this.oy = Math.round(mercY(lat) / step) * step;
    this.mpm = mpm;
    this.haveOrigin = true;
    for (const t of this.tiles.values()) {
      t.frame = this.frameOf(t.mesh.z, t.mesh.x, t.mesh.y);
      this.crowd.setFrame(t.key, t.frame);
    }
  }

  private frameOf(z: number, x: number, y: number): Frame {
    const n = 2 ** z;
    return {
      offX: (x / n - this.ox) / this.mpm,
      offY: (y / n - this.oy) / this.mpm,
      unit: 1 / (4096 * n) / this.mpm,
    };
  }

  private async ensureTemplate() {
    if (this.template) return;
    // templateTried starts at 0, and performance.now() is still under 4000 on the
    // first frames. A bare subtraction would skip the only attempt, then a still
    // camera would never ask again.
    if (this.templateTried > 0 && performance.now() - this.templateTried < 4000) return;
    this.templateTried = performance.now();
    try {
      const res = await fetch(TEMPLATE_URL);
      const tj = (await res.json()) as { tiles?: string[] };
      if (tj.tiles?.[0]) {
        this.template = tj.tiles[0];
        // The scan that queued these tiles ran before the address existed.
        this.pump();
        this.lastWantedAt = 0;
      }
      this.map?.triggerRepaint();
    } catch {
      /* try again in a few seconds */
    }
  }

  /** Which tiles the camera needs now, nearest first, with the detail each should have. */
  private updateWanted(now: number) {
    const map = this.map;
    if (!map || now - this.lastWantedAt < 140) return;
    const zoom = map.getZoom();
    const c = map.getCenter();
    // A heavy frame can skip the scan while the camera is still. A move has to
    // ask for the tiles that are about to slide into view, or that edge stays blank.
    const moved =
      Math.abs(zoom - this.scanZoom) > 0.04 ||
      Math.abs(c.lng - this.scanLng) > 0.003 ||
      Math.abs(c.lat - this.scanLat) > 0.003;
    if (this.frameMs >= 20 && this.tiles.size > 0 && !moved) return;
    this.scanZoom = zoom;
    this.scanLng = c.lng;
    this.scanLat = c.lat;
    this.lastWantedAt = now;
    if (zoom < LOAD_FROM) return;
    void this.ensureTemplate();
    if (!this.haveOrigin) this.origin(c.lng, c.lat);
    // Re-centre the frame when the camera has drifted far from it.
    const cm = { x: (mercX(c.lng) - this.ox) / this.mpm, y: (mercY(c.lat) - this.oy) / this.mpm };
    if (Math.hypot(cm.x, cm.y) > 7000) this.origin(c.lng, c.lat);

    const mpu = metresPerUnit(TILE_ZOOM, c.lat);
    const tileM = mpu * 4096;
    const ct = tileOf(c.lng, c.lat, TILE_ZOOM);
    const R = zoom < 12 ? 5 : 6;
    const canvas = map.getCanvas();
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const cand: { x: number; y: number; d: number }[] = [];
    const nT = 2 ** TILE_ZOOM;
    // Where in its tile the camera target sits, so distances are to the tile edge: a tile the
    // camera is standing in has distance zero even when its centre is far off screen.
    const fx = mercX(c.lng) * nT - ct.x, fy = mercY(c.lat) * nT - ct.y;
    for (let dx = -R; dx <= R; dx++) {
      for (let dy = -R; dy <= R; dy++) {
        const x = ct.x + dx, y = ct.y + dy;
        if (y < 0 || y >= nT) continue;
        const tx = ((x % nT) + nT) % nT;
        const ex = Math.max(0, dx - fx, fx - (dx + 1));
        const ey = Math.max(0, dy - fy, fy - (dy + 1));
        const d = Math.hypot(ex, ey) * tileM;
        // Beyond the atmospheric fade there is nothing to draw. Skip the projection test.
        if (d > 7000) continue;
        // Keep what the screen can see, with a margin so tiles are ready before they slide in.
        // A tile is judged by the box around its corners and centre, not by its centre alone.
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        let any = d === 0;
        if (!any) {
          for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5]] as const) {
            const p = map.project([lngOf((x + u) / nT), latOf((y + v) / nT)]);
            x0 = Math.min(x0, p.x);
            x1 = Math.max(x1, p.x);
            y0 = Math.min(y0, p.y);
            y1 = Math.max(y1, p.y);
          }
          any = x1 > -0.45 * W && x0 < 1.45 * W && y1 > -0.5 * H && y0 < 1.6 * H;
        }
        if (any) cand.push({ x: tx, y, d });
      }
    }
    cand.sort((a, b) => a.d - b.d);
    const wanted = cand.slice(0, MAX_TILES);
    const lodZoom = zoom >= 13 ? 0 : zoom >= 12.3 ? 1 : 2;
    const seen = new Set<string>();
    this.queue = [];
    for (const w of wanted) {
      const key = tileKey(TILE_ZOOM, w.x, w.y);
      seen.add(key);
      const lodD = w.d < 1400 ? 0 : w.d < 3400 ? 1 : 2;
      const lod = Math.max(lodD, lodZoom);
      const have = this.tiles.get(key);
      if (have) {
        have.lastWanted = now;
        have.dist = w.d;
      }
      const busy = [...this.inflight.values()].some((r) => r.key === key && r.lod === lod);
      if ((!have || have.lod !== lod) && !busy) this.queue.push({ key, z: TILE_ZOOM, x: w.x, y: w.y, lod, dist: w.d });
    }
    this.wanted = seen;
    this.pump();
    // Never drop the tile under the camera: it is the parent the view stands on
    // while its neighbours stream in. Everything else waits, then goes oldest-first.
    const centerKey = tileKey(TILE_ZOOM, ((ct.x % nT) + nT) % nT, ct.y);
    const spare = [...this.tiles.entries()].filter(([key]) => key !== centerKey && !seen.has(key));
    spare.sort((a, b) => a[1].lastWanted - b[1].lastWanted);
    for (const [key, t] of spare) {
      const idle = now - t.lastWanted;
      if (idle > 20000 || (this.gpuBytes > GPU_BUDGET && idle > 1500)) this.dropTile(key);
    }
  }

  private pump() {
    const tmpl = this.template;
    if (!tmpl || !this.worker) return;
    this.queue.sort((a, b) => a.dist - b.dist);
    while (this.inflight.size < MAX_INFLIGHT && this.queue.length) {
      const q = this.queue.shift()!;
      const id = this.nextReq++;
      this.inflight.set(id, { key: q.key, lod: q.lod });
      const lat = tileCentreLat(q.z, q.y);
      const lng = lngOf((q.x + 0.5) / 2 ** q.z);
      const have = this.tiles.get(q.key);
      const req: TileRequest = {
        type: "tile",
        id,
        template: tmpl,
        z: q.z,
        x: q.x,
        y: q.y,
        lod: q.lod,
        idBase: have ? have.mesh.bInfo[B.id]! : this.idCursor,
        density: densityAt(lng, lat) * this.densityBoost,
        lat,
        routes: q.lod === 0 && !have?.mesh.routeOff.length ? 170 : q.lod === 0 ? 170 : 0,
      };
      if (!have) this.idCursor += 60000;
      this.worker.postMessage(req);
    }
  }

  private onWorker(msg: WorkerReply) {
    if (msg.type === "template") return;
    const info = this.inflight.get(msg.id);
    this.inflight.delete(msg.id);
    if (msg.type === "error") {
      // Try the same tile again shortly; a flaky network should not leave a hole.
      window.setTimeout(() => this.map && (this.lastWantedAt = 0), 600);
      this.map?.triggerRepaint();
      return;
    }
    if (!info || !this.gl || !this.map) return;
    // The camera left this tile while it was in flight. Drop the mesh; do not upload it.
    if (this.wanted.size > 0 && !this.wanted.has(info.key)) {
      this.pump();
      this.map.triggerRepaint();
      return;
    }
    const queued = this.uploadQueue.findIndex((m) => m.key === msg.mesh.key);
    if (queued >= 0) this.uploadQueue[queued] = msg.mesh;
    else this.uploadQueue.push(msg.mesh);
    this.pump();
    this.map.triggerRepaint();
  }

  /** Upload a single mesh. Called from the draw loop so it cannot pile up ahead of a frame. */
  private drainUpload() {
    if (!this.gl || (this.frameMs >= 28 && this.tiles.size > 0)) return;
    let skipped = 0;
    while (this.uploadQueue.length && skipped < 8) {
      const mesh = this.uploadQueue.shift()!;
      if (this.wanted.size > 0 && !this.wanted.has(mesh.key)) {
        skipped++;
        continue;
      }
      this.uploadTile(mesh);
      return;
    }
  }

  private uploadTile(mesh: TileMesh) {
    const g = this.gl!;
    const old = this.tiles.get(mesh.key);
    if (!this.haveOrigin) {
      const lat = tileCentreLat(mesh.z, mesh.y);
      this.origin(lngOf((mesh.x + 0.5) / 2 ** mesh.z), lat);
    }
    const mkBuf = (target: number, data: ArrayBufferView) => {
      const b = g.createBuffer()!;
      g.bindBuffer(target, b);
      g.bufferData(target, data, g.STATIC_DRAW);
      return b;
    };
    const bufs: WebGLBuffer[] = [];
    // Buildings: fill and wire share vertex buffers; each has its own index buffer.
    const bv = mkBuf(g.ARRAY_BUFFER, mesh.bVerts);
    const bi = mkBuf(g.ARRAY_BUFFER, mesh.bIds);
    const fillIdx = mkBuf(g.ELEMENT_ARRAY_BUFFER, mesh.bFill);
    const wireIdx = mkBuf(g.ELEMENT_ARRAY_BUFFER, mesh.bWire);
    bufs.push(bv, bi, fillIdx, wireIdx);
    const bld = (idx: WebGLBuffer) => {
      const vao = g.createVertexArray()!;
      g.bindVertexArray(vao);
      g.bindBuffer(g.ARRAY_BUFFER, bv);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 4, g.SHORT, false, 8, 0);
      g.bindBuffer(g.ARRAY_BUFFER, bi);
      g.enableVertexAttribArray(1);
      g.vertexAttribPointer(1, 1, g.FLOAT, false, 4, 0);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, idx);
      return vao;
    };
    const vaoFill = bld(fillIdx);
    const vaoWire = bld(wireIdx);

    const gv = mkBuf(g.ARRAY_BUFFER, mesh.gVerts);
    const gi = mkBuf(g.ELEMENT_ARRAY_BUFFER, mesh.gFill);
    const lv = mkBuf(g.ARRAY_BUFFER, mesh.lVerts);
    bufs.push(gv, gi, lv);
    const vaoGround = g.createVertexArray()!;
    g.bindVertexArray(vaoGround);
    g.bindBuffer(g.ARRAY_BUFFER, gv);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 4, g.SHORT, false, 8, 0);
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, gi);
    const vaoLines = g.createVertexArray()!;
    g.bindVertexArray(vaoLines);
    g.bindBuffer(g.ARRAY_BUFFER, lv);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 4, g.SHORT, false, 8, 0);
    g.bindVertexArray(null);

    const bytes =
      mesh.bVerts.byteLength + mesh.bIds.byteLength + mesh.bFill.byteLength + mesh.bWire.byteLength +
      mesh.gVerts.byteLength + mesh.gFill.byteLength + mesh.lVerts.byteLength;
    const now = performance.now();
    const frame = this.frameOf(mesh.z, mesh.x, mesh.y);
    const tile: GpuTile = {
      key: mesh.key,
      mesh,
      lod: mesh.lod,
      frame,
      born: old ? old.born : now,
      lastWanted: now,
      vaoFill,
      vaoWire,
      vaoGround,
      vaoLines,
      bufs,
      nFill: mesh.bFill.length,
      nWire: mesh.bWire.length,
      nGround: mesh.gFill.length,
      nLines: mesh.lVerts.length / 4,
      bytes,
      dist: old?.dist ?? 0,
    };
    if (old) {
      this.freeTile(g, old);
      // Selection survives a change of detail: the index is the same list order only at equal
      // detail, so look the building up again by id.
      if (this.selKey === mesh.key && this.selId >= 0) this.reselect(tile);
    }
    this.tiles.set(mesh.key, tile);
    this.gpuBytes += bytes;
    if (mesh.lod === 0 && !this.crowd.has(mesh.key) && mesh.routeOff.length > 1) {
      const here = this.map?.getCenter();
      const city = here ? findNearestCity(here.lng, here.lat, 45) : null;
      const routes = mesh.routeOff.length - 1;
      const per = city ? streetSample(city.population, city.radiusKm, city.position.lat, routes) : 12;
      this.crowd.addTile(mesh, frame, this.activity.hour, this.activity.weekend, per);
    }
  }

  private freeTile(g: GL, t: GpuTile) {
    for (const b of t.bufs) g.deleteBuffer(b);
    for (const v of [t.vaoFill, t.vaoWire, t.vaoGround, t.vaoLines]) g.deleteVertexArray(v);
    this.gpuBytes -= t.bytes;
  }

  private dropTile(key: string) {
    const t = this.tiles.get(key);
    if (!t || !this.gl) return;
    this.freeTile(this.gl, t);
    this.tiles.delete(key);
    this.crowd.removeTile(key);
    if (this.selKey === key) this.clearSelection();
  }

  /* ---------------------------------------------------------- targets */

  private freeTargets(g: GL) {
    for (const f of [this.fbo, this.blurFbo[0], this.blurFbo[1]]) if (f) g.deleteFramebuffer(f);
    for (const t of [this.sceneTex, this.depthTex, this.blurTex[0], this.blurTex[1]]) if (t) g.deleteTexture(t);
    this.fbo = null;
    this.blurFbo = [null, null];
    this.sceneTex = this.depthTex = null;
    this.blurTex = [null, null];
  }

  private ensureTargets(g: GL, w: number, h: number) {
    if (this.fbo && this.fw === w && this.fh === h) return true;
    this.freeTargets(g);
    this.fw = w;
    this.fh = h;
    const tex = (iw: number, ih: number, internal: number, format: number, type: number, linear: boolean) => {
      const t = g.createTexture()!;
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, internal, iw, ih, 0, format, type, null);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, linear ? g.LINEAR : g.NEAREST);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, linear ? g.LINEAR : g.NEAREST);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      return t;
    };
    this.sceneTex = tex(w, h, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, true);
    this.depthTex = tex(w, h, g.DEPTH_COMPONENT24, g.DEPTH_COMPONENT, g.UNSIGNED_INT, false);
    this.fbo = g.createFramebuffer();
    g.bindFramebuffer(g.FRAMEBUFFER, this.fbo);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.sceneTex, 0);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.TEXTURE_2D, this.depthTex, 0);
    let ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    for (let i = 0; i < 2; i++) {
      this.blurTex[i] = tex(bw, bh, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, true);
      this.blurFbo[i] = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, this.blurFbo[i]);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, this.blurTex[i], 0);
      ok = ok && g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    }
    return ok;
  }

  /* ---------------------------------------------------------- simulation tick (about 4 Hz) */

  private tick(now: number) {
    if (now - this.tickAt < 250) return;
    this.tickAt = now;
    const map = this.map!;
    const c = map.getCenter();
    const w = this.opts.world();
    const city = findNearestCity(c.lng, c.lat, 45);
    this.activity = activityAt(this.opts.clockSec(), w?.scenario.t0Utc ?? "", c.lng);
    if (this.forceHour !== null) {
      this.activity = { ...this.activity, hour: this.forceHour, weekend: false, flow: activityAt(this.forceHour * 3600, "2026-11-16T00:00:00Z", 0).flow, outbound: this.forceHour >= 4.5 && this.forceHour < 14.5 };
    }
    if (w) {
      this.lastPolicy = {
        distancing: w.snap.policy.distancing,
        travelReduction: w.snap.policy.travelReduction,
        schoolClosed: w.snap.policy.schoolClosed,
      };
      if (city) {
        const m = computeCityMetrics(city, w.scenario, w.snap, undefined);
        const pop = Math.max(1, m.population);
        const rs = m.regionId ? w.snap.regions.find((r) => r.regionId === m.regionId) : undefined;
        const tot = rs ? Math.max(1, rs.S + rs.E + rs.I + rs.R) : pop;
        const serious = Math.min(0.5, m.hospitalized / pop);
        const light = Math.max(0, m.infectious / pop - serious);
        const dead = m.deaths / pop;
        const recovered = rs ? rs.R / tot : 0;
        this.shares = { light, serious, recovered, dead, stress: m.hospitalStress };
        // The same share the city actually has. A neighborhood of Munich's 1.8 million
        // shows that fraction infected, not a boosted colour.
        this.visualShares = this.shares;
      } else {
        this.shares = NO_SHARES;
        this.visualShares = NO_SHARES;
      }
    }
    if (this.forceShares) {
      this.shares = this.forceShares;
      this.visualShares = this.forceShares;
    }
    this.crowd.setShares(this.visualShares);
    this.stats = {
      tiles: this.tiles.size,
      loading: this.inflight.size + this.queue.length + this.uploadQueue.length,
      buildings: [...this.tiles.values()].reduce((s, t) => s + t.mesh.bCount, 0),
      generated: [...this.tiles.values()].reduce((s, t) => s + t.mesh.generated, 0),
      agents: this.crowd.stats.agents,
      walking: this.crowd.stats.walking,
      fade: this.fade,
      gpuMb: Math.round((this.gpuBytes / 1048576) * 10) / 10,
    };
  }

  private refreshChains() {
    const g = this.gl!;
    const meshes = new Map<string, TileMesh>();
    for (const [k, t] of this.tiles) meshes.set(k, t.mesh);
    const chains = this.crowd.chains(meshes, 26);
    const out: number[] = [];
    const SEG = 16;
    const push = (ax: number, ay: number, bx: number, by: number, state: number) => {
      const d = Math.hypot(bx - ax, by - ay);
      const hgt = Math.min(150, 12 + d * 0.22);
      for (let i = 0; i < SEG; i++) {
        for (const k of [i, i + 1]) {
          const t = k / SEG;
          out.push(ax + (bx - ax) * t, ay + (by - ay) * t, 3 + hgt * 4 * t * (1 - t), t, state);
        }
      }
    };
    for (const c of chains) {
      const t = this.tiles.get(c.tile);
      if (!t) continue;
      const f = t.frame;
      push(f.offX + c.ax * f.unit, f.offY + c.ay * f.unit, f.offX + c.bx * f.unit, f.offY + c.by * f.unit, c.state);
    }
    // Supply routes: every station and airport building to the nearest hospital.
    const hosp: { x: number; y: number }[] = [];
    const hubs: { x: number; y: number }[] = [];
    for (const t of this.tiles.values()) {
      const info = t.mesh.bInfo;
      for (let i = 0; i < t.mesh.bCount; i++) {
        const kind = info[i * B_STRIDE + B.kind]!;
        const x = t.frame.offX + info[i * B_STRIDE + B.cx]! * t.frame.unit;
        const y = t.frame.offY + info[i * B_STRIDE + B.cy]! * t.frame.unit;
        if (kind === KIND.hospital) hosp.push({ x, y });
        else if (kind === KIND.station || kind === KIND.airport) hubs.push({ x, y });
      }
    }
    const fx = this.focus.x, fy = this.focus.y;
    hubs.sort((a, b) => Math.hypot(a.x - fx, a.y - fy) - Math.hypot(b.x - fx, b.y - fy));
    for (const h of hubs.slice(0, 5)) {
      let best: { x: number; y: number } | null = null;
      let bd = 2400;
      for (const q of hosp) {
        const d = Math.hypot(q.x - h.x, q.y - h.y);
        if (d > 80 && d < bd) {
          bd = d;
          best = q;
        }
      }
      if (best) push(h.x, h.y, best.x, best.y, 5);
    }
    this.arcVerts = out.length / 5;
    this.chainCount = chains.length;
    g.bindBuffer(g.ARRAY_BUFFER, this.arcBuf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(out), g.DYNAMIC_DRAW);
  }

  /* ---------------------------------------------------------- picking */

  private ray(px: number, py: number) {
    const map = this.map!;
    const ll = map.unproject([px, py]);
    const gx = (mercX(ll.lng) - this.ox) / this.mpm;
    const gy = (mercY(ll.lat) - this.oy) / this.mpm;
    const c = this.cam;
    let dx = gx - c.x, dy = gy - c.y, dz = -c.z;
    const len = Math.hypot(dx, dy, dz) || 1;
    dx /= len;
    dy /= len;
    dz /= len;
    return { ox: c.x, oy: c.y, oz: c.z, dx, dy, dz, far: len };
  }

  /** Nearest building under a screen point, by casting a ray through the loaded footprints. */
  private pickAt(px: number, py: number): { key: string; index: number; t: number } | null {
    const r = this.ray(px, py);
    let best: { key: string; index: number; t: number } | null = null;
    let bestT = Infinity;
    for (const t of this.tiles.values()) {
      if (t.lod > 1) continue;
      const { offX, offY, unit } = t.frame;
      const m = t.mesh;
      const ox = (r.ox - offX) / unit, oy = (r.oy - offY) / unit;
      const dx = r.dx / unit, dy = r.dy / unit;
      for (let i = 0; i < m.bCount; i++) {
        const o = i * B_STRIDE;
        const cx = m.bInfo[o + B.cx]!, cy = m.bInfo[o + B.cy]!, rad = m.bInfo[o + B.radius]! + 1;
        const zlo = m.bInfo[o + B.minHeight]!, zhi = m.bInfo[o + B.height]!;
        // Slab test against the building's box.
        let t0 = 0, t1 = r.far * 1.5;
        const slab = (o0: number, d: number, lo: number, hi: number) => {
          if (Math.abs(d) < 1e-9) return o0 >= lo && o0 <= hi;
          let a = (lo - o0) / d, b = (hi - o0) / d;
          if (a > b) [a, b] = [b, a];
          t0 = Math.max(t0, a);
          t1 = Math.min(t1, b);
          return t0 <= t1;
        };
        if (!slab(ox, dx, cx - rad, cx + rad) || !slab(oy, dy, cy - rad, cy + rad) || !slab(r.oz, r.dz, zlo, zhi)) continue;
        if (t0 >= bestT) continue;
        // Inside the box: is the ray over the footprint at any point of that span?
        const a = m.bRingOff[i]!, b = m.bRingOff[i + 1]!;
        let hit = false;
        for (let s = 0; s <= 8 && !hit; s++) {
          const tt = t0 + ((t1 - t0) * s) / 8;
          const x = ox + dx * tt, y = oy + dy * tt;
          let inside = false;
          for (let k = a, j = b - 1; k < b; j = k++) {
            const xi = m.bRing[k * 2]!, yi = m.bRing[k * 2 + 1]!, xj = m.bRing[j * 2]!, yj = m.bRing[j * 2 + 1]!;
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
          }
          hit = inside;
        }
        if (hit) {
          bestT = t0;
          best = { key: m.key, index: i, t: t0 };
        }
      }
    }
    return best;
  }

  private showChip(text: string, x: number, y: number) {
    const chip = this.chip;
    if (!chip) return;
    chip.hidden = false;
    chip.textContent = text;
    chip.style.left = `${Math.round(x + 14)}px`;
    chip.style.top = `${Math.round(y + 16)}px`;
  }

  private hideChip() {
    if (this.chip) this.chip.hidden = true;
  }

  /** Person under the cursor, or null. Reach grows a little with altitude so a street ant stays clickable. */
  private personAt(px: number, py: number) {
    if (!this.haveOrigin) return null;
    const r = this.ray(px, py);
    const reach = Math.max(7, Math.min(16, this.cam.z * 0.014));
    return this.crowd.nearest(r.ox, r.oy, r.oz, r.dx, r.dy, r.dz, reach);
  }

  private runHover() {
    this.hoverTimer = 0;
    const p = this.pendingHover;
    const map = this.map;
    if (!p || !map || this.fade < 0.5 || map.isMoving()) {
      this.hideChip();
      return;
    }
    const person = this.personAt(p.x, p.y);
    const hit = this.pickAt(p.x, p.y);
    if (person && (!hit || person.t < hit.t)) {
      if (this.hoverId !== -1) {
        this.hoverId = -1;
        map.triggerRepaint();
      }
      map.getCanvas().style.cursor = "pointer";
      this.showChip(`${person.glance.name}, ${person.glance.role} - ${person.glance.doing}`, p.x, p.y);
      return;
    }
    this.hideChip();
    const id = hit ? this.tiles.get(hit.key)!.mesh.bInfo[hit.index * B_STRIDE + B.id]! : -1;
    if (id !== this.hoverId) {
      this.hoverId = id;
      map.getCanvas().style.cursor = id >= 0 ? "pointer" : "grab";
      map.triggerRepaint();
    }
  }

  private selectAt(px: number, py: number) {
    this.hideChip();
    const person = this.personAt(px, py);
    const hit = this.pickAt(px, py);
    if (person && (!hit || person.t < hit.t)) {
      if (this.selId >= 0) this.clearSelection();
      this.opts.onPerson(person.glance);
      return;
    }
    this.opts.onPerson(null);
    if (!hit) {
      if (this.selId >= 0) this.clearSelection();
      return;
    }
    const t = this.tiles.get(hit.key)!;
    this.selKey = hit.key;
    this.selIndex = hit.index;
    this.selId = t.mesh.bInfo[hit.index * B_STRIDE + B.id]!;
    this.pushSelection(true);
    this.map?.triggerRepaint();
  }

  private reselect(t: GpuTile) {
    const info = t.mesh.bInfo;
    for (let i = 0; i < t.mesh.bCount; i++) {
      if (info[i * B_STRIDE + B.id] === this.selId) {
        this.selIndex = i;
        return;
      }
    }
    this.clearSelection();
  }

  clearSelection() {
    if (this.selId < 0) return;
    this.selId = -1;
    this.selKey = "";
    this.selIndex = -1;
    this.opts.onSelect(null);
    this.map?.triggerRepaint();
  }

  private pushSelection(force = false) {
    const now = performance.now();
    if (!force && now - this.selectedPush < 1000) return;
    this.selectedPush = now;
    const t = this.tiles.get(this.selKey);
    if (!t || this.selIndex < 0) return;
    const info = describeBuilding(t.mesh, this.selIndex);
    if (!info) return;
    const state = stateOf(info, this.activity.hour, this.activity.weekend, this.shares);
    state.atDoor = this.crowd.atDoor(t.key, this.selIndex);
    this.opts.onSelect(state);
  }

  setFollow(id: string | null) {
    this.followId = id;
  }

  /** Fly target for the selected building, in lng/lat, for "centre on building". */
  selectedLngLat(): { lng: number; lat: number } | null {
    const t = this.tiles.get(this.selKey);
    if (!t || this.selIndex < 0) return null;
    const o = this.selIndex * B_STRIDE;
    const n = 2 ** t.mesh.z;
    return {
      lng: lngOf((t.mesh.x + t.mesh.bInfo[o + B.cx]! / 4096) / n),
      lat: latOf((t.mesh.y + t.mesh.bInfo[o + B.cy]! / 4096) / n),
    };
  }

  /* ---------------------------------------------------------- overlay labels (about 1 Hz) */

  private refreshLabels() {
    const act = this.activity;
    const labels: Parameters<HologramOverlay["setLabels"]>[0] = [];
    const fx = this.focus.x, fy = this.focus.y;
    for (const t of this.tiles.values()) {
      if (t.lod > 1) continue;
      const { offX, offY, unit } = t.frame;
      // Named, tagged buildings.
      const seen = new Set<string>();
      for (const p of t.mesh.pois) {
        if (p.kind === KIND.school && !p.name) continue;
        const x = offX + p.x * unit, y = offY + p.y * unit;
        if (Math.hypot(x - fx, y - fy) > 1500) continue;
        const key = `${p.kind}:${p.name}:${Math.round(p.x / 40)}:${Math.round(p.y / 40)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        // Find the building the tag sits on, for height and numbers.
        let hgt = 20;
        let st: BuildingState | null = null;
        const m = t.mesh;
        for (let i = 0; i < m.bCount; i++) {
          const o = i * B_STRIDE;
          if (Math.abs(m.bInfo[o + B.cx]! - p.x) < 2 && Math.abs(m.bInfo[o + B.cy]! - p.y) < 2) {
            const info = describeBuilding(m, i);
            if (info) {
              st = stateOf(info, act.hour, act.weekend, this.shares);
              hgt = info.height;
            }
            break;
          }
        }
        const name = p.name || (p.kind === KIND.hospital ? "Hospital" : p.kind === KIND.station ? "Station" : "Airport");
        labels.push({
          id: key + t.key,
          kind: p.kind,
          title: name,
          lines: st
            ? [
                p.kind === KIND.school ? "Students on the grounds" : st.type,
                `${st.occupancyPct}% full · ${st.infectedPct}% infected`,
              ]
            : [],
          x,
          y,
          z: hgt + 6,
          priority: p.kind === KIND.hospital ? 3 : p.kind === KIND.airport ? 2.5 : 2,
        });
      }
    }
    for (const d of this.crowd.districtShares()) {
      const t = this.tiles.get(d.tile);
      if (!t) continue;
      const x = t.frame.offX + d.x * t.frame.unit, y = t.frame.offY + d.y * t.frame.unit;
      if (Math.hypot(x - fx, y - fy) > 1900) continue;
      labels.push({
        id: `d:${d.tile}:${d.name}`,
        kind: -1,
        title: d.name,
        lines: [`${(d.share * 100).toFixed(1)}% infected`],
        x,
        y,
        z: 30,
        priority: 1,
      });
    }
    const tr = this.crowd.tracked(5).map((q, i) => ({ id: `t${i}`, x: q.x, y: q.y, z: 6, state: q.state }));
    this.overlay.setLabels(labels, tr);
  }

  private dropFigure(g: GL) {
    for (const buf of this.figureBufs) g.deleteBuffer(buf);
    if (this.figureVaoFill) g.deleteVertexArray(this.figureVaoFill);
    if (this.figureVaoWire) g.deleteVertexArray(this.figureVaoWire);
    this.figureBufs = [];
    this.figureVaoFill = null;
    this.figureVaoWire = null;
  }

  private uploadFigure(g: GL) {
    const mesh = this.figureMesh;
    if (!mesh) return;
    this.dropFigure(g);
    const verts = g.createBuffer();
    const ids = g.createBuffer();
    const fill = g.createBuffer();
    const wire = g.createBuffer();
    const vaoFill = g.createVertexArray();
    const vaoWire = g.createVertexArray();
    if (!verts || !ids || !fill || !wire || !vaoFill || !vaoWire) return;
    g.bindBuffer(g.ARRAY_BUFFER, verts);
    g.bufferData(g.ARRAY_BUFFER, mesh.verts, g.STATIC_DRAW);
    g.bindBuffer(g.ARRAY_BUFFER, ids);
    g.bufferData(g.ARRAY_BUFFER, mesh.ids, g.STATIC_DRAW);
    const bind = (vao: WebGLVertexArrayObject, index: WebGLBuffer, data: Uint32Array) => {
      g.bindVertexArray(vao);
      g.bindBuffer(g.ARRAY_BUFFER, verts);
      g.enableVertexAttribArray(0);
      g.vertexAttribPointer(0, 4, g.FLOAT, false, 16, 0);
      g.bindBuffer(g.ARRAY_BUFFER, ids);
      g.enableVertexAttribArray(1);
      g.vertexAttribPointer(1, 1, g.FLOAT, false, 4, 0);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, index);
      g.bufferData(g.ELEMENT_ARRAY_BUFFER, data, g.STATIC_DRAW);
    };
    bind(vaoFill, fill, mesh.fill);
    bind(vaoWire, wire, mesh.wire);
    g.bindVertexArray(null);
    this.figureVaoFill = vaoFill;
    this.figureVaoWire = vaoWire;
    this.figureBufs = [verts, ids, fill, wire];
  }

  /** The review figure, in the same pass and the same programs as the buildings. */
  private drawFocusFigure(g: GL, progs: Record<string, Prog | null>, time: number) {
    const mesh = this.figureMesh;
    const depth = progs.bDepth;
    const fill = progs.bFill;
    const wire = progs.bWire;
    if (!mesh || !depth || !fill || !wire) return;
    if (!this.figureVaoFill || !this.figureVaoWire) this.uploadFigure(g);
    const vaoFill = this.figureVaoFill;
    const vaoWire = this.figureVaoWire;
    if (!vaoFill || !vaoWire) return;
    const kind = new Float32Array(KIND_COLORS.flat());
    const pass = (p: Prog, vao: WebGLVertexArrayObject, count: number, mode: number) => {
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      if (p.u.u_cam) g.uniform3f(p.u.u_cam, this.cam.x, this.cam.y, this.cam.z);
      if (p.u.u_focus) g.uniform3f(p.u.u_focus, this.focus.x, this.focus.y, 0);
      if (p.u.u_time) g.uniform1f(p.u.u_time, time);
      if (p.u.u_flick) g.uniform1f(p.u.u_flick, this.flick);
      if (p.u.u_sel) g.uniform1f(p.u.u_sel, -1);
      if (p.u.u_hover) g.uniform1f(p.u.u_hover, -1);
      if (p.u.u_kind) g.uniform3fv(p.u.u_kind, kind);
      g.uniform2f(p.u.u_off!, this.focus.x, this.focus.y);
      g.uniform1f(p.u.u_unit!, 1);
      if (p.u.u_tf) g.uniform1f(p.u.u_tf, 1);
      g.bindVertexArray(vao);
      this.draws++;
      g.drawElements(mode, count, g.UNSIGNED_INT, 0);
    };
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LESS);
    g.depthMask(true);
    g.disable(g.BLEND);
    g.colorMask(false, false, false, false);
    g.enable(g.POLYGON_OFFSET_FILL);
    g.polygonOffset(1, 2);
    pass(depth, vaoFill, mesh.fill.length, g.TRIANGLES);
    g.disable(g.POLYGON_OFFSET_FILL);
    g.colorMask(true, true, true, true);
    g.depthMask(false);
    g.depthFunc(g.LEQUAL);
    g.enable(g.BLEND);
    g.blendFuncSeparate(g.ONE, g.ONE, g.ONE, g.ONE_MINUS_SRC_ALPHA);
    pass(fill, vaoFill, mesh.fill.length, g.TRIANGLES);
    pass(wire, vaoWire, mesh.wire.length, g.LINES);
    g.depthMask(true);
    const canvas = this.map?.getCanvas();
    if (!canvas) return;
    const feet = projectPoint(this.mvp, this.focus.x, this.focus.y, 0, canvas.clientWidth, canvas.clientHeight);
    const head = projectPoint(this.mvp, this.focus.x, this.focus.y, FIGURE_HEIGHT_M, canvas.clientWidth, canvas.clientHeight);
    const px = feet && head ? Math.hypot(head.x - feet.x, head.y - feet.y) : 0;
    if (Number.isFinite(px) && Math.abs(px - this.figurePx) > 0.5) {
      this.figurePx = px;
      this.onFigurePixels(px);
    }
  }

  /* ---------------------------------------------------------- render */

  /** Drop GPU handles after a context loss. The next frame rebuilds them. */
  private forgetGpu() {
    for (const key of [...this.tiles.keys()]) this.crowd.removeTile(key);
    this.tiles.clear();
    this.uploadQueue = [];
    this.gpuBytes = 0;
    this.progs = {};
    this.figureVaoFill = null;
    this.figureVaoWire = null;
    this.figureBufs = [];
    this.gl = null;
    this.fbo = null;
    this.sceneTex = null;
    this.depthTex = null;
    this.blurTex = [null, null];
    this.blurFbo = [null, null];
    this.fw = 0;
    this.fh = 0;
    this.lastWantedAt = 0;
  }

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: CustomRenderMethodInput) {
    const map = this.map;
    if (!map) return;
    if (!this.gl || (gl as GL) !== this.gl) {
      this.forgetGpu();
      this.onAdd(map, gl);
    }
    const g = this.gl;
    if (!g) return;
    const now = performance.now();
    this.draws = 0;
    const zoom = map.getZoom();

    this.drainUpload();
    if (this.uploadQueue.length) map.triggerRepaint();
    this.updateWanted(now);

    // Stay with the map underneath until a city tile has actually been drawn.
    const ready = this.tiles.size > 0;
    const target = ready ? smoothstep(HOLO_FADE_FROM, HOLO_FADE_TO, zoom) : 0;
    this.fade += (target - this.fade) * 0.2;
    if (Math.abs(target - this.fade) < 0.004) this.fade = target;
    this.overlay.setVisible(this.fade > 0.35);
    if (this.fade < 0.004 || !this.haveOrigin || this.tiles.size === 0) {
      if (this.fade !== target) map.triggerRepaint();
      return;
    }

    const P = this.progs;
    if (!P.ground || !P.bFill || !P.bWire || !P.bDepth || !P.flat || !P.lines || !P.points || !P.line2 || !P.down || !P.blur || !P.comp) return;

    // --- camera in the local frame
    // The fallback matrix is always the flat mercator one (float64): mercator [0,1] to clip, with
    // height in mercator units. Right at city zoom, where the globe has fully flattened.
    const proj = options.defaultProjectionData.fallbackMatrix as unknown as ArrayLike<number>;
    mat4TranslateScale(this.mvp, proj, this.ox, this.oy, 0, this.mpm);
    for (let i = 0; i < 16; i++) this.mvp32[i] = this.mvp[i]!;
    // The eye is the one point whose clip x, y and w are all zero. Solving for it from the same
    // matrix we draw with keeps picking and the ground grid consistent with the picture.
    {
      const mm = this.mvp;
      const a = [mm[0]!, mm[4]!, mm[8]!, mm[1]!, mm[5]!, mm[9]!, mm[3]!, mm[7]!, mm[11]!];
      const b = [-mm[12]!, -mm[13]!, -mm[15]!];
      const det =
        a[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) - a[1]! * (a[3]! * a[8]! - a[5]! * a[6]!) + a[2]! * (a[3]! * a[7]! - a[4]! * a[6]!);
      if (!Number.isFinite(det) || Math.abs(det) < 1e-30) return;
      const dx =
        b[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) - a[1]! * (b[1]! * a[8]! - a[5]! * b[2]!) + a[2]! * (b[1]! * a[7]! - a[4]! * b[2]!);
      const dy =
        a[0]! * (b[1]! * a[8]! - a[5]! * b[2]!) - b[0]! * (a[3]! * a[8]! - a[5]! * a[6]!) + a[2]! * (a[3]! * b[2]! - b[1]! * a[6]!);
      const dz =
        a[0]! * (a[4]! * b[2]! - b[1]! * a[7]!) - a[1]! * (a[3]! * b[2]! - b[1]! * a[6]!) + b[0]! * (a[3]! * a[7]! - a[4]! * a[6]!);
      this.cam = { x: dx / det, y: dy / det, z: dz / det };
    }
    const c = map.getCenter();
    this.focus = { x: (mercX(c.lng) - this.ox) / this.mpm, y: (mercY(c.lat) - this.oy) / this.mpm };
    const m = this.mvp;
    this.focusDepth = Math.max(10, m[3]! * this.focus.x + m[7]! * this.focus.y + m[15]!);

    // --- state
    const dt = this.lastFrame ? Math.min(0.05, (now - this.lastFrame) / 1000) : 0.016;
    this.lastFrame = now;
    this.tick(now);
    this.crowd.update(dt, this.activity, this.lastPolicy, this.opts.clockSec());
    if (this.followId && this.opts.onTrack) {
      const spot = this.crowd.spotOf(this.followId);
      if (spot) this.opts.onTrack(lngOf(this.ox + spot.x * this.mpm), latOf(this.oy + spot.y * this.mpm));
    }
    if (now - this.chainsAt > 1500 && this.frameMs < 8) {
      this.chainsAt = now;
      this.refreshChains();
      this.refreshLabels();
    }
    if (this.selId >= 0) this.pushSelection();

    // One framebuffer read. Viewport comes from the canvas, so this frame does not
    // stall the GPU five more times asking for state it already owns.
    const prevFbo = g.getParameter(g.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null;
    const drawing = map.getCanvas();
    const w = drawing.width;
    const h = drawing.height;
    if (w < 8 || h < 8 || !this.ensureTargets(g, w, h)) {
      g.bindFramebuffer(g.FRAMEBUFFER, prevFbo);
      return;
    }

    const time = (now / 1000) % 3600;
    const alt = altitudeFor(zoom, map.getCenter().lat, map.getPitch(), map.getCanvas().clientHeight || 800);
    this.depthFar = Math.max(8000, alt * 12);
    const tf = (t: GpuTile) => Math.min(1, (now - t.born) / 520);
    const transform = (map as unknown as { transform?: { isLocationOccluded?: (ll: { lng: number; lat: number }) => boolean } }).transform;
    const tiles = [...this.tiles.values()].filter((t) => {
      const fn = transform?.isLocationOccluded;
      if (!fn) return true;
      try {
        return !fn.call(transform, { lng: lngOf((t.mesh.x + 0.5) / 2 ** t.mesh.z), lat: tileCentreLat(t.mesh.z, t.mesh.y) });
      } catch {
        return true;
      }
    });

    g.disable(g.SCISSOR_TEST);
    g.disable(g.CULL_FACE);
    g.bindFramebuffer(g.FRAMEBUFFER, this.fbo);
    g.viewport(0, 0, w, h);
    g.clearColor(0, 0, 0, 0);
    g.clearDepth(1);
    g.depthMask(true);
    g.colorMask(true, true, true, true);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);

    const set3 = (loc: WebGLUniformLocation | null, v: number[]) => loc && g.uniform3f(loc, v[0]!, v[1]!, v[2]!);
    const kindArr = new Float32Array(KIND_COLORS.flat());

    // 1. Ground, one plate per tile that has arrived. The rest of the view stays the map.
    g.disable(g.DEPTH_TEST);
    g.disable(g.BLEND);
    {
      const p = P.ground;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      set3(p.u.u_focus!, [this.focus.x, this.focus.y, 0]);
      g.uniform1f(p.u.u_time!, time);
      g.bindVertexArray(this.quadVao);
      for (const t of tiles) {
        const half = t.frame.unit * 2048;
        g.uniform2f(p.u.u_focus2!, t.frame.offX + half, t.frame.offY + half);
        g.uniform1f(p.u.u_r!, half * 1.004);
        g.uniform1f(p.u.u_tf!, tf(t));
        this.draws++;
        g.drawElements(g.TRIANGLES, this.quadCount, g.UNSIGNED_SHORT, 0);
      }
    }

    // 2. Flat ground: water, parks, grounds, aprons (over), then roads and rails (add)
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    {
      const p = P.flat;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      set3(p.u.u_focus!, [this.focus.x, this.focus.y, 0]);
      g.uniform1f(p.u.u_time!, time);
      g.uniform1f(p.u.u_flick!, this.flick);
      g.uniform1f(p.u.u_z!, 0.04);
      for (const t of tiles) {
        if (!t.nGround) continue;
        g.uniform2f(p.u.u_off!, t.frame.offX, t.frame.offY);
        g.uniform1f(p.u.u_unit!, t.frame.unit);
        g.uniform1f(p.u.u_tf!, tf(t));
        g.bindVertexArray(t.vaoGround);
        this.draws++;
      g.drawElements(g.TRIANGLES, t.nGround, g.UNSIGNED_INT, 0);
      }
    }
    g.blendFunc(g.ONE, g.ONE);
    {
      const p = P.lines;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      set3(p.u.u_focus!, [this.focus.x, this.focus.y, 0]);
      g.uniform1f(p.u.u_time!, time);
      g.uniform1f(p.u.u_flick!, this.flick);
      g.uniform1f(p.u.u_z!, 0.2);
      for (const t of tiles) {
        if (!t.nLines) continue;
        g.uniform2f(p.u.u_off!, t.frame.offX, t.frame.offY);
        g.uniform1f(p.u.u_unit!, t.frame.unit);
        g.uniform1f(p.u.u_tf!, tf(t));
        g.bindVertexArray(t.vaoLines);
        this.draws++;
      g.drawArrays(g.LINES, 0, t.nLines);
      }
    }

    // 3. Buildings: depth first, so only the front surfaces glow.
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LESS);
    g.disable(g.BLEND);
    g.colorMask(false, false, false, false);
    g.enable(g.POLYGON_OFFSET_FILL);
    g.polygonOffset(1, 2);
    {
      const p = P.bDepth;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      for (const t of tiles) {
        if (!t.nFill) continue;
        g.uniform2f(p.u.u_off!, t.frame.offX, t.frame.offY);
        g.uniform1f(p.u.u_unit!, t.frame.unit);
        g.bindVertexArray(t.vaoFill);
        this.draws++;
      g.drawElements(g.TRIANGLES, t.nFill, g.UNSIGNED_INT, 0);
      }
    }
    g.disable(g.POLYGON_OFFSET_FILL);
    g.colorMask(true, true, true, true);
    g.depthMask(false);
    g.depthFunc(g.LEQUAL);
    g.enable(g.BLEND);
    g.blendFuncSeparate(g.ONE, g.ONE, g.ONE, g.ONE_MINUS_SRC_ALPHA);
    const bldPass = (p: Prog, vao: (t: GpuTile) => WebGLVertexArrayObject, count: (t: GpuTile) => number, mode: number) => {
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      set3(p.u.u_cam!, [this.cam.x, this.cam.y, this.cam.z]);
      set3(p.u.u_focus!, [this.focus.x, this.focus.y, 0]);
      g.uniform1f(p.u.u_time!, time);
      g.uniform1f(p.u.u_flick!, this.flick);
      g.uniform1f(p.u.u_sel!, this.selId);
      g.uniform1f(p.u.u_hover!, this.hoverId);
      g.uniform3fv(p.u.u_kind!, kindArr);
      for (const t of tiles) {
        const n = count(t);
        if (!n) continue;
        g.uniform2f(p.u.u_off!, t.frame.offX, t.frame.offY);
        g.uniform1f(p.u.u_unit!, t.frame.unit);
        g.uniform1f(p.u.u_tf!, tf(t));
        g.bindVertexArray(vao(t));
        this.draws++;
      g.drawElements(mode, n, g.UNSIGNED_INT, 0);
      }
    };
    bldPass(P.bFill, (t) => t.vaoFill, (t) => t.nFill, g.TRIANGLES);
    bldPass(P.bWire, (t) => t.vaoWire, (t) => t.nWire, g.LINES);
    this.drawFocusFigure(g, P, time);

    // 4. Links, then people
    g.blendFunc(g.ONE, g.ONE);
    g.disable(g.DEPTH_TEST);
    if (this.arcVerts > 0) {
      const p = P.line2;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      g.uniform3fv(p.u.u_state!, this.stateCols);
      g.uniform1f(p.u.u_mode!, 1);
      g.uniform1f(p.u.u_time!, time);
      g.uniform1f(p.u.u_tf!, 1);
      g.bindVertexArray(this.arcVao);
      this.draws++;
      g.drawArrays(g.LINES, 0, this.arcVerts);
    }
    g.enable(g.DEPTH_TEST);
    g.depthFunc(g.LEQUAL);
    const radius = Math.max(700, Math.min(3200, this.cam.z * 3));
    const nAgents = this.crowd.write(this.agentBuf, MAX_AGENTS, this.focus.x, this.focus.y, radius);
    if (nAgents > 0) {
      const p = P.points;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniformMatrix4fv(p.u.u_mvp!, false, this.mvp32);
      g.uniform3fv(p.u.u_state!, this.stateCols);
      g.uniform1f(p.u.u_ptScale!, h / 720);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      g.uniform1f(p.u.u_tf!, 1);
      g.bindVertexArray(this.dynVao);
      g.bindBuffer(g.ARRAY_BUFFER, this.dynBuf);
      g.bufferData(g.ARRAY_BUFFER, this.agentBuf.subarray(0, nAgents * 6), g.DYNAMIC_DRAW);
      this.draws++;
      g.drawArrays(g.POINTS, 0, nAgents);
      const nLinks = this.crowd.writeLinks(this.linkBuf, 1600, this.focus.x, this.focus.y, radius);
      if (nLinks > 0) {
        const lp = P.line2;
        g.useProgram(lp.p);
        if (lp.u.u_far) g.uniform1f(lp.u.u_far, this.depthFar);
        g.uniformMatrix4fv(lp.u.u_mvp!, false, this.mvp32);
        g.uniform3fv(lp.u.u_state!, this.stateCols);
        g.uniform1f(lp.u.u_mode!, 0);
        g.uniform1f(lp.u.u_time!, time);
        g.uniform1f(lp.u.u_tf!, 0.45);
        g.bindVertexArray(this.trailVao);
        g.bindBuffer(g.ARRAY_BUFFER, this.trailBuf);
        g.bufferData(g.ARRAY_BUFFER, this.linkBuf.subarray(0, nLinks * 5), g.DYNAMIC_DRAW);
        this.draws++;
        g.drawArrays(g.LINES, 0, nLinks);
      }
    }
    g.depthMask(true);
    g.disable(g.DEPTH_TEST);

    // 5. Post: blur chain at quarter resolution
    const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
    g.disable(g.BLEND);
    g.bindVertexArray(this.emptyVao);
    g.viewport(0, 0, bw, bh);
    {
      const p = P.down;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.bindFramebuffer(g.FRAMEBUFFER, this.blurFbo[0]);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, this.sceneTex);
      g.uniform1i(p.u.u_src!, 0);
      g.uniform2f(p.u.u_px!, 1 / w, 1 / h);
      this.draws++;
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    for (let pass = 0; pass < 2; pass++) {
      const p = P.blur;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.uniform1i(p.u.u_src!, 0);
      g.bindFramebuffer(g.FRAMEBUFFER, this.blurFbo[1]);
      g.bindTexture(g.TEXTURE_2D, this.blurTex[0]);
      g.uniform2f(p.u.u_dir!, 1.6 / bw, 0);
      this.draws++;
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.bindFramebuffer(g.FRAMEBUFFER, this.blurFbo[0]);
      g.bindTexture(g.TEXTURE_2D, this.blurTex[1]);
      g.uniform2f(p.u.u_dir!, 0, 1.6 / bh);
      this.draws++;
      g.drawArrays(g.TRIANGLES, 0, 3);
    }

    // 6. Composite onto the map
    g.bindFramebuffer(g.FRAMEBUFFER, prevFbo);
    g.viewport(0, 0, w, h);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    {
      const p = P.comp;
      g.useProgram(p.p);
      if (p.u.u_far) g.uniform1f(p.u.u_far, this.depthFar);
      g.activeTexture(g.TEXTURE0);
      g.bindTexture(g.TEXTURE_2D, this.sceneTex);
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(g.TEXTURE_2D, this.blurTex[0]);
      g.activeTexture(g.TEXTURE2);
      g.bindTexture(g.TEXTURE_2D, this.depthTex);
      g.uniform1i(p.u.u_scene!, 0);
      g.uniform1i(p.u.u_blur!, 1);
      g.uniform1i(p.u.u_depth!, 2);
      const pm = options.projectionMatrix as unknown as ArrayLike<number>;
      g.uniform2f(p.u.u_proj!, pm[10]!, pm[14]!);
      g.uniform1f(p.u.u_focusDepth!, this.focusDepth);
      g.uniform1f(p.u.u_fade!, this.fade);
      g.uniform1f(p.u.u_time!, time);
      g.uniform1f(p.u.u_flick!, this.flick);
      g.uniform2f(p.u.u_res!, w, h);
      g.uniform1f(p.u.u_bloom!, 0.12);
      g.uniform1f(p.u.u_dof!, 0);
      this.draws++;
      g.drawArrays(g.TRIANGLES, 0, 3);
    }

    // --- DOM overlay follows the same camera
    this.overlay.update(
      (x, y, z) => {
        const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
        if (cw <= 1e-6) return null;
        const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
        const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
        const cwid = map.getCanvas().clientWidth, chei = map.getCanvas().clientHeight;
        return { x: ((cx / cw) * 0.5 + 0.5) * cwid, y: (1 - ((cy / cw) * 0.5 + 0.5)) * chei, depth: cw };
      },
      this.fade,
      this.focusDepth,
      this.palette,
      this.selId >= 0 ? { x: this.selWorld().x, y: this.selWorld().y, z: this.selWorld().z } : null
    );

    // --- restore. MapLibre rebinds its program and vertex array before the next draw.
    g.bindVertexArray(null);
    g.useProgram(null);
    g.activeTexture(g.TEXTURE0);
    g.disable(g.SCISSOR_TEST);
    g.enable(g.DEPTH_TEST);
    g.enable(g.BLEND);
    g.disable(g.CULL_FACE);
    g.depthMask(true);
    g.colorMask(true, true, true, true);

    this.frameMs = performance.now() - now;
    // The scene animates (scanlines, people), so keep drawing while it is on.
    map.triggerRepaint();
  }

  private selWorld(): { x: number; y: number; z: number } {
    const t = this.tiles.get(this.selKey);
    if (!t || this.selIndex < 0) return { x: 0, y: 0, z: 0 };
    const o = this.selIndex * B_STRIDE;
    return {
      x: t.frame.offX + t.mesh.bInfo[o + B.cx]! * t.frame.unit,
      y: t.frame.offY + t.mesh.bInfo[o + B.cy]! * t.frame.unit,
      z: t.mesh.bInfo[o + B.height]! + 4,
    };
  }
}

export { AGENT };
