/**
 * Prompt 27 Phase A checks: dates, allow-list, cache keys, age colours, and the tile proxy.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/gibs-phase-a-check.ts
 */

import { unlink } from "node:fs/promises";
import path from "node:path";

import { ageTone, dailyAgeBadge } from "../src/lib/gibs/age";
import { cacheFresh, tileCacheKey, tileTtlMs } from "../src/lib/gibs/cache-key";
import { chooseNewestDate, dateInRange, fallbackDates, isIsoDate } from "../src/lib/gibs/dates";
import jpeg from "jpeg-js";

import { jpegHasPicture } from "../src/lib/gibs/picture";
import { familyLayers } from "../src/lib/gibs/roles";
import { isAllowedLayer, parseCapabilities } from "../src/lib/gibs/wmts";
import { writeCachedTile } from "../src/server/gibs/cache";
import { serveGibsTile } from "../src/server/gibs/proxy";
import { buildCatalog, loadCapabilities } from "../src/server/gibs/upstream";

const failures: string[] = [];
const eq = (actual: unknown, expected: unknown, label: string) => {
  if (actual !== expected) failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
};
const ok = (value: unknown, label: string) => {
  if (!value) failures.push(label);
};

eq(isIsoDate("2026-12-30"), true, "iso date");
eq(isIsoDate("2026-13-01"), false, "reject bad month");
eq(dateInRange("2026-12-31", "2026-12-31"), true, "today allowed");
eq(dateInRange("2027-01-01", "2026-12-31"), false, "future rejected");
eq(fallbackDates("2026-12-31", 5).join(","), "2026-12-31,2026-12-30,2026-12-29,2026-12-28,2026-12-27,2026-12-26", "five day window");

const choice = await chooseNewestDate("2026-12-31", async (date) => date === "2026-12-30", 5, 5);
eq(choice?.date, "2026-12-30", "fallback to yesterday");
eq(choice?.windowMissed, false, "yesterday stays inside the window");

const missed = await chooseNewestDate("2026-12-31", async (date) => date === "2026-12-01");
eq(missed, null, "stop after the five day window");
const late = await chooseNewestDate("2026-12-31", async (date) => date === "2026-12-01", 5, 40);
eq(late?.date, "2026-12-01", "an explicit longer walk can still find a later picture");
eq(late?.windowMissed, true, "report the missed window");

eq(tileCacheKey("VIIRS_Test", "2026-12-30", 2, 1, 1), "VIIRS_Test/2026-12-30/2/1/1.jpg", "cache key");
eq(tileTtlMs("2026-12-31", "2026-12-31"), 60 * 60 * 1000, "recent ttl");
eq(tileTtlMs("2026-12-01", "2026-12-31"), 30 * 24 * 60 * 60 * 1000, "old ttl");
eq(cacheFresh(1_000, 500, 1_400), true, "fresh cache");
eq(cacheFresh(1_000, 500, 1_600), false, "expired cache");

eq(ageTone(20, false), "neutral", "under 36 h");
eq(ageTone(36, false), "amber", "36 h amber");
eq(ageTone(5 * 24, false), "amber", "5 days still amber");
eq(ageTone(5 * 24 + 1, false), "red", "over 5 days red");
eq(ageTone(10, true), "red", "stale is red");
ok(dailyAgeBadge("2026-12-30", new Date("2026-12-31T20:00:00Z"), true, false).text.includes("Daily composite"), "daily composite label");
ok(dailyAgeBadge("2026-12-30", new Date("2026-12-31T20:00:00Z"), true, false).text.includes("Cached"), "cached label");
ok(!dailyAgeBadge("2026-12-30", new Date("2026-12-31T20:00:00Z"), false, false).text.toLowerCase().includes("live"), "badge avoids live");

const fixture = `<?xml version="1.0"?>
<Capabilities>
  <Layer>
    <ows:Title>Corrected Reflectance (True Color, VIIRS)</ows:Title>
    <ows:Identifier>VIIRS_NOAA20_CorrectedReflectance_TrueColor</ows:Identifier>
    <Dimension><ows:Identifier>Time</ows:Identifier><Default>2026-12-31</Default><Value>2026-12-01/2026-12-31/P1D</Value></Dimension>
    <TileMatrixSetLink><TileMatrixSet>GoogleMapsCompatible_Level9</TileMatrixSet></TileMatrixSetLink>
    <Format>image/jpeg</Format>
    <ResourceURL template="https://example.test/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/{Time}/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.jpeg"/>
  </Layer>
  <Layer>
    <ows:Title>Blue Marble</ows:Title>
    <ows:Identifier>BlueMarble_NextGeneration</ows:Identifier>
    <TileMatrixSetLink><TileMatrixSet>GoogleMapsCompatible_Level8</TileMatrixSet></TileMatrixSetLink>
    <Format>image/jpeg</Format>
    <ResourceURL template="https://example.test/BlueMarble_NextGeneration/default/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.jpeg"/>
  </Layer>
</Capabilities>`;
const parsed = parseCapabilities(fixture);
eq(parsed.length, 2, "fixture layer count");
eq(parsed[0]?.maxZoom, 9, "fixture max zoom");
eq(isAllowedLayer(parsed, "VIIRS_NOAA20_CorrectedReflectance_TrueColor"), true, "allow listed layer");
eq(isAllowedLayer(parsed, "not-a-layer"), false, "reject unknown layer");
eq(familyLayers(parsed, "viirs").length, 1, "viirs family");
eq(familyLayers(parsed, "blue-marble")[0]?.id, "BlueMarble_NextGeneration", "blue marble family");

