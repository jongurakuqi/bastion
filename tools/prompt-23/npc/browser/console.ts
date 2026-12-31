/**
 * Opens the console in this tool's Chrome, gets past the briefing, and drives the one camera
 * controller (`window.__cam`, exposed by `?debug`). Nothing here moves the map directly.
 */

import { sleep, type Page } from "./cdp";
import { APP } from "./session";

export const CONSOLE_URL = `${APP}/console?s=munich-winter-surge-2027&seed=527D-C525&day=0&debug`;

/** Marienplatz. The street view and the crowd view both sit inside the same loaded tiles. */
export const MUNICH = { lng: 11.5755, lat: 48.1374 };

export type HoloProbe = {
  zoom: number;
  band: string;
  tiles: number;
  loading: number;
  crowdTiles: number;
  crowdAgents: number;
  fade: number;
  frameMs: number;
  hour: number;
  clockSec: number;
};

/**
 * Clicks "Begin scenario". The clock bar overlaps the button, so the click goes to a point
 * where the button really is the top element.
 */
export async function beginScenario(page: Page): Promise<boolean> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const spot = await page.eval<{ x: number; y: number } | "gone" | null>(`(() => {
      const b = [...document.querySelectorAll("button")].find((el) => el.textContent.trim() === "Begin scenario");
      if (!b) return "gone";
      const r = b.getBoundingClientRect();
      for (let fy = 0.5; fy > 0.05; fy -= 0.1) {
        for (let fx = 0.95; fx > 0.05; fx -= 0.05) {
          const x = r.left + r.width * fx, y = r.top + r.height * fy;
          const top = document.elementFromPoint(x, y);
          if (top && (top === b || b.contains(top))) return { x, y };
        }
      }
      return null;
    })()`);
    if (spot === "gone") return attempt > 0;
    if (spot) {
      await page.click(spot.x, spot.y);
      await sleep(700);
    } else {
      await sleep(400);
    }
  }
  return false;
}

export async function openConsole(page: Page): Promise<void> {
  await page.goto(CONSOLE_URL, 3000);
  for (let i = 0; i < 40; i++) {
    const ready = await page.eval<boolean>("Boolean(window.__map && window.__cam && window.__holo)");
    if (ready) break;
    await sleep(500);
  }
  const began = await beginScenario(page);
  if (!began) throw new Error("console: could not get past the scenario briefing");
  await sleep(800);
}

export async function flyTo(page: Page, lng: number, lat: number, altitude: number, pitch: number, heading: number, ms: number): Promise<void> {
  await page.eval(`window.__cam.flyTo({ lng: ${lng}, lat: ${lat}, heading: ${heading}, pitch: ${pitch} }, ${altitude}, ${ms})`);
  await sleep(ms + 400);
}

export const PROBE_JS = `(() => {
  const h = window.__holo;
  const crowd = h.debug.crowd;
  let agents = 0;
  for (const t of crowd.tiles.values()) agents += t.n;
  return {
    zoom: window.__map.getZoom(),
    band: window.__cam.rig ? window.__cam.rig.band : "",
    tiles: h.debug.tiles.size,
    loading: h.stats.loading,
    crowdTiles: crowd.tiles.size,
    crowdAgents: agents,
    fade: h.debug.fade,
    frameMs: h.frameMs,
    hour: h.activity.hour,
    clockSec: h.opts.clockSec(),
  };
})()`;

export async function probe(page: Page): Promise<HoloProbe> {
  return page.eval<HoloProbe>(PROBE_JS);
}

/** Waits until the hologram has stopped loading tiles and the crowd has people. */
export async function waitForStreet(page: Page, timeoutMs = 60000): Promise<HoloProbe> {
  const t0 = Date.now();
  let last = await probe(page);
  let calm = 0;
  while (Date.now() - t0 < timeoutMs) {
    await sleep(500);
    last = await probe(page);
    if (last.crowdAgents > 0 && last.loading === 0) calm++;
    else calm = 0;
    if (calm >= 4) return last;
  }
  return last;
}
