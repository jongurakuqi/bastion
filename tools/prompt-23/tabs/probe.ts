/**
 * Prompt 23, Phase 0, tabs audit: the in-page probe.
 *
 * `installProbe` is serialised with Function.prototype.toString and injected through
 * Page.addScriptToEvaluateOnNewDocument, so it runs before any page script and must be
 * fully self-contained (no imports, no outer variables). It only wraps browser APIs to
 * count what the page does. It never changes what the page does, and it is never bundled
 * into the product.
 */

export type RafSource = { key: string; name: string; calls: number; perSec: number; sample: string };
export type IntervalInfo = { id: number; delay: number; fires: number; sample: string };
export type StorageWrite = { t: number; area: "local" | "session"; op: "set" | "remove" | "clear"; key: string; bytes: number };
export type ProbeReport = {
  url: string;
  visibility: string;
  hasFocus: boolean;
  wallMs: number;
  perfNowMs: number;
  raf: { windowMs: number; callbacks: number; perSec: number; sources: RafSource[]; maxGapMs: number; gapsOver50: number; gapsOver250: number };
  intervals: IntervalInfo[];
  timeoutsPerSec: number;
  workers: { created: number; terminated: number; urls: string[] };
  audio: { contexts: { state: string; sampleRate: number; currentTime: number }[]; elements: { src: string; paused: boolean; currentTime: number; volume: number; muted: boolean }[] };
  net: { fetches: number; xhr: number; byUrl: Record<string, number>; sockets: string[]; eventSources: string[]; beacons: number };
  coordination: { broadcastChannels: string[]; lockRequests: string[]; sharedWorkers: string[]; serviceWorkerRegs: string[]; storageListeners: number };
  storage: { writes: StorageWrite[]; storageEventsSeen: { t: number; key: string | null }[]; idbOpens: string[]; localKeys: Record<string, number>; sessionKeys: Record<string, number> };
  listeners: Record<string, number>;
  lifecycleEvents: { t: number; type: string; detail: string }[];
  webgl: { canvases: { w: number; h: number; cssW: number; cssH: number; lost: boolean; connected: boolean; kind: string }[]; lostEvents: number; restoredEvents: number };
  errors: string[];
};

