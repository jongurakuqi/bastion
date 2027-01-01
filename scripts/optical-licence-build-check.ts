/**
 * Fail the build if Vantor Open Data can be reached without LICENCE_MODE=noncommercial.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/optical-licence-build-check.ts
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { vantorOpenDataAllowed } from "../src/lib/optical/licence";
import { opticalProviders } from "../src/server/optical/registry";
import { fetchVantorOpenDataTile } from "../src/server/optical/vantor";

const failures: string[] = [];

if (vantorOpenDataAllowed({})) failures.push("default licence mode must keep Vantor Open Data closed");
if (opticalProviders({}).some((provider) => provider.id === "vantor-open-data")) {
  failures.push("default provider list includes Vantor Open Data");
}

try {
  await fetchVantorOpenDataTile({});
  failures.push("Vantor fetch ran while the licence flag was off");
} catch (error) {
  const message = error instanceof Error ? error.message : "";
  if (!message.includes("LICENCE_MODE=noncommercial")) failures.push(`unexpected gate error: ${message}`);
}

const roots = ["src/components", "src/app", "src/lib", "src/styles"];
const banned = [/sentinel-cogs\.s3/i, /earth-search\.aws\.element84\.com/i, /\bmaxar\b/i, /\bvantor\b/i];

function walk(dir: string) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full);
      continue;
    }
    if (!/\.(ts|tsx|js|mjs)$/.test(name)) continue;
    if (full.includes(`${path.sep}lib${path.sep}optical${path.sep}`)) continue;
    if (full.includes(`${path.sep}app${path.sep}sources${path.sep}`)) continue;
    const text = readFileSync(full, "utf8");
    for (const pattern of banned) {
      if (pattern.test(text)) failures.push(`${full} mentions ${pattern}`);
    }
  }
}

for (const root of roots) walk(path.join(process.cwd(), root));

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("optical licence build check ok");
