#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const envPath = path.join(root, ".env.local");
const env = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";

function envStatus(key) {
  const m = env.match(new RegExp(`^${key}=(.*)$`, "m"));
  if (!m) return "MISSING";
  const v = m[1].trim().replace(/^["']|["']$/g, "");
  if (!v) return "EMPTY";
  return `SET len=${v.length} prefix=${v.slice(0, 4)}…`;
}

console.log("Local .env.local:");
for (const k of [
  "AISSTREAM_API_KEY",
  "AIS_PROVIDER",
  "AIS_API_KEY",
  "MARINETRAFFIC_API_KEY",
  "VESSELFINDER_USERKEY",
]) {
  console.log(`  ${k}: ${envStatus(k)}`);
}

const urls = [
  "https://stellar-jongurakuqis-projects.vercel.app/api/vessels?port=houston&live=1",
  "https://stellar-jongurakuqis-projects.vercel.app/api/vessels?chokepoint=hormuz&live=1",
  "https://stellar-jongurakuqis-projects.vercel.app/api/vessels?port=singapore&live=1",
];

console.log("\nProduction /api/vessels live probes:");
for (const u of urls) {
  const t = Date.now();
  try {
    const r = await fetch(u, { cache: "no-store" });
    const d = await r.json();
    const count = d.count ?? (d.all || []).length;
    console.log(
      JSON.stringify({
        path: u.split("/api/")[1],
        status: r.status,
        ms: Date.now() - t,
        available: d.available,
        aisConfigured: d.aisConfigured,
        provider: d.provider,
        count,
        reason: d.reason ?? null,
        radiusKm: d.radiusKm ?? null,
      })
    );
  } catch (e) {
    console.log(JSON.stringify({ path: u.split("/api/")[1], error: String(e) }));
  }
}
