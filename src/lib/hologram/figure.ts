/**
 * One generated light figure for the hologram city.
 * Seven boxes, standing, in the same vertex layout as a building:
 * xy in metres, z in sixteenths of a metre, normal key in the fourth component.
 * Not a scanned body and not a rig. Clothing, gait and illness come later.
 */

import { MIN_ALT, autoPitch, cameraDistancePx } from "../camera/rig";
import { MAJOR_CITIES } from "../preparedness/major-cities";

export type FigureMesh = {
  /** x, y metres, z sixteenths, normal key. Four floats per vertex. */
  verts: Float32Array;
  ids: Float32Array;
  fill: Uint32Array;
  wire: Uint32Array;
};

type Box = {
  cx: number;
  cy: number;
  /** Inclusive height range, in sixteenths of a metre. */
  z0: number;
  z1: number;
  hx: number;
  hy: number;
};

/** One adult silhouette. The same numbers every time. Phase 2 is what varies it. */
const PARTS: readonly Box[] = [
  { cx: -0.09, cy: 0, z0: 0, z1: 13, hx: 0.055, hy: 0.065 },
  { cx: 0.09, cy: 0, z0: 0, z1: 13, hx: 0.055, hy: 0.065 },
  { cx: 0, cy: 0, z0: 13, z1: 16, hx: 0.13, hy: 0.085 },
  { cx: 0, cy: 0, z0: 16, z1: 23, hx: 0.18, hy: 0.1 },
  { cx: 0, cy: 0, z0: 23, z1: 28, hx: 0.1, hy: 0.11 },
  { cx: -0.26, cy: 0, z0: 15, z1: 22, hx: 0.04, hy: 0.04 },
  { cx: 0.26, cy: 0, z0: 15, z1: 22, hx: 0.04, hy: 0.04 },
];

export const FIGURE_PARTS = PARTS.length;
/** Head top. 28 sixteenths is 1.75 m. */
export const FIGURE_HEIGHT_M = 28 / 16;

/** Wall normal key, the same rounding the building mesh uses. 0..61, roof is 62. */
export function normalKey(nx: number, ny: number): number {
  const ang = Math.atan2(ny, nx);
  return Math.round((((ang + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)) * 62) % 62;
}

export function buildFigure(): FigureMesh {
  const verts: number[] = [];
  const fill: number[] = [];
  const wire: number[] = [];

  const push = (x: number, y: number, z16: number, nk: number) => {
    verts.push(x, y, z16, nk);
    return verts.length / 4 - 1;
  };

  for (const box of PARTS) {
    const ring: [number, number][] = [
      [box.cx - box.hx, box.cy - box.hy],
      [box.cx + box.hx, box.cy - box.hy],
      [box.cx + box.hx, box.cy + box.hy],
      [box.cx - box.hx, box.cy + box.hy],
    ];
    const roof: number[] = [];
    for (const [x, y] of ring) roof.push(push(x, y, box.z1, 62));
    fill.push(roof[0]!, roof[1]!, roof[2]!, roof[0]!, roof[2]!, roof[3]!);
    for (let i = 0; i < 4; i++) wire.push(roof[i]!, roof[(i + 1) % 4]!);

    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const x0 = ring[i]![0];
      const y0 = ring[i]![1];
      const x1 = ring[j]![0];
      const y1 = ring[j]![1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy) || 1;
      const nk = normalKey(dy / len, -dx / len);
      const v0 = push(x0, y0, box.z0, nk);
      const v1 = push(x1, y1, box.z0, nk);
      const v2 = push(x1, y1, box.z1, nk);
      const v3 = push(x0, y0, box.z1, nk);
      fill.push(v0, v1, v2, v0, v2, v3);
      wire.push(v0, v3, v0, v1);
    }
  }

  const count = verts.length / 4;
  return {
    verts: Float32Array.from(verts),
    ids: new Float32Array(count).fill(1),
    fill: Uint32Array.from(fill),
    wire: Uint32Array.from(wire),
  };
}

export type HumanPlace = {
  id: "midtown" | "marienplatz" | "oxford-circus";
  name: string;
  lng: number;
  lat: number;
};

function cityPoint(cityId: string): { lng: number; lat: number } {
  const city = MAJOR_CITIES.find((item) => item.id === cityId);
  if (!city) throw new Error(`missing ${cityId}`);
  return { lng: city.position.lng, lat: city.position.lat };
}

function districtPoint(cityId: string, districtId: string): { lng: number; lat: number; name: string } {
  const city = MAJOR_CITIES.find((item) => item.id === cityId);
  const district = city?.districts.find((item) => item.id === districtId);
  if (!city || !district) throw new Error(`missing ${cityId}/${districtId}`);
  return {
    name: district.name,
    lng: city.position.lng + district.dLng,
    lat: city.position.lat + district.dLat,
  };
}

const midtown = districtPoint("city_nyc", "midtown");
const munich = cityPoint("city_muc");

/**
 * The three streets a phase has to be seen on.
 * Midtown is the sim's Midtown district. Marienplatz is the Munich anchor,
 * which sits on that square. Oxford Circus is the crossing named in the plan.
 */
