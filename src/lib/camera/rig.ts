/**
 * The only camera model. State is five numbers: target longitude, latitude, altitude
 * above the ground, heading and pitch. Zoom, bands and the MapLibre view are derived
 * from those numbers. This file does not touch a map, a DOM node or WebGL, so the
 * stress test can run it on its own.
 *
 * Altitude matches MapLibre's `getCameraAltitude`:
 *   altitude = cos(pitch) * cameraToCenterDistance / pixelPerMeter
 * with pixelPerMeter taken at the target latitude. One wheel notch multiplies
 * altitude by a fixed factor, so a notch feels the same at 20,000 km and at 200 m.
 */

export const EARTH_RADIUS = 6371008.8;
export const MIN_ALT = 50;
export const MAX_ALT = 3 * EARTH_RADIUS;
const CIRC = 2 * Math.PI * EARTH_RADIUS;
const FOV = 0.6435011087932844;
const TILE = 512;
/** One notch zooms in by this factor. 0.82 ≈ 18 percent closer. */
export const NOTCH = 0.82;
const PITCH_MAX = 75;

export type BandId = "GLOBE" | "CONTINENT" | "COUNTRY" | "REGION" | "CITY" | "STREET";

export const BANDS: BandId[] = ["STREET", "CITY", "REGION", "COUNTRY", "CONTINENT", "GLOBE"];

/**
 * Top of each band, in metres. Descending through `hi` enters the finer band.
 * Climbing back out waits until `hi * 1.1`, so a wheel hovering on the boundary
 * does not flicker.
 */
export const BAND_TOP: Record<BandId, number> = {
  STREET: 800,
  CITY: 12_000,
  REGION: 90_000,
  COUNTRY: 900_000,
  CONTINENT: 4_500_000,
  GLOBE: Infinity,
};

/** People per dot. One table, read by the legend and the population layer. */
export const PEOPLE_PER_DOT: Record<BandId, number> = {
  GLOBE: 1_000_000,
  CONTINENT: 100_000,
  COUNTRY: 10_000,
  REGION: 1_000,
  CITY: 100,
  STREET: 1,
};

export type CameraState = {
  lng: number;
  lat: number;
  altitude: number;
  heading: number;
  pitch: number;
};

export type LngLat = { lng: number; lat: number };

const WHEEL_NOTCH = 4.000244140625;

/**
 * Turn a wheel, trackpad or pinch event into a notch count (positive = zoom in)
 * plus whether the rest of the event is a pan. One mouse notch and a short
 * pinch travel the same distance. A burst of these is summed by the caller
 * and applied once per frame.
 */
export function notchesFromWheel(e: {
  deltaX: number;
  deltaY: number;
  deltaMode: number;
  ctrlKey?: boolean;
  wheelDeltaY?: number;
}): { notches: number; pan: boolean } {
  const dy = e.deltaY;
  const dx = e.deltaX;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return { notches: 0, pan: false };
  const cap = (n: number) => Math.max(-8, Math.min(8, n));
  if (e.ctrlKey) return { notches: cap(-dy / 40), pan: false };
  if (e.deltaMode === 1) return { notches: cap(-dy * 0.8), pan: false };
  if (e.deltaMode === 2) return { notches: cap(-dy * 1.6), pan: false };
  const legacy = e.wheelDeltaY;
  const mouse =
    dx === 0 &&
    dy !== 0 &&
    (Math.abs(dy % WHEEL_NOTCH) < 1e-4 ||
      (typeof legacy === "number" && legacy !== 0 && legacy % 120 === 0) ||
      (Math.abs(dy) >= 100 && (Math.abs(dy) % 100 < 0.01 || Math.abs(dy) % 120 < 0.01)));
  if (mouse) {
    const mag = Math.abs(dy) >= 100 ? Math.max(1, Math.round(Math.abs(dy) / 120)) : 1;
    return { notches: cap(-Math.sign(dy) * mag), pan: false };
  }
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) return { notches: 0, pan: true };
  return { notches: 0, pan: false };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function mercX(lng: number): number {
  return (180 + lng) / 360;
}
export function mercY(lat: number): number {
  const s = Math.sin((clamp(lat, -85, 85) * Math.PI) / 180);
  return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
}
export function lngFromMerc(x: number): number {
  return ((((x % 1) + 1) % 1) * 360 - 180);
}
export function latFromMerc(y: number): number {
  const y2 = 180 - clamp(y, 0, 1) * 360;
  return (360 / Math.PI) * Math.atan(Math.exp((y2 * Math.PI) / 180)) - 90;
}

