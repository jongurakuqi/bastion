/**
 * Browser checks for the camera lab and the console map.
 * Needs a dev server on localhost:3000, Playwright, and a signed-in storage state
 * at BASTION_STATE (default /tmp/pw/bastion-state.json).
 */
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

mkdirSync("/opt/cursor/artifacts", { recursive: true });

const browser = await chromium.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: ["--use-gl=angle", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});

const failures = [];
const notes = {};

function check(ok, msg) {
  if (!ok) failures.push(msg);
}

const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  storageState: "/tmp/pw/bastion-state.json",
});
const page = await context.newPage();
page.on("pageerror", (e) => failures.push(`pageerror ${e}`));

await page.goto("http://localhost:3000/dev/camera-lab", { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__cameraLab && window.__cam && window.__map), null, { timeout: 30000 });

const suite = await page.evaluate(() => window.__cameraLab.runSuite({ mixedMs: 60000 }));
notes.suite = {
  ok: suite.ok,
  events: suite.events,
  stuck: suite.stuck,
  recoveries: suite.recoveries,
  frames: suite.frames,
  failures: suite.failures,
  zoomOutFromMax: suite.zoomOutFromMax,
  zoomInFromMin: suite.zoomInFromMin,
};
check(suite.ok, `lab suite ${suite.failures.join("; ")}`);

const frameTimes = await page.evaluate(async () => {
  const samples = [];
  let last = performance.now();
  let frames = 0;
  await new Promise((resolve) => {
    const step = (now) => {
      samples.push(now - last);
      last = now;
      frames += 1;
      if (frames < 90) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  const canvas = window.__cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  for (let i = 0; i < 30; i++) {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 200, clientY: box.top + 160, deltaY: i % 2 ? 120 : -120 }));
  }
  const busy = [];
  last = performance.now();
  frames = 0;
  await new Promise((resolve) => {
    const step = (now) => {
      busy.push(now - last);
      last = now;
      frames += 1;
      if (frames < 90) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
  const stat = (xs) => {
    const s = xs.slice(1).sort((a, b) => a - b);
    return { n: s.length, p50: s[Math.floor(s.length * 0.5)], p95: s[Math.floor(s.length * 0.95)], max: s[s.length - 1] };
  };
  return { idle: stat(samples), zooming: stat(busy) };
});
notes.frameTimes = frameTimes;

const counts = await page.evaluate(() => window.__cameraLab.remount(20));
notes.remount = counts;
check(counts.length === 20 && counts.every((n) => n === counts[0] && n > 0), `listener counts ${counts.join(",")}`);

const anchor = await page.evaluate(async () => {
  const cam = window.__cam;
  const map = window.__map;
  const anchors = [];
  for (let i = 0; i < 16; i++) anchors.push({ x: 80 + (i % 4) * 280, y: 80 + Math.floor(i / 4) * 160 });
  const zooms = [4, 7, 10, 13, 16];
  let worst = 0;
  let fails = 0;
  for (const mode of ["2d", "3d"]) {
    cam.getMode = () => mode;
    cam.applyLimits();
    for (const z of zooms) {
      cam.fly({ lng: 13.405, lat: 52.52, zoom: z, ms: 0 });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const a of anchors) {
        const ll = map.unproject([a.x, a.y]);
        cam.zoomBy(1.2, a);
        const p = map.project([ll.lng, ll.lat]);
        const err = Math.hypot(p.x - a.x, p.y - a.y);
        if (err > worst) worst = err;
        if (!(err <= 0.5)) fails++;
        cam.zoomBy(-1.2, a);
      }
    }
  }
  return { worst, fails };
});
notes.anchor = anchor;
check(anchor.fails === 0, `anchor fails ${anchor.fails} worst ${anchor.worst}`);

await page.setViewportSize({ width: 900, height: 640 });
await page.waitForTimeout(200);
const afterResize = await page.evaluate(async () => {
  const cam = window.__cam;
  const map = window.__map;
  cam.fly({ lng: 13.405, lat: 52.52, zoom: 12, ms: 0 });
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const a = { x: 220, y: 180 };
  const ll = map.unproject([a.x, a.y]);
  cam.zoomBy(1.2, a);
  const p = map.project([ll.lng, ll.lat]);
  const canvas = map.getCanvas();
  return {
    err: Math.hypot(p.x - a.x, p.y - a.y),
    cssW: canvas.clientWidth,
    cssH: canvas.clientHeight,
    viewW: window.innerWidth,
    viewH: window.innerHeight,
  };
});
notes.resize = afterResize;
check(afterResize.err <= 0.5, `resize anchor ${afterResize.err}`);
check(afterResize.cssW === afterResize.viewW && afterResize.cssH === afterResize.viewH, "canvas does not fill after resize");

// Hidden tab for 10 s, then zoom out.
const hidden = await page.evaluate(async () => {
  const cam = window.__cam;
  cam.fly({ lng: 13.405, lat: 52.52, zoom: 12, ms: 0 });
  Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
  document.dispatchEvent(new Event("visibilitychange"));
  await new Promise((r) => setTimeout(r, 10000));
  Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  document.dispatchEvent(new Event("visibilitychange"));
  window.dispatchEvent(new Event("focus"));
  await new Promise((r) => requestAnimationFrame(r));
  const before = cam.view.zoom;
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 100, clientY: box.top + 100, deltaY: 120 }));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { before, after: cam.view.zoom };
});
notes.hidden = hidden;
check(hidden.after < hidden.before - 0.05, `hidden tab zoom ${hidden.before} -> ${hidden.after}`);