export const HUMAN_PLACES: readonly HumanPlace[] = [
  { id: "midtown", name: midtown.name, lng: midtown.lng, lat: midtown.lat },
  { id: "marienplatz", name: "Marienplatz", lng: munich.lng, lat: munich.lat },
  { id: "oxford-circus", name: "Oxford Circus", lng: -0.14188, lat: 51.51542 },
];

export const HUMAN_HOURS = [
  { id: "0830", label: "08:30", hour: 8.5 },
  { id: "1300", label: "13:00", hour: 13 },
  { id: "1800", label: "18:00", hour: 18 },
] as const;

export type HumanHourId = (typeof HUMAN_HOURS)[number]["id"];

/**
 * Still three-quarter frame of the one mesh. It does not move and it is not a camera controller.
 * The map view uses MapCamera.
 */
export const FIGURE_EYE = { x: 1.35, y: -2.55, z: 1.15 };
export const FIGURE_LOOK = { x: 0, y: 0, z: 0.82 };
export const FIGURE_FAR = 40;

function mul(a: ArrayLike<number>, b: ArrayLike<number>): Float64Array {
  const out = new Float64Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      out[c * 4 + r] =
        a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!;
    }
  }
  return out;
}

function perspective(fov: number, aspect: number, near: number, far: number): Float64Array {
  const f = 1 / Math.tan(fov / 2);
  const out = new Float64Array(16);
  out[0] = f / Math.max(0.2, aspect);
  out[5] = f;
  out[10] = (far + near) / (near - far);
  out[11] = -1;
  out[14] = (2 * far * near) / (near - far);
  return out;
}

function lookAt(
  eye: { x: number; y: number; z: number },
  at: { x: number; y: number; z: number },
  up: { x: number; y: number; z: number }
): Float64Array {
  let fx = at.x - eye.x;
  let fy = at.y - eye.y;
  let fz = at.z - eye.z;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;
  let sx = fy * up.z - fz * up.y;
  let sy = fz * up.x - fx * up.z;
  let sz = fx * up.y - fy * up.x;
  const sl = Math.hypot(sx, sy, sz) || 1;
  sx /= sl;
  sy /= sl;
  sz /= sl;
  const ux = sy * fz - sz * fy;
  const uy = sz * fx - sx * fz;
  const uz = sx * fy - sy * fx;
  const out = new Float64Array(16);
  out[0] = sx;
  out[1] = ux;
  out[2] = -fx;
  out[4] = sy;
  out[5] = uy;
  out[6] = -fy;
  out[8] = sz;
  out[9] = uz;
  out[10] = -fz;
  out[12] = -(sx * eye.x + sy * eye.y + sz * eye.z);
  out[13] = -(ux * eye.x + uy * eye.y + uz * eye.z);
  out[14] = fx * eye.x + fy * eye.y + fz * eye.z;
  out[15] = 1;
  return out;
}

/** Column-major clip matrix for the still frame. */
export function figureFrame(aspect: number): Float64Array {
  return mul(perspective(0.8, aspect, 0.08, FIGURE_FAR), lookAt(FIGURE_EYE, FIGURE_LOOK, { x: 0, y: 0, z: 1 }));
}

/** The eye is the point whose clip x, y and w are all zero. Same solve the city uses. */
export function eyeOf(m: ArrayLike<number>): { x: number; y: number; z: number } | null {
  const a = [m[0]!, m[4]!, m[8]!, m[1]!, m[5]!, m[9]!, m[3]!, m[7]!, m[11]!];
  const b = [-m[12]!, -m[13]!, -m[15]!];
  const det =
    a[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) -
    a[1]! * (a[3]! * a[8]! - a[5]! * a[6]!) +
    a[2]! * (a[3]! * a[7]! - a[4]! * a[6]!);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-18) return null;
  const dx =
    b[0]! * (a[4]! * a[8]! - a[5]! * a[7]!) -
    a[1]! * (b[1]! * a[8]! - a[5]! * b[2]!) +
    a[2]! * (b[1]! * a[7]! - a[4]! * b[2]!);
  const dy =
    a[0]! * (b[1]! * a[8]! - a[5]! * b[2]!) -
    b[0]! * (a[3]! * a[8]! - a[5]! * a[6]!) +
    a[2]! * (a[3]! * b[2]! - b[1]! * a[6]!);
  const dz =
    a[0]! * (a[4]! * b[2]! - b[1]! * a[7]!) -
    a[1]! * (a[3]! * b[2]! - b[1]! * a[6]!) +
    b[0]! * (a[3]! * a[7]! - a[4]! * a[6]!);
  return { x: dx / det, y: dy / det, z: dz / det };
}

/**
 * How tall the figure is on screen at the closest altitude the camera allows.
 * Pitch is the rig's own street pitch. This is the size on the map, not the still frame.
 */
export function streetFigurePixels(viewportHeight: number): number {
  const pitch = (autoPitch(MIN_ALT) * Math.PI) / 180;
  const distance = MIN_ALT / Math.cos(pitch);
  return (cameraDistancePx(viewportHeight) * FIGURE_HEIGHT_M * Math.sin(pitch)) / distance;
}
