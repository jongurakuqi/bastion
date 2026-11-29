/**
 * Orthographic globe maths for the dashboard preview. Pure functions only; the
 * canvas component owns drawing. This globe never touches the console camera.
 */

export type LatLng = { lat: number; lng: number };
/** Centre of the visible hemisphere, degrees. */
export type Rotation = { lon0: number; lat0: number };

export const DEG = Math.PI / 180;
export const LAT_LIMIT = 80;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 4;
export const ZOOM_STEP = 1.25;

export function wrapLon(lon: number): number {
  const w = ((((lon + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
}

export function clampLat(lat: number): number {
  return Math.max(-LAT_LIMIT, Math.min(LAT_LIMIT, lat));
}

export function clampZoom(z: number): number {
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, z));
}

/** Signed shortest longitude difference to - from, in (-180, 180]. */
export function lonDelta(from: number, to: number): number {
  return wrapLon(to - from);
}

export type Projected = { x: number; y: number; z: number; visible: boolean };

/**
 * Unit-sphere orthographic projection. x right, y up, z towards the viewer.
 * A point is on the near side when z > 0.
 */
export function project(p: LatLng, r: Rotation): Projected {
  const lat = p.lat * DEG;
  const dl = (p.lng - r.lon0) * DEG;
  const lat0 = r.lat0 * DEG;
  const cosLat = Math.cos(lat);
  const x = cosLat * Math.sin(dl);
  const y = Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * cosLat * Math.cos(dl);
  const z = Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * cosLat * Math.cos(dl);
  return { x, y, z, visible: z > 0 };
}

/** Screen position for a projected point. Screen y grows downwards. */
export function toScreen(p: { x: number; y: number }, cx: number, cy: number, radius: number): { sx: number; sy: number } {
  return { sx: cx + p.x * radius, sy: cy - p.y * radius };
}

type Vec3 = [number, number, number];

export function toVec(p: LatLng): Vec3 {
  const lat = p.lat * DEG;
  const lng = p.lng * DEG;
  return [Math.cos(lat) * Math.cos(lng), Math.cos(lat) * Math.sin(lng), Math.sin(lat)];
}

export function fromVec([x, y, z]: Vec3): LatLng {
  return { lat: Math.asin(Math.max(-1, Math.min(1, z))) / DEG, lng: Math.atan2(y, x) / DEG };
}

/** Central angle between two points, radians. */
export function centralAngle(a: LatLng, b: LatLng): number {
  const va = toVec(a);
  const vb = toVec(b);
  const dot = va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2];
  return Math.acos(Math.max(-1, Math.min(1, dot)));
}

export type ArcPoint = LatLng & { lift: number };

/**
 * Great-circle arc by spherical linear interpolation, `segments + 1` points.
 * `lift` raises the middle of the arc off the surface (fraction of the radius)
 * so routes read above the land dots.
 */
export function greatCircleArc(a: LatLng, b: LatLng, segments = 48, maxLift = 0.12): ArcPoint[] {
  const omega = centralAngle(a, b);
  const va = toVec(a);
  const vb = toVec(b);
  const out: ArcPoint[] = [];
  const lift = maxLift * Math.min(1, omega / (Math.PI / 2));
  for (let k = 0; k <= segments; k++) {
    const t = k / segments;
    let v: Vec3;
    if (omega < 1e-9) v = va;
    else {
      const s = Math.sin(omega);
      const wa = Math.sin((1 - t) * omega) / s;
      const wb = Math.sin(t * omega) / s;
      v = [wa * va[0] + wb * vb[0], wa * va[1] + wb * vb[1], wa * va[2] + wb * vb[2]];
    }
    out.push({ ...fromVec(v), lift: lift * Math.sin(Math.PI * t) });
  }
  return out;
}

/**
 * Projects a lifted arc point. It is drawn when on the near side, or when its
 * lift carries it outside the disc so it shows past the limb.
 */
export function projectLifted(p: ArcPoint, r: Rotation): Projected {
  const base = project(p, r);
  const k = 1 + p.lift;
  const x = base.x * k;
  const y = base.y * k;
  const z = base.z * k;
  return { x, y, z, visible: z > 0 || x * x + y * y > 1 };
}

/** Degrees of rotation per pixel of drag at a given radius in pixels. */
export function dragToRotation(dxPx: number, dyPx: number, radiusPx: number): { dLon: number; dLat: number } {
  const k = 1 / (radiusPx * DEG);
  return { dLon: -dxPx * k, dLat: dyPx * k };
}

export function applyRotation(r: Rotation, dLon: number, dLat: number): Rotation {
  return { lon0: wrapLon(r.lon0 + dLon), lat0: clampLat(r.lat0 + dLat) };
}

/* Inertia ----------------------------------------------------------------- */

/** Velocity in degrees per second. */
export type Velocity = { vLon: number; vLat: number };

export const INERTIA_TAU_S = 0.35;
export const INERTIA_STOP = 0.5;

/** Exponential decay of drag velocity. Exact for any dt, so frame rate does not change the glide. */
export function stepInertia(r: Rotation, v: Velocity, dtS: number): { rotation: Rotation; velocity: Velocity; moving: boolean } {
  const decay = Math.exp(-dtS / INERTIA_TAU_S);
  // Distance travelled is the integral of v0 * exp(-t / tau) over the step.
  const travel = INERTIA_TAU_S * (1 - decay);
  const rotation = applyRotation(r, v.vLon * travel, v.vLat * travel);
  const velocity = { vLon: v.vLon * decay, vLat: v.vLat * decay };
  const moving = Math.hypot(velocity.vLon, velocity.vLat) > INERTIA_STOP;
  return { rotation, velocity: moving ? velocity : { vLon: 0, vLat: 0 }, moving };
}

/* Follower ---------------------------------------------------------------- */

export const FOLLOW_TAU_S = 0.22;
export const FOLLOW_DONE_DEG = 0.05;

/**
 * Eases the globe towards one target. A new target replaces the old one, so
 * hovering across many cards never queues flights.
 */
export type Follower = { target: Rotation | null; targetZoom: number | null };

export function retarget(target: Rotation | null, targetZoom: number | null = null): Follower {
  return { target, targetZoom };
}

export function stepFollower(
  r: Rotation,
  zoom: number,
  f: Follower,
  dtS: number,
): { rotation: Rotation; zoom: number; follower: Follower; moving: boolean } {
  const a = 1 - Math.exp(-dtS / FOLLOW_TAU_S);
  let rotation = r;
  let nextZoom = zoom;
  let moving = false;
  let target = f.target;
  let targetZoom = f.targetZoom;
  if (target) {
    const dLon = lonDelta(r.lon0, target.lon0);
    const dLat = clampLat(target.lat0) - r.lat0;
    if (Math.abs(dLon) < FOLLOW_DONE_DEG && Math.abs(dLat) < FOLLOW_DONE_DEG) {
      rotation = { lon0: wrapLon(target.lon0), lat0: clampLat(target.lat0) };
      target = null;
    } else {
      rotation = applyRotation(r, dLon * a, dLat * a);
      moving = true;
    }
  }
  if (targetZoom !== null) {
    const dz = clampZoom(targetZoom) - zoom;
    if (Math.abs(dz) < 1e-3) {
      nextZoom = clampZoom(targetZoom);
      targetZoom = null;
    } else {
      nextZoom = zoom + dz * a;
      moving = true;
    }
  }
  return { rotation, zoom: nextZoom, follower: { target, targetZoom }, moving };
}

/** Rotation that centres a set of places (mean direction), slightly north-up biased. */
export function rotationFor(places: readonly LatLng[]): Rotation {
  if (places.length === 0) return DEFAULT_ROTATION;
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of places) {
    const v = toVec(p);
    x += v[0];
    y += v[1];
    z += v[2];
  }
  const c = fromVec([x, y, z]);
  return { lon0: wrapLon(c.lng), lat0: clampLat(c.lat) };
}

