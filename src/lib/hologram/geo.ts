/**
 * Web Mercator and matrix helpers for the hologram city. Everything that has to stay exact over a
 * few kilometres is done here in double precision and only cast to float32 at the last step.
 * No DOM, no GL.
 */

import { TILE_EXTENT } from "./types";

export const EARTH_R = 6378137;
const DEG = Math.PI / 180;

/** Mercator [0,1] x/y of a coordinate. y grows south, like tile rows. */
export function mercX(lng: number): number {
  return (lng + 180) / 360;
}
export function mercY(lat: number): number {
  const s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * DEG);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}
export function lngOf(mx: number): number {
  return mx * 360 - 180;
}
export function latOf(my: number): number {
  const n = Math.PI - 2 * Math.PI * my;
  return (Math.atan(Math.sinh(n)) * 180) / Math.PI;
}

/** Mercator units per metre at a latitude. Conformal: the same for x, y and height. */
export function mercPerMetre(lat: number): number {
  return 1 / (2 * Math.PI * EARTH_R * Math.cos(lat * DEG));
}

/** Metres on the ground per tile unit at zoom z and a latitude. */
export function metresPerUnit(z: number, lat: number): number {
  return (2 * Math.PI * EARTH_R * Math.cos(lat * DEG)) / (2 ** z * TILE_EXTENT);
}

export function tileOf(lng: number, lat: number, z: number): { x: number; y: number } {
  const n = 2 ** z;
  return { x: Math.floor(mercX(lng) * n), y: Math.floor(mercY(lat) * n) };
}

export function tileCentreLat(z: number, y: number): number {
  return latOf((y + 0.5) / 2 ** z);
}

export const tileKey = (z: number, x: number, y: number) => `${z}/${x}/${y}`;

/* ---- 4x4 column-major matrices, float64 ---- */

export type Mat4 = Float64Array;

export function mat4Mul(out: Mat4, a: ArrayLike<number>, b: ArrayLike<number>): Mat4 {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4]!, b1 = b[c * 4 + 1]!, b2 = b[c * 4 + 2]!, b3 = b[c * 4 + 3]!;
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r]! * b0 + a[4 + r]! * b1 + a[8 + r]! * b2 + a[12 + r]! * b3;
    }
  }
  return out;
}

/** out = m * translate(tx,ty,tz) * scale(s,s,s) without building the intermediate matrices. */
export function mat4TranslateScale(
  out: Mat4,
  m: ArrayLike<number>,
  tx: number,
  ty: number,
  tz: number,
  s: number
): Mat4 {
  for (let r = 0; r < 4; r++) {
    out[r] = m[r]! * s;
    out[4 + r] = m[4 + r]! * s;
    out[8 + r] = m[8 + r]! * s;
    out[12 + r] = m[r]! * tx + m[4 + r]! * ty + m[8 + r]! * tz + m[12 + r]!;
  }
  return out;
}

/** Clip-space position of a point, or null when it is behind the camera. Pixels, y down. */
export function projectPoint(
  m: ArrayLike<number>,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number
): { x: number; y: number; w: number } | null {
  const cw = m[3]! * x + m[7]! * y + m[11]! * z + m[15]!;
  if (cw <= 1e-6) return null;
  const cx = m[0]! * x + m[4]! * y + m[8]! * z + m[12]!;
  const cy = m[1]! * x + m[5]! * y + m[9]! * z + m[13]!;
  return { x: ((cx / cw) * 0.5 + 0.5) * width, y: (1 - ((cy / cw) * 0.5 + 0.5)) * height, w: cw };
}

/** Smooth 0..1 ramp. */
export function smoothstep(a: number, b: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Small deterministic hash to [0,1) for anything that must not change between frames. */
export function hash01(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
