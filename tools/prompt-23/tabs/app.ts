/**
 * Prompt 23, Phase 0, tabs audit: BASTION-specific helpers (sign-in, console start, reports).
 * Instrumentation only. Credentials are read from and written to /tmp and are never printed.
 */

import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { APP, sleep, type Browser, type Tab } from "./cdp";
import { PROBE_SOURCE, type ProbeReport } from "./probe";

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
export const DATA_DIR = path.join(ROOT, "docs/audit/prompt-23/data");
export const MEDIA_DIR = path.join(ROOT, "docs/audit/prompt-23/media");
export const SCENARIO = "munich-winter-surge-2027";
export const SEED = "527D-C525";
/** The exact address from the user's screenshot. */
export const USER_URL = `${APP}/console?s=${SCENARIO}&seed=${SEED}&day=0`;
/** Same page with the product's own profiling hook (window.__map, __cam, __holo). */
export const DEBUG_URL = `${USER_URL}&debug`;

const EMAIL_FILE = "/tmp/p23-tabs-email.txt";
const PASS_FILE = "/tmp/p23-tabs-pass.txt";

export function writeJson(name: string, body: unknown): string {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = path.join(DATA_DIR, name);
  fs.writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
  return path.relative(ROOT, file);
}

export function media(name: string): string {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  return path.join(MEDIA_DIR, name);
}

export function rel(file: string): string {
  return path.relative(ROOT, file);
}

export function envelope(script: string, extra: Record<string, unknown> = {}) {
  return {
    script: `tools/prompt-23/tabs/${script}`,
    generatedAt: new Date().toISOString(),
    build: "next dev (Turbopack) on http://localhost:3000, unmodified product code",
    browser: "headless Chrome (new headless), CDP port 9402, profile /tmp/p23-tabs-chrome",
    timingNote: "taken under load: two other audit agents were measuring on this machine at the same time",
    ...extra,
  };
}

function credentials(): { email: string; password: string; fresh: boolean } {
  if (fs.existsSync(EMAIL_FILE) && fs.existsSync(PASS_FILE)) {
    return { email: fs.readFileSync(EMAIL_FILE, "utf8").trim(), password: fs.readFileSync(PASS_FILE, "utf8").trim(), fresh: false };
  }
  const email = `p23-tabs-${randomBytes(4).toString("hex")}@example.test`;
  const password = randomBytes(18).toString("base64url");
  fs.writeFileSync(EMAIL_FILE, `${email}\n`, { mode: 0o600 });
  fs.writeFileSync(PASS_FILE, `${password}\n`, { mode: 0o600 });
  return { email, password, fresh: true };
}

