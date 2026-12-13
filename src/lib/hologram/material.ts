/**
 * The hologram material shared by the city and the light figures.
 * Building fill, wire and depth are the same strings the city compiles.
 * A figure is another mesh in that material, not a second look.
 */

export const V3 = "#version 300 es\n";

/** Logarithmic depth, so a street-level camera and a skyline share one depth buffer. */
export const LOGZ = `
uniform float u_far;
void applyLogZ() {
  float w = max(gl_Position.w, 1.0e-4);
  gl_Position.z = log2(1.0 + w) / log2(1.0 + max(u_far, 2.0)) * w;
}
`;

export const BLD_VS = `${V3}
layout(location=0) in vec4 a_pos;
layout(location=1) in float a_id;
uniform mat4 u_mvp;
uniform vec2 u_off;
uniform float u_unit;
${LOGZ}
out vec3 v_pos;
flat out float v_id;
flat out float v_nk;
void main() {
  vec3 p = vec3(a_pos.xy * u_unit + u_off, a_pos.z * 0.0625);
  v_pos = p;
  v_id = a_id;
  v_nk = a_pos.w;
  gl_Position = u_mvp * vec4(p, 1.0);
  applyLogZ();
}`;

export const DEPTH_FS = `${V3}
precision mediump float;
out vec4 o;
void main() { o = vec4(0.0); }`;

const BLD_COMMON = `
precision highp float;
in vec3 v_pos;
flat in float v_id;
flat in float v_nk;
uniform vec3 u_cam;
uniform vec3 u_focus;
uniform float u_time;
uniform float u_flick;
uniform float u_sel;
uniform float u_hover;
uniform float u_tf;
uniform vec3 u_kind[6];
out vec4 o;
float highlight(float kind) {
  float hl = 1.0;
  // The picked building is brighter. The rest of the city stays readable.
  if (u_sel >= 0.0) hl = abs(v_id - u_sel) < 0.5 ? 2.4 : 0.72;
  if (abs(v_id - u_hover) < 0.5) hl = max(hl, 1.55);
  return hl;
}
`;

export const FILL_FS = `${V3}${BLD_COMMON}
void main() {
  float kind = floor(v_nk / 64.0);
  float n = v_nk - kind * 64.0;
  bool roof = n > 61.5;
  float ang = n / 62.0 * 6.2831853;
  vec3 N = roof ? vec3(0.0, 0.0, 1.0) : vec3(cos(ang), sin(ang), 0.0);
  vec3 V = normalize(u_cam - v_pos);
  float fres = pow(1.0 - abs(dot(N, V)), 2.3);
  // Blue at the street, violet toward the roof. Bright enough that a block reads as buildings.
  vec3 base = mix(vec3(0.10, 0.32, 0.95), vec3(0.46, 0.24, 0.95), clamp(v_pos.z / 150.0, 0.0, 1.0));
  vec3 tint = kind > 0.5 ? mix(base, u_kind[int(kind + 0.5)], 0.82) : base;
  float scan = 1.0 - min(u_flick, 0.35) * 0.08 * (0.5 + 0.5 * sin(v_pos.z * 0.55 + v_pos.y * 0.06 - u_time * 0.8));
  float body = 0.16 + 0.52 * fres + (roof ? 0.06 : 0.0);
  float storey = fract(v_pos.z / 3.2);
  // Floors thinner than a few pixels turn into a crawling comb while the camera moves.
  float floors = 3.2 / max(fwidth(v_pos.z), 1e-3);
  float windows = roof ? 0.0 : smoothstep(0.12, 0.2, storey) * (1.0 - smoothstep(0.7, 0.82, storey));
  windows *= smoothstep(1.4, 3.6, floors);
  float sill = roof ? 0.0 : 1.0 - smoothstep(0.0, 0.07, abs(storey - 0.92));
  float dist = length(v_pos.xy - u_focus.xy);
  float fade = (1.0 - smoothstep(2200.0, 8600.0, dist)) * u_tf;
  float hl = highlight(kind);
  float tagged = (kind > 0.5 && kind < 4.5) ? 1.0 + 0.16 * (0.5 + 0.5 * sin(u_time * 1.6 + v_id)) : 1.0;
  vec3 rgb = tint * body * scan * fade * hl * tagged;
  rgb += vec3(0.62, 0.8, 1.0) * (windows * 0.1 + sill * 0.2) * fade;
  float alpha = clamp(body * 0.62, 0.18, 0.62) * fade * min(hl, 1.15);
  o = vec4(rgb, alpha);
}`;

export const WIRE_FS = `${V3}${BLD_COMMON}
void main() {
  float kind = floor(v_nk / 64.0);
  vec3 edge = kind > 0.5 ? u_kind[int(kind + 0.5)] * 1.15 + 0.2 : vec3(0.55, 0.88, 1.0);
  float fade = (1.0 - smoothstep(2200.0, 8600.0, length(v_pos.xy - u_focus.xy))) * u_tf;
  float hl = highlight(kind);
  float tw = 0.9 + u_flick * 0.08 * sin(u_time * 1.0 + v_id * 0.37);
  float pulse = (kind > 0.5 && kind < 4.5) ? 1.0 + 0.18 * sin(u_time * 1.8 + v_id) : 1.0;
  float a = 0.88 * fade * min(hl, 1.25);
  o = vec4(edge * a * tw * pulse, a);
}`;

export type GL = WebGL2RenderingContext;

export type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export function compile(gl: GL, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error("[hologram] shader", gl.getShaderInfoLog(s));
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function program(gl: GL, vs: string, fs: string, uniforms: string[]): Prog | null {
  const v = compile(gl, gl.VERTEX_SHADER, vs);
  const f = compile(gl, gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return null;
  const p = gl.createProgram();
  if (!p) return null;
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.error("[hologram] link", gl.getProgramInfoLog(p));
    return null;
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniforms) u[name] = gl.getUniformLocation(p, name);
  return { p, u };
}

/** Kind tints. Index matches KIND in types.ts. Index 0 is an ordinary block. */
export const KIND_COLORS: [number, number, number][] = [
  [0.12, 0.34, 1.0],
  [0.28, 0.95, 0.78], // hospital
  [1.0, 0.74, 0.24], // school
  [0.92, 0.42, 1.0], // station
  [0.48, 0.92, 1.0], // airport
  [0.36, 0.4, 0.95], // generated block
];

/** Same flicker the city uses. Reduce motion removes the scan. */
export function hologramFlicker(prefs: { reduceMotion: boolean; flicker: boolean }): number {
  return prefs.reduceMotion ? 0 : prefs.flicker ? 1 : 0.18;
}
