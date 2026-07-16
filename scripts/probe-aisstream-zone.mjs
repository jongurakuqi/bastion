#!/usr/bin/env node
/**
 * Ops probe: listen to AISStream for a zone bbox and count ships.
 * Usage: node scripts/probe-aisstream-zone.mjs hormuz [seconds]
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const env = fs.readFileSync(path.join(root, ".env.local"), "utf8");
const key = (env.match(/^AISSTREAM_API_KEY=(.*)$/m)?.[1] ?? "").trim().replace(/^["']|["']$/g, "");
if (!key) {
  console.error("AISSTREAM_API_KEY missing in .env.local");
  process.exit(1);
}

const ZONES = {
  hormuz: { lat: 26.5667, lng: 56.25, name: "Hormuz" },
  malacca: { lat: 2.5, lng: 101.5, name: "Malacca" },
  panama: { lat: 9.08, lng: -79.68, name: "Panama" },
  houston: { lat: 29.73, lng: -95.27, name: "Houston" },
  singapore: { lat: 1.26, lng: 103.85, name: "Singapore" },
  rotterdam: { lat: 51.95, lng: 4.14, name: "Rotterdam" },
};

const zoneId = process.argv[2] || "hormuz";
const seconds = Number(process.argv[3] || 35);
const z = ZONES[zoneId];
if (!z) {
  console.error("Unknown zone. Known:", Object.keys(ZONES).join(", "));
  process.exit(1);
}

const radiusKm = 200;
const dLat = radiusKm / 111;
const dLng = radiusKm / (111 * Math.max(0.2, Math.cos((z.lat * Math.PI) / 180)));
const box = [
  [z.lat - dLat, z.lng - dLng],
  [z.lat + dLat, z.lng + dLng],
];

console.log(`Listening ${seconds}s · ${z.name} · box`, box);

const fixes = new Map();
const ws = new WebSocket("wss://stream.aisstream.io/v0/stream");
const t0 = Date.now();

ws.addEventListener("open", () => {
  ws.send(
    JSON.stringify({
      APIkey: key,
      BoundingBoxes: [box],
      FilterMessageTypes: [
        "PositionReport",
        "ShipStaticData",
        "StandardClassBPositionReport",
        "ExtendedClassBPositionReport",
      ],
    })
  );
});

ws.addEventListener("message", async (ev) => {
  try {
    const raw = typeof ev.data === "string" ? ev.data : Buffer.from(ev.data).toString("utf8");
    const msg = JSON.parse(raw);
    const m = msg.Message || {};
    const pr =
      m.PositionReport || m.StandardClassBPositionReport || m.ExtendedClassBPositionReport;
    const meta = msg.MetaData || {};
    const mmsi = pr?.UserID ?? meta.MMSI;
    const lat = pr?.Latitude ?? meta.latitude;
    const lng = pr?.Longitude ?? meta.longitude;
    if (mmsi != null && lat != null && lng != null) {
      fixes.set(Number(mmsi), { lat: Number(lat), lng: Number(lng), name: meta.ShipName || null });
    }
  } catch {
    /* skip */
  }
});

ws.addEventListener("error", (e) => {
  console.error("WS error", e.message || e);
});

setTimeout(() => {
  ws.close();
  const inRadius = [...fixes.values()].filter((f) => {
    const R = 6371;
    const dLat = ((f.lat - z.lat) * Math.PI) / 180;
    const dLng = ((f.lng - z.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((z.lat * Math.PI) / 180) *
        Math.cos((f.lat * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a)) <= radiusKm;
  });
  console.log(
    JSON.stringify(
      {
        zone: zoneId,
        ms: Date.now() - t0,
        uniqueMmsi: fixes.size,
        inRadius200km: inRadius.length,
        sample: [...fixes.entries()].slice(0, 5).map(([mmsi, v]) => ({ mmsi, ...v })),
      },
      null,
      2
    )
  );
  process.exit(0);
}, seconds * 1000);
