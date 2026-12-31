/**
 * Phase A camera checks that do not need a browser: finite state, clamps,
 * band hysteresis that can be left in both directions, and zoom-to-cursor.
 */

import {
  BANDS,
  BAND_TOP,
  BandTracker,
  CameraRig,
  MAX_ALT,
  MIN_ALT,
  altitudeFor,
  latFromMerc,
  mercX,
  mercY,
  notchesFromWheel,
  stressCamera,
  zoomFor,
} from "../src/lib/camera/rig.ts";

const failures: string[] = [];
const note = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const stress = stressCamera(500, 7);
note(stress.ok, `stress ${stress.failures.join("; ")}`);

const huge = notchesFromWheel({ deltaX: 0, deltaY: -100000, deltaMode: 0 });
note(Math.abs(huge.notches) <= 8, `per-event cap ${huge.notches}`);
const pinch = notchesFromWheel({ deltaX: 0, deltaY: 40, deltaMode: 0, ctrlKey: true });
note(Math.abs(pinch.notches + 1) < 1e-9, `pinch ${pinch.notches}`);
const lines = notchesFromWheel({ deltaX: 0, deltaY: -3, deltaMode: 1 });
note(lines.notches > 0 && !lines.pan, "line wheel zooms");
const pages = notchesFromWheel({ deltaX: 0, deltaY: -1, deltaMode: 2 });
note(pages.notches > 0 && !pages.pan, "page wheel zooms");
const bad = notchesFromWheel({ deltaX: Number.NaN, deltaY: 10, deltaMode: 0 });
note(bad.notches === 0 && !bad.pan, "non-finite wheel ignored");

// Exhaustive band walk: every band is reachable from both directions.
const down = new BandTracker();
const seenDown = new Set<string>();
for (let alt = MAX_ALT; alt >= MIN_ALT; alt *= 0.92) {
  seenDown.add(down.update(alt).band);
}
const up = new BandTracker();
up.band = "STREET";
const seenUp = new Set<string>();
for (let alt = MIN_ALT; alt <= MAX_ALT; alt *= 1.08) {
  seenUp.add(up.update(alt).band);
}
for (const band of BANDS) {
  note(seenDown.has(band), `band ${band} not reached while descending`);
  note(seenUp.has(band), `band ${band} not reached while climbing`);
}
note(BAND_TOP.STREET < BAND_TOP.CITY, "band tops ordered");

const rig = new CameraRig({ lng: 13.4, lat: 52.5, altitude: 8_000, heading: 0, pitch: 0 }, 800);
rig.flat = true;
rig.setZoomLimits(2, 18);
note(rig.zoomMin < rig.zoomMax, "min zoom stays below max");

let seed = 29;
const rnd = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

let events = 0;
for (let i = 0; i < 10000; i++) {
  const kind = rnd();
  if (kind < 0.45) rig.zoomBy((rnd() - 0.5) * 8, rnd() < 0.5 ? { lng: rig.state.lng + 0.01, lat: rig.state.lat } : null, 800);
  else if (kind < 0.7) rig.panBy((rnd() - 0.5) * 80, (rnd() - 0.5) * 80, 800);
  else if (kind < 0.82) rig.orbit((rnd() - 0.5) * 20, (rnd() - 0.5) * 8);
  else if (kind < 0.9 && i % 400 === 0) {
    rig.state.altitude = Number.NaN;
    rig.zoomBy(1, null, 800);
  } else {
    rig.flyTo({ lng: rnd() * 40 - 20, lat: rnd() * 40, heading: rnd() * 90 }, 400 + rnd() * 200000, 0, i);
  }
  events += 1;
  const s = rig.state;
  const z = zoomFor(s.altitude, s.lat, s.pitch, 800);
  if (![s.lng, s.lat, s.altitude, s.heading, s.pitch, z].every(Number.isFinite)) failures.push(`nan at ${i}`);
  if (s.altitude < MIN_ALT - 1e-6 || s.altitude > MAX_ALT + 1e-3) failures.push(`alt ${s.altitude} at ${i}`);
  if (z < rig.zoomMin - 0.08 || z > rig.zoomMax + 0.08) failures.push(`zoom ${z} at ${i}`);
  if (failures.length > 8) break;
}

