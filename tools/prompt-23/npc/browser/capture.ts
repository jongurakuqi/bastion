/**
 * Captures the street fixture from the running app: the route arrays of the loaded Munich
 * tiles and the draw matrix of two camera views. Reads `window.__holo.debug` (the product's own
 * debug getter, exposed by `?debug`). Writes nothing in the page.
 */

import { writeFileSync } from "node:fs";

import { FIXTURE_FILE, type Fixture, type FixtureTile, type FixtureView } from "../lib/fixture";
import { sleep, type Page } from "./cdp";
import { MUNICH, flyTo, openConsole, waitForStreet } from "./console";

export const STREET_ALT = 250;
export const CROWD_ALT = 800;

const TILES_JS = `(() => {
  const h = window.__holo;
  const crowd = h.debug.crowd;
  const out = [];
  for (const t of crowd.tiles.values()) {
    const routes = t.len.length;
    const per = Math.round(t.n / routes);
    const gpu = h.debug.tiles.get(t.key);
    const meta = [];
    for (let r = 0; r < routes; r++) meta.push(0, t.destIndex[r * per], t.len[r], t.destKind[r]);
    const [, x, y] = t.key.split("/").map(Number);
    out.push({
      key: t.key, x, y, perRoute: per,
      frame: { offX: t.frame.offX, offY: t.frame.offY, unit: t.frame.unit },
      routePts: Array.from(t.pts), routeOff: Array.from(t.off), routeMeta: meta,
      places: (gpu ? gpu.mesh.places : t.places).map((p) => ({ name: p.name, x: p.x, y: p.y, cls: p.cls || "" })),
      dist: Math.hypot(t.frame.offX + 2048 * t.frame.unit - h.focus.x, t.frame.offY + 2048 * t.frame.unit - h.focus.y),
    });
  }
  return out;
})()`;

const VIEW_JS = `(() => {
  const h = window.__holo, m = window.__map;
  const a = m.unproject([0, 0]), b = m.unproject([innerWidth, innerHeight]);
  const c = m.getCenter();
  const mLng = 111320 * Math.cos(c.lat * Math.PI / 180);
  return {
    lng: c.lng, lat: c.lat, zoom: m.getZoom(),
    width: m.getCanvas().clientWidth, height: m.getCanvas().clientHeight,
    mvp: Array.from(h.mvp), focus: { x: h.focus.x, y: h.focus.y }, camZ: h.debug.cam.z,
    groundM: { w: Math.round(Math.abs(b.lng - a.lng) * mLng), h: Math.round(Math.abs(a.lat - b.lat) * 111320) },
  };
})()`;

type RawView = Omit<FixtureView, "name" | "altitude" | "note">;

export async function pauseClock(page: Page): Promise<boolean> {
  return page.eval<boolean>(`(() => {
    const b = document.querySelector('button[aria-label="Pause the clock"]');
    if (b) b.click();
    return true;
  })()`);
}

