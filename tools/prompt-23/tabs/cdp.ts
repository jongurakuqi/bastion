/**
 * Prompt 23, Phase 0, tabs audit: a small Chrome DevTools Protocol driver.
 * Node 22 only (global fetch and WebSocket). No dependencies. Instrumentation only:
 * nothing in src/ imports this file.
 *
 * One headless Chrome on port 9402 with the profile /tmp/p23-tabs-chrome. Every page is a
 * flattened CDP session on the single browser socket, so tabs, windows and isolated browser
 * contexts can be driven side by side.
 */

import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

export const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const CDP_PORT = 9402;
export const PROFILE_DIR = "/tmp/p23-tabs-chrome";
export const APP = "http://localhost:3000";

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type Json = Record<string, unknown>;
type Pending = { resolve: (value: Json) => void; reject: (err: Error) => void; method: string };
type Listener = (params: Json, sessionId: string | undefined) => void;

export class Cdp {
  private ws: WebSocket;
  private nextId = 0;
  private pending = new Map<number, Pending>();
  private listeners = new Map<string, Set<Listener>>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data)) as { id?: number; method?: string; params?: Json; result?: Json; error?: { message: string }; sessionId?: string };
      if (typeof msg.id === "number") {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`));
        else p.resolve(msg.result ?? {});
        return;
      }
      if (msg.method) {
        const set = this.listeners.get(msg.method);
        if (set) for (const fn of set) fn(msg.params ?? {}, msg.sessionId);
      }
    });
    ws.addEventListener("close", () => {
      for (const p of this.pending.values()) p.reject(new Error(`${p.method}: socket closed`));
      this.pending.clear();
    });
  }

  static async connect(url: string): Promise<Cdp> {
    const ws = new WebSocket(url);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve(), { once: true });
      ws.addEventListener("error", () => reject(new Error("CDP socket failed to open")), { once: true });
    });
    return new Cdp(ws);
  }

  send(method: string, params: Json = {}, sessionId?: string, timeoutMs = 60_000): Promise<Json> {
    return new Promise<Json>((resolve, reject) => {
      const id = ++this.nextId;
      const timer = setTimeout(() => {
        if (this.pending.delete(id)) reject(new Error(`${method}: timed out after ${timeoutMs} ms`));
      }, timeoutMs);
      this.pending.set(id, {
        method,
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }

  on(event: string, fn: Listener): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(fn);
    return () => {
      set.delete(fn);
    };
  }

  close() {
    this.ws.close();
  }
}

export type ShotOptions = { fullPage?: boolean; clip?: { x: number; y: number; width: number; height: number } };

export class Tab {
  readonly cdp: Cdp;
  readonly targetId: string;
  readonly sessionId: string;
  readonly label: string;
  /** Live dedicated workers seen through Target auto-attach (type "worker"). */
  readonly workers = new Map<string, string>();
  readonly consoleErrors: string[] = [];
  readonly exceptions: string[] = [];
  private off: (() => void)[] = [];

  constructor(cdp: Cdp, targetId: string, sessionId: string, label: string) {
    this.cdp = cdp;
    this.targetId = targetId;
    this.sessionId = sessionId;
    this.label = label;
    this.off.push(
      cdp.on("Target.attachedToTarget", (p, sid) => {
        if (sid !== this.sessionId) return;
        const info = p.targetInfo as { type: string; url: string; targetId: string };
        const child = p.sessionId as string;
        if (info.type === "worker") this.workers.set(child, info.url);
        // Workers are attached paused-free; let them run.
        void cdp.send("Runtime.runIfWaitingForDebugger", {}, child).catch(() => {});
      }),
      cdp.on("Target.detachedFromTarget", (p, sid) => {
        if (sid !== this.sessionId) return;
        this.workers.delete(p.sessionId as string);
      }),
      cdp.on("Runtime.exceptionThrown", (p, sid) => {
        if (sid !== this.sessionId) return;
        const d = p.exceptionDetails as { text?: string; exception?: { description?: string } };
        this.exceptions.push((d.exception?.description ?? d.text ?? "exception").slice(0, 400));
      }),
      cdp.on("Runtime.consoleAPICalled", (p, sid) => {
        if (sid !== this.sessionId || p.type !== "error") return;
        const args = (p.args as { value?: unknown; description?: string }[]).map((a) => String(a.value ?? a.description ?? "")).join(" ");
        this.consoleErrors.push(args.slice(0, 400));
      }),
    );
  }

  send(method: string, params: Json = {}, timeoutMs?: number): Promise<Json> {
    return this.cdp.send(method, params, this.sessionId, timeoutMs);
  }

  /** Evaluates an expression in the page and returns its JSON value. */
  async eval<T = unknown>(expression: string, opts: { userGesture?: boolean; timeoutMs?: number } = {}): Promise<T> {
    const r = (await this.send(
      "Runtime.evaluate",
      { expression, returnByValue: true, awaitPromise: true, userGesture: opts.userGesture ?? false },
      opts.timeoutMs,
    )) as { result?: { value?: T }; exceptionDetails?: { text?: string; exception?: { description?: string } } };
    if (r.exceptionDetails) {
      throw new Error(`eval failed: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text ?? "unknown"}`);
    }
    return r.result?.value as T;
  }

  /** Runs a self-contained function in the page. Arguments are passed as JSON. */
  call<T, A extends unknown[]>(fn: (...args: A) => T | Promise<T>, ...args: A): Promise<T> {
    return this.eval<T>(`(${fn.toString()})(...${JSON.stringify(args)})`);
  }

  async goto(url: string, waitMs = 30_000): Promise<void> {
    await this.send("Page.navigate", { url });
    await this.waitFor("document.readyState === 'complete'", waitMs);
  }

  async waitFor(expression: string, timeoutMs = 30_000, stepMs = 150): Promise<boolean> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      try {
        if (await this.eval<boolean>(`Boolean(${expression})`)) return true;
      } catch {
        /* navigation in flight: the context was replaced */
      }
      await sleep(stepMs);
    }
    return false;
  }

  async shot(file: string, opts: ShotOptions = {}): Promise<string> {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const r = (await this.send("Page.captureScreenshot", {
      format: "png",
      captureBeyondViewport: Boolean(opts.fullPage),
      ...(opts.clip ? { clip: { ...opts.clip, scale: 1 } } : {}),
    })) as { data: string };
    fs.writeFileSync(file, Buffer.from(r.data, "base64"));
    return file;
  }

  async shotBuffer(clip?: { x: number; y: number; width: number; height: number }): Promise<Buffer> {
    const r = (await this.send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })) as { data: string };
    return Buffer.from(r.data, "base64");
  }

  async click(x: number, y: number, opts: { button?: "left" | "right"; clickCount?: number } = {}): Promise<void> {
    const base = { x, y, button: opts.button ?? "left", clickCount: opts.clickCount ?? 1 };
    await this.send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", ...base });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...base });
  }

  async key(key: string, opts: { code?: string; keyCode?: number; text?: string; modifiers?: number } = {}): Promise<void> {
    const base = { key, code: opts.code ?? "", windowsVirtualKeyCode: opts.keyCode ?? 0, modifiers: opts.modifiers ?? 0 };
    await this.send("Input.dispatchKeyEvent", { type: opts.text ? "keyDown" : "rawKeyDown", ...base, ...(opts.text ? { text: opts.text } : {}) });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
  }

  async setViewport(width: number, height: number, dpr: number, mobile = false): Promise<void> {
    await this.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile });
  }

  async metrics(): Promise<Record<string, number>> {
    const r = (await this.send("Performance.getMetrics")) as { metrics: { name: string; value: number }[] };
    const out: Record<string, number> = {};
    for (const m of r.metrics) out[m.name] = m.value;
    return out;
  }

  async close(): Promise<void> {
    for (const off of this.off) off();
    this.off = [];
    await this.cdp.send("Target.closeTarget", { targetId: this.targetId }).catch(() => {});
  }
}

export type NewTabOptions = {
  label: string;
  url?: string;
  /** True opens a separate browser window. False adds a tab to the existing window. */
  newWindow?: boolean;
  /** Open without activating (a background tab). */
  background?: boolean;
  browserContextId?: string;
  width?: number;
  height?: number;
  dpr?: number;
  /** Scripts to run before any page script on every navigation. */
  initScripts?: string[];
};

export class Browser {
  readonly cdp: Cdp;
  private proc: ChildProcess | null;
  readonly tabs: Tab[] = [];

  constructor(cdp: Cdp, proc: ChildProcess | null) {
    this.cdp = cdp;
    this.proc = proc;
  }

  async newTab(opts: NewTabOptions): Promise<Tab> {
    const created = (await this.cdp.send("Target.createTarget", {
      url: "about:blank",
      newWindow: opts.newWindow ?? false,
      background: opts.background ?? false,
      ...(opts.browserContextId ? { browserContextId: opts.browserContextId } : {}),
    })) as { targetId: string };
    const attached = (await this.cdp.send("Target.attachToTarget", { targetId: created.targetId, flatten: true })) as { sessionId: string };
    const tab = new Tab(this.cdp, created.targetId, attached.sessionId, opts.label);
    this.tabs.push(tab);
    await tab.send("Page.enable");
    await tab.send("Runtime.enable");
    await tab.send("Performance.enable");
    await tab.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true });
    if (opts.width && opts.height) await tab.setViewport(opts.width, opts.height, opts.dpr ?? 1);
    for (const source of opts.initScripts ?? []) await tab.send("Page.addScriptToEvaluateOnNewDocument", { source });
    if (opts.url) await tab.goto(opts.url);
    return tab;
  }

  async newContext(): Promise<string> {
    const r = (await this.cdp.send("Target.createBrowserContext", { disposeOnDetach: false })) as { browserContextId: string };
    return r.browserContextId;
  }

  async disposeContext(id: string): Promise<void> {
    await this.cdp.send("Target.disposeBrowserContext", { browserContextId: id }).catch(() => {});
  }

  /** Chrome processes (browser, gpu, renderer) with resident memory from ps. */
  async processes(): Promise<{ id: number; type: string; rssMB: number | null }[]> {
    const r = (await this.cdp.send("SystemInfo.getProcessInfo")) as { processInfo: { id: number; type: string }[] };
    const out: { id: number; type: string; rssMB: number | null }[] = [];
    for (const p of r.processInfo) out.push({ id: p.id, type: p.type, rssMB: await rssMB(p.id) });
    return out;
  }

  async close(): Promise<void> {
    for (const tab of [...this.tabs]) await tab.close();
    await this.cdp.send("Browser.close").catch(() => {});
    this.cdp.close();
    const proc = this.proc;
    this.proc = null;
    if (proc && proc.exitCode === null) {
      await Promise.race([new Promise<void>((resolve) => proc.once("exit", () => resolve())), sleep(4000)]);
      if (proc.exitCode === null) proc.kill("SIGKILL");
    }
  }
}

function rssMB(pid: number): Promise<number | null> {
  return new Promise((resolve) => {
    const ps = spawn("/bin/ps", ["-o", "rss=", "-p", String(pid)]);
    let out = "";
    ps.stdout.on("data", (d: Buffer) => (out += d.toString()));
    ps.on("close", () => {
      const kb = Number.parseInt(out.trim(), 10);
      resolve(Number.isFinite(kb) ? Math.round((kb / 1024) * 10) / 10 : null);
    });
    ps.on("error", () => resolve(null));
  });
}

async function browserSocket(): Promise<string | null> {
  try {
    const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
    const body = (await res.json()) as { webSocketDebuggerUrl?: string };
    return body.webSocketDebuggerUrl ?? null;
  } catch {
    return null;
  }
}

/**
 * Starts (or attaches to) the audit's own Chrome. Only port 9402 is ever touched.
 * `fresh` wipes the profile first so storage and cookies start empty.
 */
export async function launchChrome(opts: { fresh?: boolean; width?: number; height?: number } = {}): Promise<Browser> {
  let url = await browserSocket();
  let proc: ChildProcess | null = null;
  if (!url) {
    if (opts.fresh) fs.rmSync(PROFILE_DIR, { recursive: true, force: true });
    fs.mkdirSync(PROFILE_DIR, { recursive: true });
    proc = spawn(
      CHROME_BIN,
      [
        "--headless=new",
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${PROFILE_DIR}`,
        `--window-size=${opts.width ?? 1440},${opts.height ?? 900}`,
        "--no-first-run",
        "--no-default-browser-check",
        "--hide-scrollbars",
        "--mute-audio",
        "--enable-precise-memory-info",
        "about:blank",
      ],
      { stdio: "ignore", detached: false },
    );
    // Let the script exit while Chrome is still up; close() shuts it down explicitly.
    proc.unref();
    for (let i = 0; i < 100 && !url; i++) {
      await sleep(150);
      url = await browserSocket();
    }
  }
  if (!url) throw new Error(`Chrome did not open port ${CDP_PORT}`);
  const cdp = await Cdp.connect(url);
  return new Browser(cdp, proc);
}