// Pointer down, release outside, zoom within one frame.
await page.mouse.move(400, 300);
await page.mouse.down();
await page.mouse.move(460, 340);
await page.mouse.move(-10, -10);
await page.mouse.up();
const afterPointer = await page.evaluate(async () => {
  const cam = window.__cam;
  const before = cam.view.zoom;
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 120, clientY: box.top + 120, deltaY: 120 }));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return { before, after: cam.view.zoom, cursor: canvas.style.cursor };
});
notes.pointer = afterPointer;
check(afterPointer.after < afterPointer.before - 0.02, `pointer release zoom ${afterPointer.before} -> ${afterPointer.after}`);

// Fullscreen
await page.setViewportSize({ width: 1280, height: 800 });
await page.waitForTimeout(200);
const fs = await page.evaluate(async () => {
  const cam = window.__cam;
  await cam.toggleFullscreen();
  await new Promise((r) => setTimeout(r, 300));
  const canvas = cam.map.getCanvas();
  return {
    active: Boolean(document.fullscreenElement),
    cssW: canvas.clientWidth,
    cssH: canvas.clientHeight,
    viewW: window.innerWidth,
    viewH: window.innerHeight,
  };
});
notes.fullscreenEnter = fs;
await page.screenshot({ path: "/opt/cursor/artifacts/camera_fullscreen_enter.png" });
const fsExit = await page.evaluate(async () => {
  const cam = window.__cam;
  if (document.fullscreenElement) await cam.toggleFullscreen();
  await new Promise((r) => setTimeout(r, 300));
  const canvas = cam.map.getCanvas();
  return {
    active: Boolean(document.fullscreenElement),
    cssW: canvas.clientWidth,
    cssH: canvas.clientHeight,
    viewW: window.innerWidth,
    viewH: window.innerHeight,
  };
});
notes.fullscreenExit = fsExit;
await page.screenshot({ path: "/opt/cursor/artifacts/camera_fullscreen_exit.png" });
check(fs.cssW === fs.viewW && fs.cssH === fs.viewH, `fullscreen enter fill ${JSON.stringify(fs)}`);
check(fsExit.cssW === fsExit.viewW && fsExit.cssH === fsExit.viewH, `fullscreen exit fill ${JSON.stringify(fsExit)}`);
if (!fs.active) notes.fullscreenBlocked = true;

// Two tabs
const pageB = await context.newPage();
await pageB.goto("http://localhost:3000/dev/camera-lab", { waitUntil: "domcontentloaded" });
await pageB.waitForFunction(() => Boolean(window.__cam), null, { timeout: 30000 });
const two = await page.evaluate(async () => {
  window.__cam.fly({ lng: 13.405, lat: 52.52, zoom: 14, ms: 0 });
  return window.__cam.view.zoom;
});
const other = await pageB.evaluate(() => window.__cam.view.zoom);
await pageB.evaluate(async () => {
  const cam = window.__cam;
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 80, clientY: box.top + 80, deltaY: -120 }));
  }
  await new Promise((r) => setTimeout(r, 80));
});
const otherIn = await pageB.evaluate(() => window.__cam.view.zoom);
await pageB.evaluate(async () => {
  const cam = window.__cam;
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 80, clientY: box.top + 80, deltaY: 120 }));
  }
  await new Promise((r) => setTimeout(r, 80));
});
const otherOut = await pageB.evaluate(() => window.__cam.view.zoom);
const firstStill = await page.evaluate(() => window.__cam.view.zoom);
notes.tabs = { two, other, otherIn, otherOut, firstStill };
check(Math.abs(other - two) > 1, "second tab did not start independent");
check(otherOut < otherIn - 0.3, "second tab could not zoom out");
check(Math.abs(firstStill - two) < 0.2, "first tab moved when the second zoomed");

