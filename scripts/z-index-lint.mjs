/** Fail when satellite layout CSS uses a raw z-index instead of a token. */

import { readFileSync } from "node:fs";

const files = ["src/styles/satellite.css", "src/styles/z-index.css"];
const raw = /z-index\s*:\s*-?\d+/g;
let failed = false;

for (const file of files) {
  const text = readFileSync(file, "utf8");
  if (file.endsWith("z-index.css")) continue;
  const hits = text.match(raw) ?? [];
  if (hits.length > 0) {
    failed = true;
    console.error(`${file}: raw z-index values are not allowed: ${hits.join(", ")}`);
  }
}

if (failed) process.exit(1);
console.log("z-index lint passed");