export function installProbe(): void {
  type Host = Window & { __p23?: { report: (windowMs?: number) => Promise<unknown>; reset: () => void; loseContext: (index: number) => string; restoreContext: (index: number) => string; mark: (type: string, detail: string) => void } };
  const host = window as Host;
  if (host.__p23 || window.top !== window) return;

  const t0 = performance.now();
  const errors: string[] = [];
  const lifecycleEvents: { t: number; type: string; detail: string }[] = [];
  const mark = (type: string, detail: string) => {
    if (lifecycleEvents.length < 400) lifecycleEvents.push({ t: Math.round(performance.now() - t0), type, detail });
  };

  const hash = (s: string) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };
  const describe = (fn: unknown) => {
    let src = "";
    try {
      src = typeof fn === "function" ? Function.prototype.toString.call(fn) : String(fn);
    } catch {
      src = "[unprintable]";
    }
    const name = typeof fn === "function" ? (fn as { name?: string }).name || "" : "";
    return { key: hash(src), name, sample: src.replace(/\s+/g, " ").slice(0, 260) };
  };

  // ---- requestAnimationFrame: callbacks, distinct loop sources, gaps between frames ----
  const rafSources = new Map<string, { name: string; calls: number; sample: string }>();
  const rafKeys = new WeakMap<FrameRequestCallback, string>();
  let rafCalls = 0;
  let lastFrameAt = 0;
  let maxGap = 0;
  let gaps50 = 0;
  let gaps250 = 0;
  let frameStamp = -1;
  const nativeRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb: FrameRequestCallback) =>
    nativeRaf((ts) => {
      rafCalls++;
      if (ts !== frameStamp) {
        frameStamp = ts;
        if (lastFrameAt) {
          const gap = ts - lastFrameAt;
          if (gap > maxGap) maxGap = gap;
          if (gap > 50) gaps50++;
          if (gap > 250) gaps250++;
        }
        lastFrameAt = ts;
      }
      // Hash each callback once: a fresh toString per frame would tax the page being measured.
      let key = rafKeys.get(cb);
      if (!key) {
        const d = describe(cb);
        key = d.key;
        rafKeys.set(cb, key);
        if (!rafSources.has(key)) rafSources.set(key, { name: d.name, calls: 0, sample: d.sample });
      }
      const s = rafSources.get(key);
      if (s) s.calls++;
      cb(ts);
    });

  // ---- timers ----
  const intervals = new Map<number, { delay: number; fires: number; sample: string }>();
  let timeouts = 0;
  const nativeSetInterval = window.setInterval.bind(window);
  const nativeClearInterval = window.clearInterval.bind(window);
  const nativeSetTimeout = window.setTimeout.bind(window);
  const patchedSetInterval = (handler: TimerHandler, delay?: number, ...args: unknown[]) => {
    const d = describe(handler);
    const entry = { delay: delay ?? 0, fires: 0, sample: d.sample };
    const id = nativeSetInterval(
      (...a: unknown[]) => {
        entry.fires++;
        if (typeof handler === "function") (handler as (...x: unknown[]) => void)(...a);
      },
      delay,
      ...args,
    );
    intervals.set(id, entry);
    return id;
  };
  const patchedClearInterval = (id?: number) => {
    if (typeof id === "number") intervals.delete(id);
    nativeClearInterval(id);
  };
  const patchedSetTimeout = (handler: TimerHandler, delay?: number, ...args: unknown[]) => {
    timeouts++;
    return nativeSetTimeout(handler, delay, ...args);
  };
  window.setInterval = patchedSetInterval as typeof window.setInterval;
  window.clearInterval = patchedClearInterval as typeof window.clearInterval;
  window.setTimeout = patchedSetTimeout as typeof window.setTimeout;

  // ---- workers ----
  const workerUrls: string[] = [];
  let workersTerminated = 0;
  const NativeWorker = window.Worker;
  if (NativeWorker) {
    const Patched = function (this: unknown, url: string | URL, options?: WorkerOptions) {
      workerUrls.push(String(url).slice(0, 160));
      const wk = new NativeWorker(url, options);
      const term = wk.terminate.bind(wk);
      wk.terminate = () => {
        workersTerminated++;
        term();
      };
      return wk;
    } as unknown as typeof Worker;
    Patched.prototype = NativeWorker.prototype;
    window.Worker = Patched;
  }

  // ---- audio ----
  const audioContexts: AudioContext[] = [];
  const audioEls: HTMLMediaElement[] = [];
  const wrapAudioCtor = (name: "AudioContext" | "webkitAudioContext") => {
    const holder = window as unknown as Record<string, unknown>;
    const Native = holder[name] as (new (o?: AudioContextOptions) => AudioContext) | undefined;
    if (!Native) return;
    const Patched = function (this: unknown, o?: AudioContextOptions) {
      const ctx = new Native(o);
      audioContexts.push(ctx);
      return ctx;
    } as unknown as typeof AudioContext;
    Patched.prototype = Native.prototype;
    holder[name] = Patched;
  };
  wrapAudioCtor("AudioContext");
  wrapAudioCtor("webkitAudioContext");
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
    if (!audioEls.includes(this)) audioEls.push(this);
    return nativePlay.call(this);
  };

  // ---- network ----
  const byUrl: Record<string, number> = {};
  let fetches = 0;
  let xhrs = 0;
  let beacons = 0;
  const sockets: string[] = [];
  const eventSources: string[] = [];
  const noteUrl = (raw: string) => {
    let key = raw;
    try {
      const u = new URL(raw, location.href);
      key = u.origin === location.origin ? u.pathname : u.origin;
    } catch {
      /* keep raw */
    }
    byUrl[key] = (byUrl[key] ?? 0) + 1;
  };
  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    fetches++;
    noteUrl(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    return nativeFetch(input, init);
  };
  const nativeOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (this: XMLHttpRequest, method: string, url: string | URL, ...rest: unknown[]) {
    xhrs++;
    noteUrl(String(url));
    return (nativeOpen as (...a: unknown[]) => void).call(this, method, url, ...rest);
  } as typeof XMLHttpRequest.prototype.open;
  const NativeWS = window.WebSocket;
  const PatchedWS = function (this: unknown, url: string | URL, protocols?: string | string[]) {
    sockets.push(String(url).slice(0, 160));
    return new NativeWS(url, protocols);
  } as unknown as typeof WebSocket;
  PatchedWS.prototype = NativeWS.prototype;
  window.WebSocket = PatchedWS;
  const NativeES = window.EventSource;
  if (NativeES) {
    const PatchedES = function (this: unknown, url: string | URL, init?: EventSourceInit) {
      eventSources.push(String(url).slice(0, 160));
      return new NativeES(url, init);
    } as unknown as typeof EventSource;
    PatchedES.prototype = NativeES.prototype;
    window.EventSource = PatchedES;
  }
  const nativeBeacon = navigator.sendBeacon?.bind(navigator);
  if (nativeBeacon) {
    navigator.sendBeacon = (url: string | URL, data?: BodyInit | null) => {
      beacons++;
      return nativeBeacon(url, data);
    };
  }

  // ---- cross-tab coordination primitives ----
  const broadcastChannels: string[] = [];
  const lockRequests: string[] = [];
  const sharedWorkers: string[] = [];
  const serviceWorkerRegs: string[] = [];
  const NativeBC = window.BroadcastChannel;
  if (NativeBC) {
    const PatchedBC = function (this: unknown, name: string) {
      broadcastChannels.push(name);
      return new NativeBC(name);
    } as unknown as typeof BroadcastChannel;
    PatchedBC.prototype = NativeBC.prototype;
    window.BroadcastChannel = PatchedBC;
  }
  if (navigator.locks) {
    const nativeRequest = navigator.locks.request.bind(navigator.locks) as (...a: unknown[]) => Promise<unknown>;
    (navigator.locks as unknown as { request: (...a: unknown[]) => Promise<unknown> }).request = (...a: unknown[]) => {
      lockRequests.push(String(a[0]));
      return nativeRequest(...a);
    };
  }
  const NativeSW = window.SharedWorker;
  if (NativeSW) {
    const PatchedSW = function (this: unknown, url: string | URL, o?: string | WorkerOptions) {
      sharedWorkers.push(String(url).slice(0, 160));
      return new NativeSW(url, o);
    } as unknown as typeof SharedWorker;
    PatchedSW.prototype = NativeSW.prototype;
    window.SharedWorker = PatchedSW;
  }
  if (navigator.serviceWorker) {
    const nativeRegister = navigator.serviceWorker.register.bind(navigator.serviceWorker);
    navigator.serviceWorker.register = (url: string | URL, o?: RegistrationOptions) => {
      serviceWorkerRegs.push(String(url));
      return nativeRegister(url, o);
    };
  }

  // ---- storage ----
  const writes: StorageWrite[] = [];
  const storageEventsSeen: { t: number; key: string | null }[] = [];
  const idbOpens: string[] = [];
  const areaOf = (s: Storage): "local" | "session" => (s === window.sessionStorage ? "session" : "local");
  const pushWrite = (wr: StorageWrite) => {
    if (writes.length < 2000) writes.push(wr);
  };
  const nativeSet = Storage.prototype.setItem;
  const nativeRemove = Storage.prototype.removeItem;
  const nativeClear = Storage.prototype.clear;
  Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
    pushWrite({ t: Date.now(), area: areaOf(this), op: "set", key, bytes: String(value).length });
    return nativeSet.call(this, key, value);
  };
  Storage.prototype.removeItem = function (this: Storage, key: string) {
    pushWrite({ t: Date.now(), area: areaOf(this), op: "remove", key, bytes: 0 });
    return nativeRemove.call(this, key);
  };
  Storage.prototype.clear = function (this: Storage) {
    pushWrite({ t: Date.now(), area: areaOf(this), op: "clear", key: "*", bytes: 0 });
    return nativeClear.call(this);
  };
  if (window.indexedDB) {
    const nativeIdbOpen = window.indexedDB.open.bind(window.indexedDB);
    window.indexedDB.open = (name: string, version?: number) => {
      idbOpens.push(name);
      return nativeIdbOpen(name, version);
    };
  }

  // ---- listeners the page registers for lifecycle and window changes ----
  const WATCHED = new Set([
    "visibilitychange", "pagehide", "pageshow", "freeze", "resume", "beforeunload", "unload", "focus", "blur",
    "resize", "orientationchange", "storage", "fullscreenchange", "online", "offline",
    "webglcontextlost", "webglcontextrestored", "message",
  ]);
  const listeners: Record<string, number> = {};
  const nativeAdd = EventTarget.prototype.addEventListener;
  const nativeRemoveListener = EventTarget.prototype.removeEventListener;
  let probeAdding = false;
  EventTarget.prototype.addEventListener = function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject | null, o?: boolean | AddEventListenerOptions) {
    if (!probeAdding && WATCHED.has(type) && fn && (this === window || this === document || this instanceof HTMLCanvasElement || this === window.visualViewport)) {
      const where = this === window ? "window" : this === document ? "document" : this === window.visualViewport ? "visualViewport" : "canvas";
      const key = `${where}:${type}`;
      listeners[key] = (listeners[key] ?? 0) + 1;
    }
    return nativeAdd.call(this, type, fn, o);
  };
  EventTarget.prototype.removeEventListener = function (this: EventTarget, type: string, fn: EventListenerOrEventListenerObject | null, o?: boolean | EventListenerOptions) {
    if (WATCHED.has(type) && fn && (this === window || this === document || this instanceof HTMLCanvasElement || this === window.visualViewport)) {
      const where = this === window ? "window" : this === document ? "document" : this === window.visualViewport ? "visualViewport" : "canvas";
      const key = `${where}:${type}`;
      if (listeners[key]) listeners[key]--;
    }
    return nativeRemoveListener.call(this, type, fn, o);
  };

  // ---- the probe's own observers (not counted above) ----
  probeAdding = true;
  window.addEventListener("storage", (e) => {
    if (storageEventsSeen.length < 500) storageEventsSeen.push({ t: Date.now(), key: e.key });
  });
  document.addEventListener("visibilitychange", () => mark("visibilitychange", document.visibilityState));
  window.addEventListener("pagehide", (e) => mark("pagehide", `persisted=${e.persisted}`));
  window.addEventListener("pageshow", (e) => mark("pageshow", `persisted=${e.persisted}`));
  document.addEventListener("freeze", () => mark("freeze", ""));
  document.addEventListener("resume", () => mark("resume", ""));
  window.addEventListener("focus", () => mark("focus", ""));
  window.addEventListener("blur", () => mark("blur", ""));
  window.addEventListener("resize", () => mark("resize", `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`));
  document.addEventListener("fullscreenchange", () => mark("fullscreenchange", document.fullscreenElement ? "entered" : "left"));
  window.addEventListener("error", (e) => {
    if (errors.length < 100) errors.push(`error: ${e.message}`.slice(0, 300));
  });
  window.addEventListener("unhandledrejection", (e) => {
    if (errors.length < 100) errors.push(`unhandledrejection: ${String((e.reason as { message?: string } | null)?.message ?? e.reason)}`.slice(0, 300));
  });
  probeAdding = false;

  // ---- WebGL contexts ----
  const glCanvases: { canvas: HTMLCanvasElement; kind: string; gl: WebGLRenderingContext | WebGL2RenderingContext }[] = [];
  let lostEvents = 0;
  let restoredEvents = 0;
  const nativeGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
    const ctx = (nativeGetContext as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    if (ctx && /webgl/.test(kind) && !glCanvases.some((g) => g.canvas === this)) {
      glCanvases.push({ canvas: this, kind, gl: ctx as WebGLRenderingContext });
      probeAdding = true;
      this.addEventListener("webglcontextlost", () => {
        lostEvents++;
        mark("webglcontextlost", `${this.width}x${this.height}`);
      });
      this.addEventListener("webglcontextrestored", () => {
        restoredEvents++;
        mark("webglcontextrestored", `${this.width}x${this.height}`);
      });
      probeAdding = false;
    }
    return ctx;
  } as typeof HTMLCanvasElement.prototype.getContext;

  const loseExt = new Map<number, WEBGL_lose_context>();
  const loseContext = (index: number) => {
    const g = glCanvases.filter((c) => c.canvas.isConnected)[index];
    if (!g) return "no canvas";
    const ext = g.gl.getExtension("WEBGL_lose_context");
    if (!ext) return "no WEBGL_lose_context";
    loseExt.set(index, ext);
    ext.loseContext();
    return "lost";
  };
  const restoreContext = (index: number) => {
    const ext = loseExt.get(index);
    if (!ext) return "not lost by probe";
    ext.restoreContext();
    return "restore requested";
  };

  const storageKeys = (s: Storage) => {
    const out: Record<string, number> = {};
    try {
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k) out[k] = (s.getItem(k) ?? "").length;
      }
    } catch {
      /* blocked */
    }
    return out;
  };

  const reset = () => {
    for (const e of rafSources.values()) e.calls = 0;
    rafCalls = 0;
    maxGap = 0;
    gaps50 = 0;
    gaps250 = 0;
    lastFrameAt = 0;
    timeouts = 0;
    for (const e of intervals.values()) e.fires = 0;
  };

  /** Clears the rate counters, waits `windowMs`, then reports. 0 reports totals since the last reset. */
  const report = async (windowMs = 0) => {
    let span = windowMs;
    if (windowMs > 0) {
      reset();
      const started = performance.now();
      await new Promise<void>((resolve) => nativeSetTimeout(resolve, windowMs));
      span = performance.now() - started;
    } else span = Math.max(1, performance.now() - t0);
    const sec = span / 1000;
    const sources = [...rafSources.entries()]
      .map(([key, s]) => ({ key, name: s.name, calls: s.calls, perSec: Math.round((s.calls / sec) * 10) / 10, sample: s.sample }))
      .filter((x) => x.calls > 0)
      .sort((a, b) => b.calls - a.calls)
      .slice(0, 24);
    return {
      url: location.href,
      visibility: document.visibilityState,
      hasFocus: document.hasFocus(),
      wallMs: Date.now(),
      perfNowMs: Math.round(performance.now()),
      raf: { windowMs: Math.round(span), callbacks: rafCalls, perSec: Math.round((rafCalls / sec) * 10) / 10, sources, maxGapMs: Math.round(maxGap), gapsOver50: gaps50, gapsOver250: gaps250 },
      intervals: [...intervals.entries()].map(([id, e]) => ({ id, delay: e.delay, fires: e.fires, sample: e.sample })),
      timeoutsPerSec: Math.round((timeouts / sec) * 10) / 10,
      workers: { created: workerUrls.length, terminated: workersTerminated, urls: workerUrls.slice(0, 40) },
      audio: {
        contexts: audioContexts.map((c) => ({ state: c.state, sampleRate: c.sampleRate, currentTime: Math.round(c.currentTime * 1000) / 1000 })),
        elements: audioEls.map((a) => ({ src: a.currentSrc.replace(location.origin, ""), paused: a.paused, currentTime: Math.round(a.currentTime * 1000) / 1000, volume: a.volume, muted: a.muted })),
      },
      net: { fetches, xhr: xhrs, byUrl, sockets, eventSources, beacons },
      coordination: { broadcastChannels, lockRequests, sharedWorkers, serviceWorkerRegs, storageListeners: listeners["window:storage"] ?? 0 },
      storage: { writes: writes.slice(-400), storageEventsSeen: storageEventsSeen.slice(-200), idbOpens, localKeys: storageKeys(window.localStorage), sessionKeys: storageKeys(window.sessionStorage) },
      listeners: { ...listeners },
      lifecycleEvents: lifecycleEvents.slice(-200),
      webgl: {
        canvases: glCanvases.map((g) => ({
          w: g.canvas.width,
          h: g.canvas.height,
          cssW: Math.round(g.canvas.getBoundingClientRect().width * 100) / 100,
          cssH: Math.round(g.canvas.getBoundingClientRect().height * 100) / 100,
          lost: g.gl.isContextLost(),
          connected: g.canvas.isConnected,
          kind: g.kind,
        })),
        lostEvents,
        restoredEvents,
      },
      errors: errors.slice(-40),
    };
  };

  host.__p23 = { report, reset, loseContext, restoreContext, mark };
}

export const PROBE_SOURCE = `(${installProbe.toString()})();`;