// Console: the user-facing map.
const consolePage = await context.newPage();
await consolePage.goto("http://localhost:3000/console?debug=1", { waitUntil: "domcontentloaded" });
await consolePage.waitForSelector("[data-console-mode]", { timeout: 30000 });
await consolePage.evaluate(() => document.querySelector(".bastion-brief-btn.is-primary")?.click());
await consolePage.waitForFunction(() => Boolean(window.__cam && window.__map), null, { timeout: 20000 });
await consolePage.waitForTimeout(500);
const consoleZoom = await consolePage.evaluate(async () => {
  const cam = window.__cam;
  cam.fly({ lng: 13.405, lat: 52.52, zoom: 13, ms: 0 });
  await new Promise((r) => setTimeout(r, 50));
  const landed = { zoom: cam.view.zoom, mapZoom: window.__map.getZoom(), lng: window.__map.getCenter().lng };
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  for (let i = 0; i < 10; i++) {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + box.width * 0.6, clientY: box.top + box.height * 0.45, deltaY: -120 }));
  }
  await new Promise((r) => setTimeout(r, 120));
  const zoomed = cam.view.zoom;
  for (let i = 0; i < 10; i++) {
    canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + box.width * 0.6, clientY: box.top + box.height * 0.45, deltaY: 120 }));
  }
  await new Promise((r) => setTimeout(r, 120));
  return {
    landed,
    zoomed,
    out: cam.view.zoom,
    max: cam.view.maxZoom,
    cssW: canvas.clientWidth,
    cssH: canvas.clientHeight,
    viewW: window.innerWidth,
    viewH: window.innerHeight,
    reset: Boolean(document.querySelector('button[aria-label="Reset view"]')),
    full: Boolean(document.querySelector('button[aria-label="Full screen"]')),
  };
});
notes.console = consoleZoom;
check(Math.abs(consoleZoom.landed.lng - 13.405) < 0.05, `console instant fly lng ${consoleZoom.landed.lng}`);
check(consoleZoom.zoomed > consoleZoom.landed.zoom + 0.4, "console wheel in failed");
check(consoleZoom.out < consoleZoom.zoomed - 0.4, "console wheel out failed");
check(consoleZoom.zoomed <= consoleZoom.max + 0.15, `console zoom passed max ${consoleZoom.zoomed}`);
check(consoleZoom.cssW === consoleZoom.viewW && consoleZoom.cssH === consoleZoom.viewH, "console canvas does not fill");
check(consoleZoom.reset && consoleZoom.full, "reset or fullscreen control missing");
await consolePage.screenshot({ path: "/opt/cursor/artifacts/camera_console_after_zoom.png" });

// Browser zoom via CDP page scale, then map zoom out.
const client = await consolePage.context().newCDPSession(consolePage);
await client.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.25 });
await consolePage.waitForTimeout(300);
const scaled = await consolePage.evaluate(async () => {
  const cam = window.__cam;
  const before = cam.view.zoom;
  const canvas = cam.map.getCanvas();
  const box = canvas.getBoundingClientRect();
  canvas.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: box.left + 200, clientY: box.top + 200, deltaY: 120 }));
  await new Promise((r) => setTimeout(r, 180));
  return { before, after: cam.view.zoom, scale: window.visualViewport?.scale ?? 1 };
});
notes.browserZoom = scaled;
check(scaled.after < scaled.before - 0.02, `zoom out after page scale ${scaled.before} -> ${scaled.after}`);
await client.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });

// Phone widths: nav controls stay inside the viewport.
const phone = [];
for (const w of [320, 375, 414]) {
  const p = await context.newPage();
  await p.setViewportSize({ width: w, height: 720 });
  await p.goto("http://localhost:3000/console?debug=1", { waitUntil: "domcontentloaded" });
  await p.waitForSelector("[data-console-mode]", { timeout: 30000 });
  await p.evaluate(() => document.querySelector(".bastion-brief-btn.is-primary")?.click());
  await p.waitForTimeout(600);
  const box = await p.evaluate(() => {
    const nav = document.querySelector(".bastion-nav");
    const r = nav?.getBoundingClientRect();
    return r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom, vw: innerWidth, vh: innerHeight } : null;
  });
  phone.push({ w, box });
  await p.screenshot({ path: `/opt/cursor/artifacts/camera_phone_${w}.png` });
  if (!box || box.left < 0 || box.right > box.vw + 1 || box.top < 0 || box.bottom > box.vh + 1) {
    failures.push(`phone ${w} nav outside viewport ${JSON.stringify(box)}`);
  }
  await p.close();
}
notes.phone = phone;

writeFileSync("/tmp/pw/camera-phase-a-browser.json", JSON.stringify({ failures, notes }, null, 2));
console.log(JSON.stringify({ ok: failures.length === 0, failures, notes }, null, 2));
await browser.close();
if (failures.length) process.exit(1);
