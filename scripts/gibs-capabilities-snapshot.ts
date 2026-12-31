/**
 * Build-time snapshot of the GIBS WMTS GetCapabilities layer list.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/gibs-capabilities-snapshot.ts
 */

import { writeFileSync } from "node:fs";

import { parseCapabilities } from "../src/lib/gibs/wmts";

const url = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml";
const response = await fetch(url, {
  headers: { "User-Agent": "Bastion/0.1 (+https://bastionsimulation.com; security@bastionsimulation.com)" },
});
if (!response.ok) {
  console.error(`capabilities HTTP ${response.status}; keeping the existing snapshot`);
  process.exit(0);
}
const layers = parseCapabilities(await response.text());
if (layers.length === 0) throw new Error("no layers");
const out = {
  fetchedAt: new Date().toISOString(),
  source: url,
  layers,
};
writeFileSync(new URL("../src/lib/gibs/capabilities.snapshot.json", import.meta.url), JSON.stringify(out));
console.log(`snapshot layers ${layers.length}`);