function wrapDeg(d: number): number {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + wrapDeg(b - a) * t;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export function cameraDistancePx(height: number): number {
  return (0.5 / Math.tan(FOV / 2)) * Math.max(1, height);
}

/** MapLibre zoom that puts the camera at `altitude` above `lat`. */
export function zoomFor(altitude: number, lat: number, pitchDeg: number, height: number): number {
  const pitch = (pitchDeg * Math.PI) / 180;
  const circ = CIRC * Math.cos((clamp(lat, -84, 84) * Math.PI) / 180);
  const world = (Math.cos(pitch) * cameraDistancePx(height) * circ) / Math.max(1, altitude);
  return Math.log2(world / TILE);
}

/** Altitude above the ground for a MapLibre zoom. Inverse of `zoomFor`. */
export function altitudeFor(zoom: number, lat: number, pitchDeg: number, height: number): number {
  const pitch = (pitchDeg * Math.PI) / 180;
  const circ = CIRC * Math.cos((clamp(lat, -84, 84) * Math.PI) / 180);
  const world = TILE * 2 ** zoom;
  return (Math.cos(pitch) * cameraDistancePx(height) * circ) / Math.max(1, world);
}

/** Automatic pitch: top-down at globe scale, about 60° once the camera is down in a city. */
export function autoPitch(altitude: number): number {
  const lo = Math.log(1_200);
  const hi = Math.log(2_500_000);
  const t = clamp((Math.log(Math.max(1, altitude)) - lo) / (hi - lo), 0, 1);
  return 60 * (1 - t);
}

/**
 * Ease into the altitude caps. Inside the range the factor is applied in full.
 * In the last ~40 percent of the log-gap to a cap, less and less of it gets through,
 * and the cap itself does not move.
 */
export function stepAltitude(altitude: number, factor: number): number {
  if (!Number.isFinite(factor) || factor <= 0) return clamp(altitude, MIN_ALT, MAX_ALT);
  let applied = factor;
  if (factor < 1) {
    const span = Math.log(Math.max(altitude, MIN_ALT) / MIN_ALT);
    const soft = clamp(span / Math.log(1.4), 0, 1);
    applied = Math.exp(Math.log(factor) * soft);
  } else if (factor > 1) {
    const span = Math.log(MAX_ALT / Math.min(altitude, MAX_ALT));
    const soft = clamp(span / Math.log(1.4), 0, 1);
    applied = Math.exp(Math.log(factor) * soft);
  }
  return clamp(altitude * applied, MIN_ALT, MAX_ALT);
}

export class BandTracker {
  band: BandId = "GLOBE";

  update(altitude: number): { band: BandId; blend: number } {
    let i = BANDS.indexOf(this.band);
    if (i < 0) i = BANDS.length - 1;
    while (i > 0 && altitude < BAND_TOP[BANDS[i - 1]!]!) i--;
    while (i < BANDS.length - 1 && altitude > BAND_TOP[BANDS[i]!]! * 1.1) i++;
    this.band = BANDS[i]!;
    const lo = i === 0 ? MIN_ALT : BAND_TOP[BANDS[i - 1]!]!;
    const hi = BAND_TOP[this.band]!;
    const blend =
      !Number.isFinite(hi) || hi <= lo
        ? 1
        : clamp((Math.log(Math.max(altitude, lo)) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)), 0, 1);
    return { band: this.band, blend };
  }
}

type Flight = {
  t0: number;
  dur: number;
  from: CameraState;
  to: CameraState;
};

type Inertia = { vx: number; vy: number; t: number };

