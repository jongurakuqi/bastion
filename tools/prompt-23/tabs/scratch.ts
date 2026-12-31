import { DEBUG_URL, beginScenario, classifyLoops, ensureSignedIn, openConsole, readClock, report } from "./app";
import { launchChrome, sleep } from "./cdp";

async function main() {
  const browser = await launchChrome({});
  const gate = await browser.newTab({ label: "gate", width: 1280, height: 800 });
  console.log("signin", await ensureSignedIn(gate));
  await gate.close();
  let t0 = Date.now();
  const a = await openConsole(browser, { label: "A", url: DEBUG_URL, begin: false });
  console.log("console ready ms", Date.now() - t0);
  console.log("errors", JSON.stringify(a.consoleErrors.slice(0, 6)).slice(0, 600), JSON.stringify(a.exceptions.slice(0, 5)).slice(0, 800));
  console.log("begin", await beginScenario(a));
  await sleep(3000);
  console.log("clock", await readClock(a));
  const r = await report(a, 3000);
  console.log(JSON.stringify(classifyLoops(r), null, 1));
  console.log(JSON.stringify({ raf: { perSec: r.raf.perSec, maxGap: r.raf.maxGapMs }, workers: r.workers, cdpWorkers: [...a.workers.values()].map((u) => String(u).slice(-90)), listeners: r.listeners, net: r.net, webgl: r.webgl, storage: r.storage, audio: r.audio, errors: r.errors }, null, 1));
  console.log("cam", await a.eval("(() => { const m = window.__map; const c = m.getCenter(); return JSON.stringify([c.lng, c.lat, m.getZoom(), Object.keys(window.__cam), Object.getOwnPropertyNames(Object.getPrototypeOf(window.__cam)), Object.keys(window.__holo || {}).slice(0,40), Object.getOwnPropertyNames(Object.getPrototypeOf(window.__holo || {}))]) })()"));
  console.log("gl", await a.eval("(() => { const c = document.createElement('canvas'); const gl = c.getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return gl ? gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : 'no gl' })()"));
  await a.shot("/tmp/p23-scratch-a.png");
  t0 = Date.now();
  const b = await openConsole(browser, { label: "B", url: DEBUG_URL, begin: true });
  console.log("second console ready ms", Date.now() - t0, await a.eval("document.visibilityState"), await b.eval("document.visibilityState"));
  await b.close();
  await a.close();
  browser.cdp.close();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
