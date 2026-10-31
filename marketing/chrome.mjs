// Tiny headless-Chrome driver over the DevTools protocol (Node 22+, Google Chrome installed).
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function openPage(file, { width, height, scale = 2, transparent = false }) {
  const port = 9300 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "bastion-chrome-"));
  const proc = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      "--allow-file-access-from-files",
      "--hide-scrollbars",
      `--user-data-dir=${profile}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let target;
  for (let i = 0; i < 150 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page");
    } catch {}
    if (!target) await sleep(200);
  }

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let id = 0;
  const pending = new Map();
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, (m) => (m.error ? reject(new Error(m.error.message)) : resolve(m.result)));
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
  if (transparent) {
    await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
  }
  await send("Page.navigate", { url: "file://" + path.resolve(file) });
  for (let i = 0; i < 100; i++) {
    if (await evaluate("document.readyState === 'complete' && [...document.images].every(i => i.complete)")) break;
    await sleep(200);
  }
  await sleep(400);

  return {
    evaluate,
    async shot(out, clip, format = "jpeg") {
      const r = await send("Page.captureScreenshot", {
        format,
        ...(format === "jpeg" ? { quality: 92 } : {}),
        captureBeyondViewport: true,
        clip: { ...clip, scale: 1 },
      });
      fs.writeFileSync(out, Buffer.from(r.data, "base64"));
      console.log(out);
    },
    async pdf(out) {
      const r = await send("Page.printToPDF", { preferCSSPageSize: true, printBackground: true });
      fs.writeFileSync(out, Buffer.from(r.data, "base64"));
      console.log(out);
    },
    async close() {
      ws.close();
      const exited = new Promise((r) => proc.once("exit", r));
      proc.kill();
      await exited;
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