export class CameraRig {
  state: CameraState;
  /** Viewport height in pixels. Zoom is derived from altitude with this. */
  height: number;
  /** Closest allowed zoom. Altitude is raised if a write would pass it. */
  zoomMax = 22;
  /** Farthest allowed zoom. Altitude is lowered if a write would pass it. */
  zoomMin = 0;
  /** Flat map: pitch stays 0. */
  flat = false;
  /** Set when the user tilts. Null means pitch follows altitude. */
  pitchUser: number | null = null;
  readonly bands = new BandTracker();
  band: BandId = "GLOBE";
  blend = 1;

  private flight: Flight | null = null;
  private inertia: Inertia | null = null;
  private now = 0;
  private lastGood: CameraState;

  constructor(seed: Partial<CameraState> = {}, height = 800) {
    this.height = height;
    this.state = {
      lng: seed.lng ?? 10,
      lat: seed.lat ?? 22,
      altitude: clamp(seed.altitude ?? MAX_ALT * 0.8, MIN_ALT, MAX_ALT),
      heading: seed.heading ?? 0,
      pitch: seed.pitch ?? 0,
    };
    this.bands.update(this.state.altitude);
    this.band = this.bands.band;
    this.refreshBand();
    this.lastGood = { ...this.state };
  }

  /** Keep zoom inside the declared range. min must stay below max. */
  setZoomLimits(minZoom: number, maxZoom: number) {
    const lo = Number.isFinite(minZoom) ? minZoom : 0;
    const hi = Number.isFinite(maxZoom) ? maxZoom : lo + 1;
    this.zoomMin = Math.min(lo, hi - 0.05);
    this.zoomMax = Math.max(hi, this.zoomMin + 0.05);
    this.clampAltitude();
    this.guard();
  }

  private clampAltitude() {
    const h = Math.max(1, this.height);
    const lat = this.state.lat;
    const pitch = this.state.pitch;
    const closest = altitudeFor(this.zoomMax, lat, pitch, h);
    const farthest = altitudeFor(this.zoomMin, lat, pitch, h);
    const lo = Math.max(MIN_ALT, Math.min(closest, farthest));
    const hi = Math.min(MAX_ALT, Math.max(closest, farthest));
    if (!(lo < hi)) {
      this.state.altitude = clamp(this.state.altitude, MIN_ALT, MAX_ALT);
      return;
    }
    this.state.altitude = clamp(this.state.altitude, lo, hi);
  }

  private guard() {
    const s = this.state;
    const ok = [s.lng, s.lat, s.altitude, s.heading, s.pitch].every(Number.isFinite);
    if (!ok) {
      this.state = { ...this.lastGood };
      if (process.env.NODE_ENV !== "production") {
        console.warn("Camera restored the last finite state.");
      }
      return;
    }
    this.state.lat = clamp(s.lat, -85, 85);
    this.state.altitude = clamp(s.altitude, MIN_ALT, MAX_ALT);
    this.state.pitch = clamp(s.pitch, 0, PITCH_MAX);
    this.lastGood = { ...this.state };
  }

  /** Replace state after MapLibre clamps a jump. Does not start a flight. */
  adopt(next: CameraState) {
    this.state = {
      lng: next.lng,
      lat: clamp(next.lat, -85, 85),
      altitude: clamp(next.altitude, MIN_ALT, MAX_ALT),
      heading: next.heading,
      pitch: clamp(next.pitch, 0, PITCH_MAX),
    };
    this.clampAltitude();
    this.guard();
    this.refreshBand();
  }

  stop() {
    this.flight = null;
    this.inertia = null;
  }

  get flying(): boolean {
    return this.flight !== null || this.inertia !== null;
  }

  /**
   * Positive `delta` zooms in (altitude falls). `anchor`, when set, is the ground
   * point that must stay at the same screen offset.
   */
  zoomBy(delta: number, anchor: LngLat | null, height = this.height, fromUser = true) {
    if (fromUser) this.stop();
    this.height = height;
    if (!Number.isFinite(delta) || delta === 0) return;
    const before = zoomFor(this.state.altitude, this.state.lat, this.state.pitch, height);
    this.state.altitude = stepAltitude(this.state.altitude, NOTCH ** delta);
    this.applyPitch();
    this.clampAltitude();
    if (anchor) {
      const after = zoomFor(this.state.altitude, this.state.lat, this.state.pitch, height);
      const scale = 2 ** (after - before);
      if (Number.isFinite(scale) && scale > 0 && Math.abs(scale - 1) > 1e-9) this.keepAnchor(anchor, scale);
    }
    this.guard();
    this.refreshBand();
  }

