/**
 * Minimal Chrome DevTools Protocol client for Node 22 (global WebSocket and fetch).
 * Talks only to this tool's own Chrome on port 9403. No dependencies.
 */

import { writeFileSync } from "node:fs";

export const CDP_PORT = 9403;
const HOST = `http://localhost:${CDP_PORT}`;

type Pending = { resolve: (value: unknown) => void; reject: (err: Error) => void };
type Listener = (params: Record<string, unknown>) => void;

export type Target = { id: string; type: string; url: string; webSocketDebuggerUrl: string };

export async function chromeUp(): Promise<boolean> {
  try {
    const res = await fetch(`${HOST}/json/version`, { signal: AbortSignal.timeout(2500) });
    return res.ok;
  } catch {
    return false;
  }
}

export async function listTargets(): Promise<Target[]> {
  const res = await fetch(`${HOST}/json/list`);
  return (await res.json()) as Target[];
}

export async function newTarget(url: string): Promise<Target> {
  const res = await fetch(`${HOST}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
  return (await res.json()) as Target;
}

export async function closeTarget(id: string): Promise<void> {
  await fetch(`${HOST}/json/close/${id}`).catch(() => undefined);
}

export class Page {
  private ws: WebSocket;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private listeners = new Map<string, Listener[]>();
  readonly target: Target;

  private constructor(target: Target, ws: WebSocket) {
    this.target = target;
    this.ws = ws;
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data)) as {
        id?: number;
        method?: string;
        params?: Record<string, unknown>;
        result?: unknown;
        error?: { message: string };
      };
      if (typeof msg.id === "number") {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result);
        return;
      }
      if (msg.method) for (const fn of this.listeners.get(msg.method) ?? []) fn(msg.params ?? {});
    });
  }

  static async open(url: string): Promise<Page> {
    const target = await newTarget("about:blank");
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise<void>((resolve, reject) => {
      ws.addEventListener("open", () => resolve());
      ws.addEventListener("error", () => reject(new Error("cdp socket failed")));
    });
    const page = new Page(target, ws);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    if (url !== "about:blank") await page.goto(url);
    return page;
  }

  send<T = unknown>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method: string, fn: Listener): void {
    const list = this.listeners.get(method) ?? [];
    list.push(fn);
    this.listeners.set(method, list);
  }

  async goto(url: string, settleMs = 1500): Promise<void> {
    const loaded = new Promise<void>((resolve) => {
      const done = () => resolve();
      this.on("Page.loadEventFired", done);
      setTimeout(done, 45000);
    });
    await this.send("Page.navigate", { url });
    await loaded;
    await sleep(settleMs);
  }

  /** Runs an expression in the page and returns its JSON value. Promises are awaited. */
  async eval<T = unknown>(expression: string): Promise<T> {
    const res = await this.send<{
      result: { value?: T; description?: string };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    }>("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text);
    }
    return res.result.value as T;
  }

  async click(x: number, y: number): Promise<void> {
    const base = { x, y, button: "left", clickCount: 1 };
    await this.send("Input.dispatchMouseEvent", { ...base, type: "mouseMoved", button: "none" });
    await this.send("Input.dispatchMouseEvent", { ...base, type: "mousePressed" });
    await this.send("Input.dispatchMouseEvent", { ...base, type: "mouseReleased" });
  }

  async screenshot(file: string): Promise<void> {
    const shot = await this.send<{ data: string }>("Page.captureScreenshot", { format: "png" });
    writeFileSync(file, Buffer.from(shot.data, "base64"));
  }

  async close(): Promise<void> {
    this.ws.close();
    await closeTarget(this.target.id);
  }
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