const black = jpeg.encode({ data: Buffer.alloc(16 * 16 * 4, 0), width: 16, height: 16 }, 80).data;
const brightPixels = Buffer.alloc(16 * 16 * 4, 180);
const bright = jpeg.encode({ data: brightPixels, width: 16, height: 16 }, 80).data;
ok(!jpegHasPicture(black), "empty black tile is not a picture");
ok(jpegHasPicture(bright), "a bright tile counts as a picture");
const emptyToday = await chooseNewestDate("2026-12-31", async (date) => (date === "2026-12-31" ? jpegHasPicture(black) : jpegHasPicture(bright)));
eq(emptyToday?.date, "2026-12-30", "empty today falls back to yesterday");

const badLayer = await serveGibsTile({ layer: "nope", date: "2026-12-30", z: "2", x: "1", y: "1" });
eq(badLayer.ok, false, "bad layer rejected");
if (!badLayer.ok) eq(badLayer.status, 400, "bad layer status");

const badDate = await serveGibsTile({
  layer: "VIIRS_NOAA20_CorrectedReflectance_TrueColor",
  date: "31-12-2026",
  z: "2",
  x: "1",
  y: "1",
});
eq(badDate.ok, false, "bad date rejected");

const caps = await loadCapabilities(true);
ok(caps.some((layer) => layer.id.includes("MODIS") && /TrueColor/.test(layer.id)), "capabilities include MODIS true colour");
ok(caps.some((layer) => layer.id.includes("VIIRS") && /TrueColor/.test(layer.id)), "capabilities include VIIRS true colour");
ok(caps.some((layer) => layer.id.startsWith("BlueMarble_")), "capabilities include Blue Marble");

const catalogStarted = Date.now();
const catalog = await buildCatalog();
const catalogMs = Date.now() - catalogStarted;
ok(catalog.layers.length >= 3, "catalog has the three starting chips");
for (const layer of catalog.layers) {
  console.log(`catalog ${layer.role} ${layer.id} ${layer.date} windowMissed=${layer.windowMissed} probed=${layer.probed.length}`);
}
console.log(`catalogMs ${catalogMs}`);

const viirs = catalog.layers.find((layer) => layer.role === "viirs");
ok(viirs, "viirs chip chosen");
async function dropCache(layer: string, date: string, z: number, x: number, y: number) {
  const file = path.join(process.cwd(), ".data", "gibs-cache", tileCacheKey(layer, date, z, x, y));
  await unlink(file).catch(() => {});
}

if (viirs) {
  await dropCache(viirs.id, viirs.date, 2, 1, 1);
  const started = Date.now();
  const tile = await serveGibsTile({ layer: viirs.id, date: viirs.date, z: "2", x: "1", y: "1" });
  const coldMs = Date.now() - started;
  ok(tile.ok, "proxy returns a real tile");
  if (tile.ok) {
    ok(tile.bytes[0] === 0xff && tile.bytes[1] === 0xd8, "tile is jpeg");
    console.log(`coldTileMs ${coldMs} cache ${tile.cache} bytes ${tile.bytes.length} picture ${jpegHasPicture(tile.bytes)}`);
  }
  const warmStarted = Date.now();
  const warm = await serveGibsTile({ layer: viirs.id, date: viirs.date, z: "2", x: "1", y: "1" });
  const warmMs = Date.now() - warmStarted;
  ok(warm.ok && warm.cache === "hit", "repeat tile is a cache hit");
  console.log(`warmTileMs ${warmMs}`);
}

if (viirs) {
  const seed = await serveGibsTile({ layer: viirs.id, date: viirs.date, z: "2", x: "1", y: "1" });
  if (seed.ok) {
    await writeCachedTile(viirs.id, viirs.date, 3, 1, 1, seed.bytes, seed.contentType, Date.now() - 2 * 60 * 60 * 1000);
  }
  await dropCache(viirs.id, viirs.date, 3, 2, 2);
  process.env.GIBS_UPSTREAM_BLOCK = "1";
  const stale = await serveGibsTile({ layer: viirs.id, date: viirs.date, z: "3", x: "1", y: "1" });
  ok(stale.ok && stale.cache === "stale", "blocked upstream serves the last good tile as stale");
  const missing = await serveGibsTile({ layer: viirs.id, date: viirs.date, z: "3", x: "2", y: "2" });
  ok(!missing.ok && missing.status === 502, "blocked upstream with no cache returns a warning status");
  delete process.env.GIBS_UPSTREAM_BLOCK;
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("gibs phase a checks passed");