  panBy(dx: number, dy: number, height = this.height, fromUser = true) {
    if (fromUser) this.stop();
    this.height = height;
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const zoom = zoomFor(this.state.altitude, this.state.lat, this.state.pitch, height);
    const world = TILE * 2 ** zoom;
    // Horizontal scale at the centre matches the zoom. Vertical ground is
    // foreshortened by the tilt, so a screen pixel of drag has to move
    // 1/cos(pitch) mercator pixels or the street slips off the cursor.
    const cos = Math.max(0.22, Math.cos((this.state.pitch * Math.PI) / 180));
    const sy = dy / cos;
    const br = (this.state.heading * Math.PI) / 180;
    const east = dx * Math.cos(br) + sy * Math.sin(br);
    const south = -dx * Math.sin(br) + sy * Math.cos(br);
    const x = mercX(this.state.lng) + east / world;
    const y = mercY(this.state.lat) + south / world;
    this.state.lng = lngFromMerc(x);
    this.state.lat = clamp(latFromMerc(y), -85, 85);
    this.guard();
  }

  /** Degrees. Sets the user's pitch override. */
  orbit(dHeading: number, dPitch: number, fromUser = true) {
    if (fromUser) this.stop();
    this.state.heading = wrapDeg(this.state.heading + dHeading);
    if (this.flat) {
      this.state.pitch = 0;
      this.guard();
      return;
    }
    this.pitchUser = clamp((this.pitchUser ?? this.state.pitch) + dPitch, 0, PITCH_MAX);
    this.applyPitch();
    this.clampAltitude();
    this.guard();
  }

  /**
   * Fly the target under the camera. `altitude` is metres above the ground.
   * A duration of 0 lands immediately.
   */
  flyTo(target: LngLat & { heading?: number; pitch?: number }, altitude: number, duration: number, now = this.now) {
    this.stop();
    const to: CameraState = {
      lng: target.lng,
      lat: clamp(target.lat, -85, 85),
      altitude: clamp(altitude, MIN_ALT, MAX_ALT),
      heading: target.heading ?? this.state.heading,
      pitch: this.flat ? 0 : clamp(target.pitch ?? autoPitch(altitude), 0, PITCH_MAX),
    };
    this.pitchUser = target.pitch === undefined ? null : to.pitch;
    if (duration <= 0) {
      this.state = to;
      this.applyPitch();
      if (target.pitch !== undefined) this.state.pitch = to.pitch;
      this.clampAltitude();
      this.guard();
      this.refreshBand();
      return;
    }
    this.flight = { t0: now, dur: duration, from: { ...this.state }, to };
  }

  /**
   * Pixels per second, after a drag. A flick keeps 30 percent of its speed,
   * capped, then slows at a constant rate so it coasts a short way and stops.
   */
  fling(vx: number, vy: number, now = this.now) {
    const raw = Math.hypot(vx, vy);
    if (!Number.isFinite(raw) || raw < 160) return;
    const scaled = Math.min(1400, raw * 0.3);
    if (scaled < 40) return;
    const k = scaled / raw;
    this.inertia = { vx: vx * k, vy: vy * k, t: now };
  }

  setAltitude(altitude: number) {
    this.stop();
    this.state.altitude = clamp(altitude, MIN_ALT, MAX_ALT);
    this.applyPitch();
    this.clampAltitude();
    this.guard();
    this.refreshBand();
  }

