/**
 * Signed-in console session for the camera audit.
 * Credentials for the local test account live in /tmp and are never printed.
 */

import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";

import { APP_ORIGIN, Browser, Page, closeStrayPages, ensureChrome, sleep } from "./cdp";

const EMAIL_FILE = "/tmp/p23-camera-email.txt";
const PASS_FILE = "/tmp/p23-camera-pass.txt";

export const CONSOLE_URL = `${APP_ORIGIN}/console?s=munich-winter-surge-2027&seed=527D-C525&day=0&debug`;
export const VIEWPORT = { width: 1280, height: 720, dpr: 1 };

function credentials(): { email: string; secret: string } {
  if (existsSync(EMAIL_FILE) && existsSync(PASS_FILE)) {
    return {
      email: readFileSync(EMAIL_FILE, "utf8").trim(),
      secret: readFileSync(PASS_FILE, "utf8").trim(),
    };
  }
  const tag = randomBytes(4).toString("hex");
  const email = `p23-camera-${tag}@example.test`;
  const secret = `${randomBytes(18).toString("base64url")}-Kq7`;
  writeFileSync(EMAIL_FILE, `${email}\n`, { mode: 0o600 });
  writeFileSync(PASS_FILE, `${secret}\n`, { mode: 0o600 });
  chmodSync(EMAIL_FILE, 0o600);
  chmodSync(PASS_FILE, 0o600);
  return { email, secret };
}

/** Types into a React-controlled input: native value setter, then an input event. */
function fillInput(selector: string, value: string): boolean {
  const el = document.querySelector<HTMLInputElement>(selector);
  if (!el) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  return true;
}

function clickButtonByText(text: string): boolean {
  const all = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
  // Exact match first: "Continue" must not hit "Continue with passkey".
  const label = (b: HTMLButtonElement) => (b.textContent ?? "").trim().toLowerCase();
  const want = text.toLowerCase();
  const hit = all.find((b) => label(b) === want) ?? all.find((b) => label(b).startsWith(want));
  if (!hit) return false;
  hit.click();
  return true;
}

function gateErrorText(): string {
  const el = document.querySelector<HTMLElement>('p[class*="error"]');
  return el?.textContent?.trim() ?? "";
}

async function signedIn(page: Page): Promise<boolean> {
  return page.run(async () => {
    const res = await fetch("/api/account/me", { credentials: "same-origin" });
    return res.ok;
  });
}

/** Registers the test account through the gate at "/", or signs in if it exists. */
async function signInThroughGate(page: Page): Promise<string> {
  const creds = credentials();
  await page.navigate(`${APP_ORIGIN}/`, 1200);
  if (await signedIn(page)) return "already signed in";
  // The server-rendered input exists before React hydrates it. Filling it early is lost.
  const hydrated = await page.waitFor(
    `(() => { const el = document.querySelector('input[name="username"]'); return el && Object.keys(el).some((k) => k.startsWith("__reactProps")); })()`,
    60_000,
  );
  if (!hydrated) throw new Error("the gate form did not hydrate within 60 s");
  await page.run(fillInput, 'input[name="username"]', creds.email);
  await sleep(200);
  await page.run(clickButtonByText, "Continue");
  const stepped = await page.waitFor(`document.querySelector('input[name="password"]')`, 10_000);
  if (!stepped) throw new Error("the gate did not advance past the email step");

  const attempt = async (mode: "register" | "signin"): Promise<boolean> => {
    switch (mode) {
      case "register":
        await page.run(fillInput, 'input[name="name"]', "Camera Audit");
        await page.run(fillInput, 'input[name="password"]', creds.secret);
        await sleep(150);
        await page.run(clickButtonByText, "Create account");
        break;
      case "signin":
        await page.run(clickButtonByText, "Already have an account");
        await sleep(300);
        await page.run(fillInput, 'input[name="password"]', creds.secret);
        await sleep(150);
        await page.run(clickButtonByText, "Sign in");
        break;
      default: {
        const never: never = mode;
        throw new Error(`unknown mode ${String(never)}`);
      }
    }
    const t0 = Date.now();
    while (Date.now() - t0 < 25_000) {
      await sleep(500);
      const url = await page.evalRaw<string>("location.pathname");
      if (url.startsWith("/dashboard")) return true;
      if (await signedIn(page).catch(() => false)) return true;
      if (Date.now() - t0 > 2_500 && (await page.run(gateErrorText).catch(() => ""))) return false;
    }
    return false;
  };

  // Register first. If the address already has an account the gate says so, and the
  // same form then signs in with the saved secret.
  if (await attempt("register")) return "registered a new local test account";
  const whyRegister = await page.run(gateErrorText);
  if (await attempt("signin")) return "signed in with the saved local test account";
  const whySignIn = await page.run(gateErrorText);
  throw new Error(
    `gate did not let the test account in. register: ${whyRegister || "no message"}. sign-in: ${whySignIn || "no message"}`,
  );
}