/** Sets a React-controlled input through the native value setter plus an input event. */
function setInput(selector: string, value: string): boolean {
  const el = document.querySelector<HTMLInputElement>(selector);
  // Before hydration React has no value tracker; a value set then is never seen as a change.
  if (!el || !Object.keys(el).some((k) => k.startsWith("__reactProps"))) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (el.value === value) {
    setter?.call(el, "");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

function clickButtonByText(text: string, exact = false): boolean {
  const btn = [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => {
    const label = (b.textContent ?? "").trim();
    return (exact ? label === text : label.startsWith(text)) && !b.disabled;
  });
  if (!btn) return false;
  btn.click();
  return true;
}

export type SignInResult = { ok: boolean; how: "already" | "registered" | "signed-in" | "failed"; note: string };

/**
 * Signs the given tab's browser context in through the gate at "/". Uses the local test
 * account in /tmp (creating it on first use). Nothing secret is returned or logged.
 */
export async function ensureSignedIn(tab: Tab): Promise<SignInResult> {
  await tab.goto(`${APP}/`);
  await sleep(600);
  if (await tab.eval<boolean>("location.pathname.startsWith('/dashboard')")) return { ok: true, how: "already", note: "session cookie still valid" };
  const creds = credentials();

  const toPasswordStep = async (): Promise<boolean> => {
    if (!(await tab.waitFor("document.querySelector('input[name=username]')", 20_000))) return false;
    // The field is controlled by React: keep setting it until hydration has taken it (the submit enables).
    for (let i = 0; i < 60; i++) {
      if (await tab.call(setInput, "input[name=username]", creds.email)) break;
      await sleep(250);
    }
    await tab.waitFor("document.querySelector(\"button[type=submit]:not([disabled])\")", 5000);
    await tab.call(clickButtonByText, "Continue", true);
    return tab.waitFor("document.querySelector('input[name=password]')", 10_000);
  };

  const attempt = async (mode: "register" | "signin"): Promise<boolean> => {
    if (!(await toPasswordStep())) return false;
    if (mode === "signin") {
      const onRegister = await tab.eval<boolean>("Boolean(document.querySelector('input[name=name]'))");
      if (onRegister) {
        await tab.call(clickButtonByText, "Already have an account");
        await sleep(300);
      }
      await tab.call(setInput, "input[name=password]", creds.password);
      await sleep(100);
      await tab.call(clickButtonByText, "Sign in", true);
    } else {
      await tab.call(setInput, "input[name=name]", "Tabs Audit");
      await tab.call(setInput, "input[name=password]", creds.password);
      await sleep(100);
      await tab.call(clickButtonByText, "Create account");
    }
    return tab.waitFor("location.pathname.startsWith('/dashboard')", 25_000);
  };

  if (!creds.fresh) {
    if (await attempt("signin")) return { ok: true, how: "signed-in", note: "existing local test account" };
    // The dev database may have been replaced since the file was written: fall through and register.
    await tab.goto(`${APP}/`);
    await sleep(600);
  }
  // The gate registers and then signs in with the same password, so this also covers an existing account.
  if (await attempt("register")) return { ok: true, how: "registered", note: "new @example.test account created through the gate" };
  const shown = await tab.eval<string>("(document.querySelector('[class*=error]')?.textContent ?? '').slice(0, 160)");
  return { ok: false, how: "failed", note: `gate did not reach the dashboard: ${shown}` };
}

export type ConsoleTabOptions = {
  label: string;
  url?: string;
  newWindow?: boolean;
  background?: boolean;
  browserContextId?: string;
  width?: number;
  height?: number;
  dpr?: number;
  begin?: boolean;
};

/** Opens the console with the probe installed and waits for the map canvas. */
export async function openConsole(browser: Browser, opts: ConsoleTabOptions): Promise<Tab> {
  const tab = await browser.newTab({
    label: opts.label,
    newWindow: opts.newWindow,
    background: opts.background,
    browserContextId: opts.browserContextId,
    width: opts.width,
    height: opts.height,
    dpr: opts.dpr,
    initScripts: [PROBE_SOURCE],
  });
  await tab.goto(opts.url ?? USER_URL, 90_000);
  // The map chunk is compiled on demand by the dev server; under load the first open took over 2 minutes.
  if (!(await tab.waitFor("document.querySelector('.maplibregl-canvas')", 300_000, 250))) throw new Error(`${opts.label}: map canvas never appeared`);
  if ((opts.url ?? USER_URL).includes("debug")) await tab.waitFor("window.__map && window.__map.isStyleLoaded()", 120_000, 250);
  await tab.waitFor("document.body.dataset.modal === 'briefing'", 30_000);
  if (opts.begin ?? true) await beginScenario(tab);
  return tab;
}

/**
 * Finds a point of the "Begin scenario" button that the button itself owns (the NowBar clock
 * controls sit on top of part of it), then clicks it with a real mouse event.
 */
export async function beginScenario(tab: Tab): Promise<{ clicked: boolean; covered: number; samples: number; coveredBy: string[] }> {
  const probe = await tab.call(() => {
    const btn = [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => /^(Begin scenario|Continue)$/.test((b.textContent ?? "").trim()));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    let free: { x: number; y: number } | null = null;
    let covered = 0;
    let samples = 0;
    const coveredBy = new Set<string>();
    for (let iy = 1; iy <= 5; iy++) {
      for (let ix = 1; ix <= 9; ix++) {
        const x = r.left + (r.width * ix) / 10;
        const y = r.top + (r.height * iy) / 6;
        samples++;
        const el = document.elementFromPoint(x, y);
        if (el && (el === btn || btn.contains(el))) {
          if (!free) free = { x, y };
        } else {
          covered++;
          if (el) coveredBy.add(`${el.tagName.toLowerCase()}.${String((el as HTMLElement).className).split(" ")[0]}`);
        }
      }
    }
    return { free, covered, samples, coveredBy: [...coveredBy], rect: { x: r.left, y: r.top, w: r.width, h: r.height } };
  });
  if (!probe || !probe.free) return { clicked: false, covered: probe?.covered ?? 0, samples: probe?.samples ?? 0, coveredBy: probe?.coveredBy ?? [] };
  await tab.click(probe.free.x, probe.free.y);
  const gone = await tab.waitFor("!document.querySelector('[role=dialog][aria-modal=true]')", 8000);
  return { clicked: gone, covered: probe.covered, samples: probe.samples, coveredBy: probe.coveredBy };
}

/** Sim clock in seconds, parsed from the NowBar ("HH:MM:SS" or "D3 04:12"). */
export function readClock(tab: Tab): Promise<{ text: string; sec: number; playing: boolean } | null> {
  return tab.call(() => {
    const el = document.querySelector(".ix-clock");
    if (!el) return null;
    const text = (el.textContent ?? "").trim();
    let sec = Number.NaN;
    const d = /^D(\d+) (\d+):(\d+)$/.exec(text);
    const h = /^(\d+):(\d+):(\d+)$/.exec(text);
    if (d) sec = Number(d[1]) * 86400 + Number(d[2]) * 3600 + Number(d[3]) * 60;
    else if (h) sec = Number(h[1]) * 3600 + Number(h[2]) * 60 + Number(h[3]);
    const playing = document.querySelector(".ix-play")?.getAttribute("aria-pressed") === "true";
    return { text, sec, playing };
  });
}

export function report(tab: Tab, windowMs = 0): Promise<ProbeReport> {
  return tab.eval<ProbeReport>(`window.__p23.report(${windowMs})`, { timeoutMs: windowMs + 60_000 });
}

/** Groups the probe's raw loops into the names a reader cares about. */
export function classifyLoops(r: ProbeReport) {
  const live = r.raf.sources.filter((s) => s.perSec >= 5);
  const tag = (sample: string): string => {
    if (/advance\)?\(|pushSnapshot|lastHud/.test(sample)) return "sim clock (PreparednessShell)";
    if (/pendingZoom|zoomHeld|this\.rig|rig\.tick/.test(sample)) return "camera controller (MapCamera.tick)";
    if (/_render|frame\.|paintStartTimeStamp|this\.run\(|TaskQueue|_frameRequest/.test(sample)) return "MapLibre render frame";
    if (/fps|frames|RenderHud|hud/i.test(sample)) return "render HUD (RenderHud)";
    if (/runHover|hoverPoint/.test(sample)) return "hover";
    if (/enforceCoverage/.test(sample)) return "panel coverage check (HoloPanel)";
    if (/__systemsFrameMs|layoutNetwork/.test(sample)) return "Neural View canvas (SystemsBoard.draw)";
    if (/rotation|globe|orthographic|moving/i.test(sample)) return "preview globe";
    return "other";
  };
  const intervalTag = (sample: string, delay: number): string => {
    if (/pump\(\)/.test(sample)) return "population sim pump (400 ms)";
    if (/triggerRepaint/.test(sample) && delay >= 60_000) return "night layer repaint (60 s)";
    if (/tick/.test(sample) && delay === 1000) return "status bar wall clock (1 s)";
    if (delay === 250) return "systems sampler (250 ms)";
    return `interval ${delay} ms`;
  };
  return {
    rafLoops: live.map((s) => ({ what: tag(s.sample), perSec: s.perSec, name: s.name, sample: s.sample.slice(0, 120) })),
    intervals: r.intervals.map((i) => ({ what: intervalTag(i.sample, i.delay), delay: i.delay, fires: i.fires, sample: i.sample.slice(0, 120) })),
  };
}
