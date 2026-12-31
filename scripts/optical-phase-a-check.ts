/**
 * Prompt 35 Phase A checks: licence gate, provider list, UTM sample, and one Sentinel-2 tile.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/optical-phase-a-check.ts
 */

import { licenceMode, vantorOpenDataAllowed } from "../src/lib/optical/licence";
import { lonLatToTile, tileBounds } from "../src/lib/optical/mercator";
import { epsgToUtm, lonLatToUtm } from "../src/lib/optical/utm";
import { opticalHostAllowed } from "../src/server/optical/allow";
import { serveOpticalTile } from "../src/server/optical/proxy";
import { opticalProviders } from "../src/server/optical/registry";
import { fetchVantorOpenDataTile } from "../src/server/optical/vantor";
import jpeg from "jpeg-js";

const failures: string[] = [];
const eq = (actual: unknown, expected: unknown, label: string) => {
  if (actual !== expected) failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
};
const ok = (value: unknown, label: string) => {
  if (!value) failures.push(label);
};

eq(licenceMode({}), "commercial", "default licence mode");
eq(vantorOpenDataAllowed({}), false, "vantor closed by default");
eq(vantorOpenDataAllowed({ LICENCE_MODE: "commercial" }), false, "commercial flag stays closed");
eq(vantorOpenDataAllowed({ LICENCE_MODE: "noncommercial" }), true, "noncommercial flag opens the gate");
eq(opticalProviders({}).some((provider) => provider.id === "vantor-open-data"), false, "vantor absent by default");
eq(opticalProviders({ LICENCE_MODE: "noncommercial" }).some((provider) => provider.id === "vantor-open-data"), true, "vantor listed only with the flag");
eq(opticalProviders({}).find((provider) => provider.id === "naip")?.enabled, false, "naip stays off");
eq(opticalProviders({}).find((provider) => provider.id === "licensed")?.getTiles(), null, "licensed slot stays empty");
eq(opticalProviders({}).find((provider) => provider.id === "sentinel-2")?.resolutionM, 10, "sentinel resolution");
eq(opticalProviders({}).find((provider) => provider.id === "gibs")?.getTiles()?.template.includes("/api/tiles/gibs/"), true, "gibs tiles stay on the proxy");
eq(opticalHostAllowed("sentinel-cogs.s3.us-west-2.amazonaws.com"), true, "cogs host allowed");
eq(opticalHostAllowed("example.com"), false, "unknown host rejected");

try {
  await fetchVantorOpenDataTile({});
  failures.push("vantor fetch should throw when closed");
} catch (error) {
  ok(error instanceof Error && error.message.includes("LICENCE_MODE=noncommercial"), "closed fetch names the flag");
}

const utm = epsgToUtm(32631);
eq(utm?.zone, 31, "utm zone");
eq(utm?.north, true, "utm north");
const amsterdam = lonLatToUtm(4.9, 52.37, 31, true);
ok(amsterdam.easting > 620000 && amsterdam.easting < 640000, `amsterdam easting ${amsterdam.easting}`);
ok(amsterdam.northing > 5790000 && amsterdam.northing < 5820000, `amsterdam northing ${amsterdam.northing}`);

const tile = lonLatToTile(4.9, 52.37, 12);
const bounds = tileBounds(12, tile.x, tile.y);
ok(bounds.west < 4.9 && bounds.east > 4.9 && bounds.south < 52.37 && bounds.north > 52.37, "amsterdam tile contains the point");

const served = await serveOpticalTile({
  provider: "sentinel-2",
  date: "2026-12-31",
  z: "12",
  x: String(tile.x),
  y: String(tile.y),
});
ok(served.ok, served.ok ? "sentinel tile" : served.message);
if (served.ok) {
  ok(served.bytes.length > 2000, `sentinel tile bytes ${served.bytes.length}`);
  const decoded = jpeg.decode(served.bytes, { useTArray: true });
  let sum = 0;
  for (let i = 0; i < decoded.data.length; i += 4) sum += decoded.data[i]! + decoded.data[i + 1]! + decoded.data[i + 2]!;
  const mean = sum / (decoded.width * decoded.height * 3);
  ok(mean > 8, `sentinel tile is not blank, mean ${mean.toFixed(1)}`);
}

const blocked = await serveOpticalTile({
  provider: "vantor-open-data",
  date: "2026-12-31",
  z: "12",
  x: String(tile.x),
  y: String(tile.y),
});
eq(blocked.ok, false, "vantor tile route stays closed");

const past = await serveOpticalTile({
  provider: "sentinel-2",
  date: "2026-12-31",
  z: "15",
  x: "0",
  y: "0",
});
eq(past.ok, false, "zoom past 10 m rejected");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("optical-phase-a-check ok");
if (served.ok) console.log(`sentinel tile ${served.bytes.length} bytes, cache ${served.cache}`);