/** Make sure this Chrome profile holds a signed-in session. Safe to call on any page. */
export async function ensureSignedIn(page: Page): Promise<string> {
  await page.navigate(`${APP_ORIGIN}/dashboard`, 600);
  const pathname = await page.evalRaw<string>("location.pathname");
  if (pathname.startsWith("/dashboard")) return "session cookie reused";
  return signInThroughGate(page);
}

export async function openBrowser(): Promise<{ browser: Browser; chromeStarted: boolean }> {
  const { started } = await ensureChrome();
  const browser = await Browser.connect();
  await closeStrayPages(browser);
  return { browser, chromeStarted: started };
}

/** Dismiss the scenario briefing by activating the real button, then confirm it closed. */
export async function dismissBriefing(page: Page): Promise<string> {
  const has = await page.waitFor(`document.body.dataset.modal === "briefing"`, 8_000);
  if (!has) return "no briefing shown";
  // The NowBar clock bar overlaps the button at z-index 520, so a pointer click at the
  // button centre hits the clock instead (Prompt 21 baseline). Activate the element itself.
  const clicked = await page.run(() => {
    const all = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
    const hit = all.find((b) => (b.textContent ?? "").trim() === "Begin scenario");
    if (!hit) return false;
    hit.click();
    return true;
  });
  if (!clicked) return "Begin scenario button not found";
  const closed = await page.waitFor(`!document.body.dataset.modal`, 8_000);
  return closed ? "briefing dismissed with element.click()" : "briefing did not close";
}

/** Pause the scenario clock so layers do not animate under the measurements. */
export async function pauseClock(page: Page): Promise<string> {
  return page.run(() => {
    const all = Array.from(document.querySelectorAll<HTMLButtonElement>("button"));
    const pause = all.find((b) => /^pause/i.test(b.getAttribute("aria-label") ?? "") || /^pause$/i.test((b.textContent ?? "").trim()));
    if (pause) {
      pause.click();
      return "paused via button";
    }
    const play = all.find((b) => /^(play|resume)/i.test(b.getAttribute("aria-label") ?? ""));
    return play ? "already paused" : "no pause control found";
  });
}

export async function openConsole(
  browser: Browser,
  opts: { width?: number; height?: number; dpr?: number; url?: string } = {},
): Promise<{ page: Page; auth: string; briefing: string }> {
  const page = await browser.newPage();
  await page.setViewport(opts.width ?? VIEWPORT.width, opts.height ?? VIEWPORT.height, opts.dpr ?? VIEWPORT.dpr);
  let auth = "session cookie reused";
  await page.navigate(opts.url ?? CONSOLE_URL, 800);
  const pathname = await page.evalRaw<string>("location.pathname");
  if (pathname !== "/console") {
    auth = await signInThroughGate(page);
    await page.navigate(opts.url ?? CONSOLE_URL, 800);
  }
  const ready = await page.waitFor(`window.__cam && window.__map && window.__map.isStyleLoaded()`, 240_000, 250);
  if (!ready) {
    const canvases = await page.evalRaw<number>(`document.querySelectorAll("canvas").length`);
    throw new Error(`console did not expose __cam and __map (the ?debug hook) within 240 s. canvases on page: ${canvases}`);
  }
  const briefing = await dismissBriefing(page);
  await sleep(600);
  return { page, auth, briefing };
}