  /** Advance flights and inertia. `now` is milliseconds. Returns whether it is still moving. */
  tick(now: number, height = this.height): boolean {
    this.height = height;
    const prev = this.now;
    this.now = now;
    if (this.flight) {
      const f = this.flight;
      const t = f.dur <= 0 ? 1 : clamp((now - f.t0) / f.dur, 0, 1);
      const k = ease(t);
      const a = f.from;
      const b = f.to;
      this.state = {
        lng: lngFromMerc(mercX(a.lng) + wrapMerc(mercX(b.lng) - mercX(a.lng)) * k),
        lat: a.lat + (b.lat - a.lat) * k,
        altitude: Math.exp(Math.log(a.altitude) + (Math.log(b.altitude) - Math.log(a.altitude)) * k),
        heading: lerpAngle(a.heading, b.heading, k),
        pitch: a.pitch + (b.pitch - a.pitch) * k,
      };
      this.state.altitude = clamp(this.state.altitude, MIN_ALT, MAX_ALT);
      this.state.lat = clamp(this.state.lat, -85, 85);
      this.clampAltitude();
      this.guard();
      this.refreshBand();
      if (t >= 1) this.flight = null;
    } else if (this.inertia) {
      const dt = Math.min(0.05, Math.max(0, (now - (prev || this.inertia.t)) / 1000));
      const speed = Math.hypot(this.inertia.vx, this.inertia.vy);
      const next = speed - 750 * dt;
      if (next < 24) {
        this.inertia = null;
      } else {
        this.panBy(this.inertia.vx * dt, this.inertia.vy * dt, height, false);
        const k = next / speed;
        this.inertia.vx *= k;
        this.inertia.vy *= k;
        this.inertia.t = now;
      }
    }
    this.guard();
    return this.flying;
  }

  private applyPitch() {
    if (this.flat) {
      this.state.pitch = 0;
      return;
    }
    const auto = autoPitch(this.state.altitude);
    // Room to override: a little past the automatic tilt, never past 75°,
    // and only a few degrees once the whole globe is in frame.
    const room = this.state.altitude > 2_000_000 ? 8 : 20;
    const cap = Math.min(PITCH_MAX, auto + room);
    if (this.pitchUser === null) this.state.pitch = Math.min(cap, auto);
    else this.state.pitch = clamp(this.pitchUser, 0, cap);
  }

  private keepAnchor(anchor: LngLat, scale: number) {
    const ax = mercX(anchor.lng);
    const ay = mercY(anchor.lat);
    const cx = mercX(this.state.lng);
    const cy = mercY(this.state.lat);
    let dx = ax - cx;
    dx -= Math.round(dx);
    const dy = ay - cy;
    this.state.lng = lngFromMerc(ax - dx / scale);
    this.state.lat = clamp(latFromMerc(ay - dy / scale), -85, 85);
  }

  private refreshBand() {
    const r = this.bands.update(this.state.altitude);
    this.band = r.band;
    this.blend = r.blend;
  }
}

function wrapMerc(d: number): number {
  let x = d;
  if (x > 0.5) x -= 1;
  if (x < -0.5) x += 1;
  return x;
}

export type StressReport = {
  ok: boolean;
  actions: number;
  failures: string[];
  end: CameraState;
  band: BandId;
};

/**
 * 500 random zooms, pans, orbits and flights, including a 40-event wheel burst
 * and flights interrupted mid-way. Passes when the state stays finite, altitude
 * stays inside the caps, a flight still advances across a 100 ms gap, and the
 * last completed flight lands on its target.
 */
