/**
 * Session check for the camera audit: signs in, opens the console and prints what
 * the page exposes, once per few seconds, so a slow or broken boot is visible.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs tools/prompt-23/camera/explore.ts
 */

import { writeFileSync } from "node:fs";

import { sleep } from "./cdp";
import { CONSOLE_URL, VIEWPORT, ensureSignedIn, openBrowser } from "./session";

function snapshot() {
  const w = window as unknown as Record<string, unknown>;
  const cam = w.__cam as { rig: { state: unknown; band: string } } | undefined;
  const map = w.__map as
    | { loaded: () => boolean; isStyleLoaded: () => boolean; getZoom: () => number; transform: object }
    | undefined;
  return {
    href: location.pathname + location.search,
    modal: document.body.dataset.modal ?? null,
    cam: Boolean(cam),
    map: Boolean(map),
    styleLoaded: map ? map.isStyleLoaded() : null,
    loaded: map ? map.loaded() : null,
    state: cam?.rig.state ?? null,
    band: cam?.rig.band ?? null,
    canvases: Array.from(document.querySelectorAll("canvas")).map((c) => `${c.className || "(none)"} ${c.width}x${c.height}`),
    focus: document.hasFocus(),
    visibility: document.visibilityState,
    dpr: window.devicePixelRatio,
  };
}

function details() {
  const w = window as unknown as Record<string, unknown>;
  const map = w.__map as
    | { getCanvas: () => HTMLCanvasElement; transform: object; getRoll?: () => number; getProjection?: () => unknown }
    | undefined;
  if (!map) return null;
  const canvas = map.getCanvas();
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  const dbg = gl?.getExtension("WEBGL_debug_renderer_info");
  const names = new Set<string>();
  let proto: object | null = map.transform;
  while (proto && proto !== Object.prototype) {
    for (const n of Object.getOwnPropertyNames(proto)) names.add(n);
    proto = Object.getPrototypeOf(proto) as object | null;
  }
  return {
    renderer: dbg && gl ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "unknown",
    roll: map.getRoll?.(),
    projection: map.getProjection?.(),
    transform: Array.from(names).sort(),
    buttons: Array.from(document.querySelectorAll<HTMLButtonElement>("button")).map((b) => {
      const r = b.getBoundingClientRect();
      return `${b.getAttribute("aria-label") ?? (b.textContent ?? "").trim().slice(0, 30)} @${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    }),
  };
}

async function main() {
  const { browser, chromeStarted } = await openBrowser();
  const page = await browser.newPage();
  try {
    await page.setViewport(VIEWPORT.width, VIEWPORT.height, VIEWPORT.dpr);
    const auth = await ensureSignedIn(page);
    console.log(JSON.stringify({ chromeStarted, auth }));
    const t0 = Date.now();
    await page.navigate(CONSOLE_URL, 500);
    for (let i = 0; i < 12; i++) {
      const s = await page.run(snapshot);
      console.log(Date.now() - t0, JSON.stringify(s));
      if (s.cam && s.styleLoaded) break;
      await sleep(5000);
    }
    console.log(JSON.stringify(await page.run(details)));
    console.log(JSON.stringify(page.errors.slice(0, 6)).slice(0, 1800));
    writeFileSync("/tmp/p23-camera-explore.png", await page.screenshot());
  } finally {
    await page.close().catch(() => undefined);
    browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
