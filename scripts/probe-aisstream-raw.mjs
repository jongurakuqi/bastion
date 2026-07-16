#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const env = fs.readFileSync(path.join(root, ".env.local"), "utf8");
const key = (env.match(/^AISSTREAM_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
const seconds = Number(process.argv[2] || 20);
const worldwide = process.argv[3] === "world";

const box = worldwide
  ? [[-90, -180], [90, 180]]
  : [[24.7, 54.2], [28.4, 58.3]]; // Hormuz-ish

console.log({ keyLen: key.length, keyPrefix: key.slice(0, 6), seconds, worldwide, box });

const ws = new WebSocket("wss://stream.aisstream.io/v0/stream");
let msgs = 0;
let errors = 0;
const types = new Map();

ws.addEventListener("open", () => {
  console.log("open");
  ws.send(
    JSON.stringify({
      APIkey: key,
      BoundingBoxes: [box],
    })
  );
});

ws.addEventListener("message", async (ev) => {
  msgs++;
  try {
    const raw = typeof ev.data === "string" ? ev.data : Buffer.from(await ev.data.arrayBuffer?.() ?? ev.data).toString("utf8");
    const msg = JSON.parse(raw);
    const t = msg.MessageType || msg.error || msg.Error || "unknown";
    types.set(t, (types.get(t) || 0) + 1);
    if (msgs <= 3 || msg.error || msg.Error || msg.message) {
      console.log("sample", JSON.stringify(msg).slice(0, 400));
    }
  } catch (e) {
    errors++;
    if (errors < 3) console.log("parse fail", String(e));
  }
});

ws.addEventListener("error", (e) => console.log("ws error", e.message || e));
ws.addEventListener("close", (e) => console.log("close", e.code, e.reason));

setTimeout(() => {
  console.log({ msgs, errors, types: Object.fromEntries(types) });
  ws.close();
  process.exit(0);
}, seconds * 1000);