/** Busiest stretch of street near the crowd focus: the spot whose street-view rectangle holds the most routes. */
export function pickStreetFocus(tiles: FixtureTile[], cx: number, cy: number, halfW: number, halfH: number): { x: number; y: number; routes: number } {
  const cell = 20;
  const grid = new Map<string, Set<string>>();
  for (const t of tiles) {
    const routes = t.routeOff.length - 1;
    for (let r = 0; r < routes; r++) {
      for (let k = t.routeOff[r]!; k < t.routeOff[r + 1]! - 1; k++) {
        const x0 = t.frame.offX + t.routePts[k * 2]! * t.frame.unit;
        const y0 = t.frame.offY + t.routePts[k * 2 + 1]! * t.frame.unit;
        const x1 = t.frame.offX + t.routePts[k * 2 + 2]! * t.frame.unit;
        const y1 = t.frame.offY + t.routePts[k * 2 + 3]! * t.frame.unit;
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 10));
        for (let s = 0; s <= steps; s++) {
          const x = x0 + ((x1 - x0) * s) / steps;
          const y = y0 + ((y1 - y0) * s) / steps;
          const key = `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
          const set = grid.get(key) ?? new Set<string>();
          set.add(`${t.key}:${r}`);
          grid.set(key, set);
        }
      }
    }
  }
  let best = { x: cx, y: cy, routes: -1 };
  for (let gx = Math.floor((cx - 450) / cell); gx <= Math.floor((cx + 450) / cell); gx++) {
    for (let gy = Math.floor((cy - 450) / cell); gy <= Math.floor((cy + 450) / cell); gy++) {
      if (!grid.has(`${gx},${gy}`)) continue;
      const seen = new Set<string>();
      const nx = Math.ceil(halfW / cell), ny = Math.ceil(halfH / cell);
      for (let dx = -nx; dx <= nx; dx++) {
        for (let dy = -ny; dy <= ny; dy++) {
          const set = grid.get(`${gx + dx},${gy + dy}`);
          if (set) for (const id of set) seen.add(id);
        }
      }
      if (seen.size > best.routes) best = { x: (gx + 0.5) * cell, y: (gy + 0.5) * cell, routes: seen.size };
    }
  }
  return best;
}

export async function captureFixture(page: Page): Promise<Fixture> {
  await openConsole(page);
  await pauseClock(page);
  await flyTo(page, MUNICH.lng, MUNICH.lat, CROWD_ALT, 0, 0, 2500);
  await waitForStreet(page, 90000);
  await sleep(1500);

  const rawTiles = await page.eval<(FixtureTile & { dist: number })[]>(TILES_JS);
  const tiles: FixtureTile[] = rawTiles
    .filter((t) => t.dist < 2600)
    .sort((a, b) => a.dist - b.dist)
    .map((t) => ({ key: t.key, x: t.x, y: t.y, perRoute: t.perRoute, frame: t.frame, routePts: t.routePts, routeOff: t.routeOff, routeMeta: t.routeMeta, places: t.places }));
  if (tiles.length === 0) throw new Error("capture: no crowd tiles near Marienplatz");

  const crowdRaw = await page.eval<RawView>(VIEW_JS);
  const crowd: FixtureView = {
    name: "crowd",
    altitude: CROWD_ALT,
    ...crowdRaw,
    note: "Marienplatz from the top of the STREET band. Many doors and routes in view.",
  };

  const pick = pickStreetFocus(tiles, crowd.focus.x, crowd.focus.y, 133, 83);
  const ll = await page.eval<{ lng: number; lat: number }>(`(() => {
    const f = window.__holo.debug.frame;
    const mx = f.ox + ${pick.x} * f.mpm, my = f.oy + ${pick.y} * f.mpm;
    const n = Math.PI - 2 * Math.PI * my;
    return { lng: mx * 360 - 180, lat: Math.atan(Math.sinh(n)) * 180 / Math.PI };
  })()`);
  await flyTo(page, ll.lng, ll.lat, STREET_ALT, 0, 0, 1500);
  await waitForStreet(page, 30000);
  await sleep(1000);
  const streetRaw = await page.eval<RawView>(VIEW_JS);
  const street: FixtureView = {
    name: "street",
    altitude: STREET_ALT,
    ...streetRaw,
    note: `Stretch of street within 450 m of Marienplatz whose viewport holds the most routes (${pick.routes}).`,
  };

  const world = await page.eval<{ id: string; t0Utc: string }>(`(() => { const w = window.__holo.opts.world(); return { id: w.scenario.id, t0Utc: w.scenario.t0Utc }; })()`);
  const fixture: Fixture = {
    label: "Routes are real OpenStreetMap streets built by the product tile worker. The people placed on them are the product's synthetic sample (DEMO DATA).",
    capturedAt: new Date().toISOString(),
    source: "window.__holo.debug.crowd on /console?debug, tiles from tiles.openfreemap.org",
    scenario: { id: world.id, t0Utc: world.t0Utc, lng: MUNICH.lng },
    city: { id: "city_muc", population: 1_800_000, radiusKm: 11, lat: MUNICH.lat },
    tiles,
    views: [street, crowd],
  };
  writeFileSync(FIXTURE_FILE, `${JSON.stringify(fixture)}\n`);
  return fixture;
}