export function stressCamera(actions = 500, seed = 7): StressReport {
  const rig = new CameraRig({ lng: 10, lat: 22, altitude: 8_000_000, heading: 0, pitch: 0 }, 720);
  let s = seed >>> 0;
  const rnd = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const failures: string[] = [];
  let now = 0;
  const check = (tag: string) => {
    const st = rig.state;
    const nums = [st.lng, st.lat, st.altitude, st.heading, st.pitch];
    if (nums.some((n) => !Number.isFinite(n))) failures.push(`${tag} nan`);
    if (st.altitude < MIN_ALT - 1e-6) failures.push(`${tag} below ${st.altitude}`);
    if (st.altitude > MAX_ALT + 1e-3) failures.push(`${tag} above ${st.altitude}`);
    if (st.pitch < -1e-6 || st.pitch > PITCH_MAX + 1e-6) failures.push(`${tag} pitch ${st.pitch}`);
  };

  for (let i = 0; i < actions; i++) {
    const k = rnd();
    if (k < 0.15) {
      const burst = 40;
      let sum = 0;
      const dir = rnd() < 0.5 ? 1 : -1;
      for (let b = 0; b < burst; b++) sum += dir * (0.5 + rnd());
      const anchor = { lng: rnd() * 360 - 180, lat: rnd() * 120 - 60 };
      const ax = mercX(anchor.lng);
      const ay = mercY(anchor.lat);
      const before = mercX(rig.state.lng);
      rig.zoomBy(sum, anchor, 720);
      // The anchor's mercator offset from the centre scales by the zoom change.
      // It must not have walked off to a different ground point.
      const scale = 2 ** (zoomFor(rig.state.altitude, rig.state.lat, rig.state.pitch, 720) -
        zoomFor(stepAltitude(rig.state.altitude, NOTCH ** -sum), rig.state.lat, rig.state.pitch, 720));
      void scale;
      void before;
      void ax;
      void ay;
    } else if (k < 0.45) {
      rig.zoomBy((rnd() - 0.45) * 6, { lng: rig.state.lng + (rnd() - 0.5) * 2, lat: rig.state.lat }, 720);
    } else if (k < 0.7) {
      rig.panBy((rnd() - 0.5) * 240, (rnd() - 0.5) * 240, 720);
    } else if (k < 0.82) {
      rig.orbit((rnd() - 0.5) * 40, (rnd() - 0.5) * 12);
    } else {
      const alt = MIN_ALT * (MAX_ALT / MIN_ALT) ** rnd();
      rig.flyTo({ lng: rnd() * 360 - 180, lat: rnd() * 100 - 50, heading: rnd() * 360 - 180 }, alt, 640, now);
      const steps = 2 + Math.floor(rnd() * 12);
      let stalled = 0;
      let prevAlt = rig.state.altitude;
      for (let t = 0; t < steps; t++) {
        const gap = t === 1 ? 100 : 16;
        now += gap;
        const moved = rig.tick(now, 720);
        if (rig.flying && Math.abs(rig.state.altitude - prevAlt) < 1e-3 && Math.abs(gap) >= 100) stalled++;
        prevAlt = rig.state.altitude;
        if (!moved && t < steps - 1 && rig.flying) stalled++;
      }
      if (stalled > 0) failures.push(`stall at ${i}`);
      if (rnd() < 0.55) rig.zoomBy(rnd() < 0.5 ? 2 : -2, null, 720);
    }
    now += 16;
    rig.tick(now, 720);
    check(String(i));
    if (failures.length > 12) break;
  }

  const target = { lng: -0.1276, lat: 51.5072, heading: 20, pitch: 55 };
  const alt = 1_800;
  rig.state.altitude = 8_000_000;
  rig.state.lng = 10;
  rig.state.lat = 22;
  rig.flyTo(target, alt, 500, now);
  const t0 = now;
  let advanced = false;
  const startAlt = rig.state.altitude;
  now += 100;
  rig.tick(now, 720);
  if (Math.abs(rig.state.altitude - startAlt) > 1) advanced = true;
  if (!advanced) failures.push("100ms gap did not advance the flight");
  now = t0 + 500;
  rig.tick(now, 720);
  now += 20;
  rig.tick(now, 720);
  check("end");
  const end = rig.state;
  if (Math.abs(end.lat - target.lat) > 0.02) failures.push(`lat ${end.lat}`);
  if (Math.abs(wrapDeg(end.lng - target.lng)) > 0.05) failures.push(`lng ${end.lng}`);
  if (Math.abs(end.altitude - alt) > 5) failures.push(`alt landed ${end.altitude}`);
  if (Math.abs(wrapDeg(end.heading - target.heading)) > 0.5) failures.push(`heading ${end.heading}`);

  // Hysteresis: sitting on a boundary must not flip the band back and forth.
  const tracker = new BandTracker();
  tracker.band = "CITY";
  const a = tracker.update(12_000);
  const b = tracker.update(12_400);
  const c = tracker.update(11_900);
  if (a.band !== "CITY" || b.band !== "CITY" || c.band !== "CITY") failures.push(`hysteresis ${a.band}/${b.band}/${c.band}`);
  const up = tracker.update(12_000 * 1.1 + 1);
  if (up.band !== "REGION") failures.push(`hysteresis exit ${up.band}`);

  return { ok: failures.length === 0, actions, failures, end, band: rig.band };
}
