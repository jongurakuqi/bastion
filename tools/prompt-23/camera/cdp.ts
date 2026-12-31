/**
 * Minimal Chrome DevTools Protocol driver for the Prompt 23 camera audit.
 * Node 22 only: global fetch and WebSocket, no dependencies.
 * Instrumentation only. Nothing here is imported by product code.
 */

import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";

export const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const CDP_PORT = 9401;
export const CHROME_PROFILE = "/tmp/p23-camera-chrome";
export const APP_ORIGIN = "http://localhost:3000";
const SEND_TIMEOUT_MS = 120_000;

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Pending = { resolve: (value: unknown) => void; reject: (err: Error) => void };
type CdpMessage = {
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: { message: string };
  sessionId?: string;
};

export type PageFn<A extends unknown[], R> = (...args: A) => R;

/** One flat CDP connection to the browser. Page sessions are multiplexed by sessionId. */
export class Browser {
  private ws: WebSocket;
  private nextId = 0;
  private pending = new Map<number, Pending>();
  private listeners = new Map<string, Set<(params: Record<string, unknown>, sessionId?: string) => void>>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data)) as CdpMessage;
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
        return;
      }
      if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) for (const fn of set) fn(msg.params ?? {}, msg.sessionId);
      }
    });
  }

  static async connect(port = CDP_PORT): Promise<Browser> {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`);
    const info = (await res.json()) as { webSocketDebuggerUrl: string };
    const ws = new WebSocket(info.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP socket failed to open")), { once: true });
    });
    return new Browser(ws);
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<T> {
    const id = ++this.nextId;
    return new Promise<T>((resolve, reject) => {
      // A hung page must never hang the whole audit.
      const timer = setTimeout(() => {
        if (!this.pending.delete(id)) return;
        reject(new Error(`CDP ${method} timed out after ${SEND_TIMEOUT_MS} ms`));
      }, SEND_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          (resolve as (value: unknown) => void)(value);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify(sessionId ? { id, method, params, sessionId } : { id, method, params }));
    });
  }

  on(method: string, fn: (params: Record<string, unknown>, sessionId?: string) => void): () => void {
    let set = this.listeners.get(method);
    if (!set) {
      set = new Set();
      this.listeners.set(method, set);
    }
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  async newPage(url = "about:blank"): Promise<Page> {
    const { targetId } = await this.send<{ targetId: string }>("Target.createTarget", { url });
    const { sessionId } = await this.send<{ sessionId: string }>("Target.attachToTarget", { targetId, flatten: true });
    const page = new Page(this, targetId, sessionId);
    await page.init();
    return page;
  }

  close() {
    this.ws.close();
  }
}

export type PageError = { at: number; kind: "exception" | "console.error"; text: string };

export class Page {
  readonly browser: Browser;
  readonly targetId: string;
  readonly sessionId: string;
  /** Uncaught exceptions and console.error calls seen since the page was attached. */
  readonly errors: PageError[] = [];

  constructor(browser: Browser, targetId: string, sessionId: string) {
    this.browser = browser;
    this.targetId = targetId;
    this.sessionId = sessionId;
  }

  async init() {
    await this.send("Page.enable");
    await this.send("Runtime.enable");
    this.browser.on("Runtime.exceptionThrown", (params, sessionId) => {
      if (sessionId !== this.sessionId) return;
      const details = params.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
      this.errors.push({
        at: Date.now(),
        kind: "exception",
        text: (details?.exception?.description ?? details?.text ?? "unknown").slice(0, 400),
      });
    });
    this.browser.on("Runtime.consoleAPICalled", (params, sessionId) => {
      if (sessionId !== this.sessionId) return;
      if (params.type !== "error") return;
      const args = (params.args as { value?: unknown; description?: string }[] | undefined) ?? [];
      this.errors.push({
        at: Date.now(),
        kind: "console.error",
        text: args.map((a) => String(a.value ?? a.description ?? "")).join(" ").slice(0, 400),
      });
    });
  }

  send<T = Record<string, unknown>>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    return this.browser.send<T>(method, params, this.sessionId);
  }

  /** Evaluate an expression string in the page and return its JSON value. */
  async evalRaw<T>(expression: string): Promise<T> {
    const res = await this.send<{
      result: { value?: T };
      exceptionDetails?: { text?: string; exception?: { description?: string } };
    }>("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (res.exceptionDetails) {
      throw new Error(
        `page eval failed: ${res.exceptionDetails.exception?.description ?? res.exceptionDetails.text ?? "unknown"}`,
      );
    }
    return res.result.value as T;
  }

  /**
   * Run a self-contained function in the page. The function is serialised with
   * toString, so it must not close over anything in this Node process.
   */
  run<A extends unknown[], R>(fn: PageFn<A, R>, ...args: A): Promise<Awaited<R>> {
    const call = `(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(",")})`;
    return this.evalRaw<Awaited<R>>(call);
  }

  async navigate(url: string, settleMs = 400) {
    const loaded = new Promise<void>((resolve) => {
      const off = this.browser.on("Page.loadEventFired", (_params, sessionId) => {
        if (sessionId !== this.sessionId) return;
        off();
        resolve();
      });
    });
    await this.send("Page.navigate", { url });
    await Promise.race([loaded, sleep(30_000)]);
    await sleep(settleMs);
  }

  async waitFor(expression: string, timeoutMs = 30_000, stepMs = 100): Promise<boolean> {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      try {
        if (await this.evalRaw<boolean>(`Boolean(${expression})`)) return true;
      } catch {
        /* the page may be mid-navigation */
      }
      await sleep(stepMs);
    }
    return false;
  }

  async screenshot(): Promise<Buffer> {
    const { data } = await this.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    return Buffer.from(data, "base64");
  }

  async setViewport(width: number, height: number, deviceScaleFactor: number) {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor, mobile: false });
  }

  async close() {
    await this.browser.send("Target.closeTarget", { targetId: this.targetId });
  }
}

async function portOpen(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`);
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Start the audit's own headless Chrome on port 9401 with its own profile,
 * or reuse it if it is already up. Never touches another agent's Chrome.
 */
export async function ensureChrome(): Promise<{ started: boolean }> {
  if (await portOpen(CDP_PORT)) return { started: false };
  if (!existsSync(CHROME_BIN)) throw new Error(`Chrome not found at ${CHROME_BIN}`);
  mkdirSync(CHROME_PROFILE, { recursive: true });
  const child = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${CHROME_PROFILE}`,
      "--window-size=1280,720",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "--mute-audio",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--password-store=basic",
      "--use-mock-keychain",
      "about:blank",
    ],
    { stdio: "ignore", detached: true },
  );
  child.unref();
  for (let i = 0; i < 100; i++) {
    if (await portOpen(CDP_PORT)) return { started: true };
    await sleep(200);
  }
  throw new Error("Chrome did not open the debugging port");
}

/** Close every page target this audit left open, keeping the browser itself. */
export async function closeStrayPages(browser: Browser) {
  const { targetInfos } = await browser.send<{ targetInfos: { targetId: string; type: string; url: string }[] }>(
    "Target.getTargets",
  );
  const pages = targetInfos.filter((t) => t.type === "page");
  for (const t of pages.slice(1)) {
    try {
      await browser.send("Target.closeTarget", { targetId: t.targetId });
    } catch {
      /* already gone */
    }
  }
}