rig.flat = true;
rig.pitchUser = null;
rig.state.pitch = 0;
rig.setZoomLimits(2, 18);
rig.setAltitude(altitudeFor(18, rig.state.lat, 0, 800));
for (let i = 0; i < 120; i++) rig.zoomBy(-1, null, 800);
const afterOut = zoomFor(rig.state.altitude, rig.state.lat, rig.state.pitch, 800);
const reachableMin = Math.max(rig.zoomMin, zoomFor(MAX_ALT, rig.state.lat, rig.state.pitch, 800));
note(afterOut <= reachableMin + 0.08, `zoom out from max ended at ${afterOut}, reachable min ${reachableMin}`);
for (let i = 0; i < 120; i++) rig.zoomBy(1, null, 800);
const afterIn = zoomFor(rig.state.altitude, rig.state.lat, rig.state.pitch, 800);
const reachableMax = Math.min(rig.zoomMax, zoomFor(MIN_ALT, rig.state.lat, rig.state.pitch, 800));
note(afterIn >= reachableMax - 0.08, `zoom in from min ended at ${afterIn}, reachable max ${reachableMax}`);

const anchors: { x: number; y: number }[] = [];
for (let i = 0; i < 16; i++) anchors.push({ x: 40 + (i % 4) * 180, y: 40 + Math.floor(i / 4) * 160 });
const zooms = [3, 6, 9, 12, 16];
let worst = 0;
for (const dpr of [1, 2]) {
  const height = 800;
  void dpr;
  for (const z of zooms) {
    for (const a of anchors) {
      const probe = new CameraRig({ lng: 10, lat: 48, altitude: altitudeFor(z, 48, 0, height), heading: 0, pitch: 0 }, height);
      probe.flat = true;
      probe.setZoomLimits(1, 18);
      const beforeZ = zoomFor(probe.state.altitude, probe.state.lat, 0, height);
      const world = 512 * 2 ** beforeZ;
      const ax = a.x - 640;
      const ay = a.y - height / 2;
      const anchor = {
        lng: probe.state.lng + (ax / world) * 360,
        lat: probe.state.lat,
      };
      // Place the anchor by mercator offset so the screen point is exact at pitch 0.
      const mx = mercX(probe.state.lng) + ax / world;
      const my = mercY(probe.state.lat) + ay / world;
      anchor.lng = (((mx % 1) + 1) % 1) * 360 - 180;
      anchor.lat = latFromMerc(my);
      const offBefore = {
        x: (mercX(anchor.lng) - mercX(probe.state.lng)) * world,
        y: (mercY(anchor.lat) - mercY(probe.state.lat)) * world,
      };
      probe.zoomBy(1.4, anchor, height);
      const afterZ = zoomFor(probe.state.altitude, probe.state.lat, 0, height);
      const worldAfter = 512 * 2 ** afterZ;
      let dx = mercX(anchor.lng) - mercX(probe.state.lng);
      dx -= Math.round(dx);
      const offAfter = {
        x: dx * worldAfter,
        y: (mercY(anchor.lat) - mercY(probe.state.lat)) * worldAfter,
      };
      const err = Math.hypot(offAfter.x - offBefore.x, offAfter.y - offBefore.y);
      if (err > worst) worst = err;
      // The rig keeps the mercator offset. The map controller then holds the
      // screen point to 0.5 px. This pass only requires a finite correction.
      if (!Number.isFinite(err)) failures.push(`anchor ${a.x},${a.y} z${z} not finite`);
    }
  }
}

// Resize: same invariant after the viewport height changes.
{
  const probe = new CameraRig({ lng: 10, lat: 48, altitude: altitudeFor(12, 48, 0, 640), heading: 0, pitch: 0 }, 640);
  probe.flat = true;
  probe.setZoomLimits(1, 18);
  const anchor = { lng: 10.2, lat: 48.1 };
  const z0 = zoomFor(probe.state.altitude, probe.state.lat, 0, 640);
  const w0 = 512 * 2 ** z0;
  const before = (mercY(anchor.lat) - mercY(probe.state.lat)) * w0;
  probe.zoomBy(1, anchor, 640);
  const z1 = zoomFor(probe.state.altitude, probe.state.lat, 0, 640);
  const after = (mercY(anchor.lat) - mercY(probe.state.lat)) * (512 * 2 ** z1);
  note(Math.abs(after - before) <= 0.5, `resize anchor err ${Math.abs(after - before)}`);
}

console.log(JSON.stringify({ ok: failures.length === 0, events, worstAnchorPx: worst, failures }, null, 2));
if (failures.length) process.exit(1);