export const DEFAULT_ROTATION: Rotation = { lon0: 20, lat0: 20 };

/* Graticule --------------------------------------------------------------- */

/** Meridians and parallels as polylines, every `step` degrees. */
export function graticule(step = 30, sample = 3): LatLng[][] {
  const lines: LatLng[][] = [];
  for (let lng = -180; lng < 180; lng += step) {
    const line: LatLng[] = [];
    for (let lat = -90; lat <= 90; lat += sample) line.push({ lat, lng });
    lines.push(line);
  }
  for (let lat = -90 + step; lat < 90; lat += step) {
    const line: LatLng[] = [];
    for (let lng = -180; lng <= 180; lng += sample) line.push({ lat, lng });
    lines.push(line);
  }
  return lines;
}

/* Land dots --------------------------------------------------------------- */

type Ring = number[][];
type Polygon = Ring[];
export type GeoFeature = { geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown } };

function pointInRing(lng: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i]![0]!;
    const yi = ring[i]![1]!;
    const xj = ring[j]![0]!;
    const yj = ring[j]![1]!;
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lng: number, lat: number, poly: Polygon): boolean {
  if (!poly[0] || !pointInRing(lng, lat, poly[0])) return false;
  for (let h = 1; h < poly.length; h++) if (pointInRing(lng, lat, poly[h]!)) return false;
  return true;
}

/**
 * Dot-matrix land: an equal-area grid (`stepDeg` along meridians) kept where the
 * point falls inside a country polygon. Returns interleaved [lat, lng] pairs.
 */
export function landDots(features: readonly GeoFeature[], stepDeg = 2): Float32Array {
  const polys: { poly: Polygon; minX: number; maxX: number; minY: number; maxY: number }[] = [];
  for (const f of features) {
    const list = (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates) as Polygon[];
    for (const poly of list) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const [x, y] of poly[0] ?? []) {
        minX = Math.min(minX, x!);
        maxX = Math.max(maxX, x!);
        minY = Math.min(minY, y!);
        maxY = Math.max(maxY, y!);
      }
      polys.push({ poly, minX, maxX, minY, maxY });
    }
  }
  const out: number[] = [];
  for (let lat = -84 + stepDeg / 2; lat < 84; lat += stepDeg) {
    const lonStep = stepDeg / Math.max(0.15, Math.cos(lat * DEG));
    const count = Math.floor(360 / lonStep);
    const offset = (360 - count * lonStep) / 2;
    for (let k = 0; k < count; k++) {
      const lng = -180 + offset + k * lonStep;
      for (const p of polys) {
        if (lat < p.minY || lat > p.maxY || lng < p.minX || lng > p.maxX) continue;
        if (pointInPolygon(lng, lat, p.poly)) {
          out.push(lat, lng);
          break;
        }
      }
    }
  }
  return new Float32Array(out);
}
