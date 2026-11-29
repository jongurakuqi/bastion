/**
 * Slow night-side shadow on the globe.
 *
 * A static lng/lat mesh drawn in the map's own GL pass with MapLibre's `projectTile`, so globe,
 * mercator and the blend between them all work. The shading is computed per vertex from the sun
 * direction, which follows real UTC time (one turn per day, so it creeps rather than moves).
 */

import type { CustomLayerInterface, CustomRenderMethodInput, Map as MapLibreMap } from "maplibre-gl";

const STEP = 2.5;
const LAT_MAX = 85;

const UNIFORMS = [
  "u_projection_matrix",
  "u_projection_tile_mercator_coords",
  "u_projection_clipping_plane",
  "u_projection_transition",
  "u_projection_fallback_matrix",
  "u_sun",
  "u_strength",
] as const;

function vertexSource(prelude: string, define: string) {
  return `#version 300 es
precision highp float;
${prelude}
${define}
layout(location = 0) in vec2 a_lnglat;
uniform vec3 u_sun;
out float v_night;
void main() {
  vec2 ll = radians(a_lnglat);
  vec3 n = vec3(cos(ll.y) * cos(ll.x), cos(ll.y) * sin(ll.x), sin(ll.y));
  float d = dot(n, u_sun);
  // Wide twilight band: full day at +0.1, full night at -0.16.
  v_night = 1.0 - smoothstep(-0.16, 0.10, d);
  float mx = (a_lnglat.x + 180.0) / 360.0;
  float my = 0.5 - log(tan(0.78539816 + ll.y * 0.5)) / 6.28318531;
  gl_Position = projectTile(vec2(mx, my));
}
`;
}

const FRAGMENT = `#version 300 es
precision mediump float;
in float v_night;
uniform float u_strength;
out vec4 fragColor;
void main() {
  float a = v_night * u_strength;
  fragColor = vec4(vec3(0.004, 0.012, 0.03) * a, a);
}
`;

/** Unit vector toward the sun in the same frame as the shader's lng/lat -> xyz. */
export function sunVector(date: Date): [number, number, number] {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (date.getTime() - start) / 86_400_000;
  const decl = (-23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365.25) * Math.PI) / 180;
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const lng = ((12 - hours) * 15 * Math.PI) / 180;
  return [Math.cos(decl) * Math.cos(lng), Math.cos(decl) * Math.sin(lng), Math.sin(decl)];
}

type Program = { program: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export class NightLayer implements CustomLayerInterface {
  id = "geo-night";
  type = "custom" as const;
  renderingMode = "2d" as const;

  private map: MapLibreMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private count = 0;
  private programs = new Map<string, Program>();
  private timer = 0;

  onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext) {
    this.map = map;
    const g = gl as WebGL2RenderingContext;
    this.gl = g;
    const cols = Math.round(360 / STEP) + 1;
    const rows = Math.round((LAT_MAX * 2) / STEP) + 1;
    const verts = new Float32Array(cols * rows * 2);
    let k = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        verts[k++] = -180 + c * STEP;
        verts[k++] = -LAT_MAX + r * STEP;
      }
    }
    const idx = new Uint32Array((cols - 1) * (rows - 1) * 6);
    k = 0;
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = r * cols + c;
        const b = a + 1;
        const d = a + cols;
        const e = d + 1;
        idx[k++] = a;
        idx[k++] = b;
        idx[k++] = d;
        idx[k++] = b;
        idx[k++] = e;
        idx[k++] = d;
      }
    }
    this.count = idx.length;
    this.vao = g.createVertexArray();
    g.bindVertexArray(this.vao);
    this.vbo = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, this.vbo);
    g.bufferData(g.ARRAY_BUFFER, verts, g.STATIC_DRAW);
    g.enableVertexAttribArray(0);
    g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.ibo = g.createBuffer();
    g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.ibo);
    g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW);
    g.bindVertexArray(null);
    // The sun creeps; a repaint a minute is plenty when the camera is still.
    this.timer = window.setInterval(() => map.triggerRepaint(), 60_000);
  }

  onRemove() {
    window.clearInterval(this.timer);
    const g = this.gl;
    if (g) {
      g.deleteBuffer(this.vbo);
      g.deleteBuffer(this.ibo);
      g.deleteVertexArray(this.vao);
      for (const p of this.programs.values()) g.deleteProgram(p.program);
    }
    this.programs.clear();
    this.gl = null;
    this.map = null;
  }

  private programFor(g: WebGL2RenderingContext, shader: CustomRenderMethodInput["shaderData"]): Program | null {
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

  render(gl: WebGLRenderingContext | WebGL2RenderingContext, options: CustomRenderMethodInput) {
    const map = this.map;
    const g = this.gl;
    if (!map || !g || gl !== g) return;
    const zoom = map.getZoom();
    // Fades out as the camera comes down to country scale, where it would only dim data.
    const strength = 0.46 * (1 - Math.min(1, Math.max(0, (zoom - 3.4) / 2.2)));
    if (strength <= 0.004) return;
    const prog = this.programFor(g, options.shaderData);
    if (!prog) return;
    g.useProgram(prog.program);
    const pd = options.defaultProjectionData;
    const u = prog.u;
    g.uniformMatrix4fv(u.u_projection_matrix!, false, pd.mainMatrix as unknown as Float32Array);
    g.uniform4f(u.u_projection_tile_mercator_coords!, ...pd.tileMercatorCoords);
    g.uniform4f(u.u_projection_clipping_plane!, ...pd.clippingPlane);
    g.uniform1f(u.u_projection_transition!, pd.projectionTransition);
    g.uniformMatrix4fv(u.u_projection_fallback_matrix!, false, pd.fallbackMatrix as unknown as Float32Array);
    const [sx, sy, sz] = sunVector(new Date());
    g.uniform3f(u.u_sun!, sx, sy, sz);
    g.uniform1f(u.u_strength!, strength);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.DEPTH_TEST);
    g.disable(g.STENCIL_TEST);
    g.bindVertexArray(this.vao);
    g.drawElements(g.TRIANGLES, this.count, g.UNSIGNED_INT, 0);
    g.bindVertexArray(null);
  }
}
