/**
 * Pattern-library health. The grammar from PLAN-06 is not built. This reports
 * the one fact the source supports and marks everything else unmeasured.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { writeReport } from "./report";

export type Count = { measured: boolean; value?: number; reason?: string };

function templateCount(): number {
  const source = readFileSync(path.join(process.cwd(), "src/lib/hologram/patterns.ts"), "utf8");
  const match = source.match(/export const PATTERN_COUNT = (\d+)/);
  if (!match) throw new Error("PATTERN_COUNT not found");
  return Number(match[1]);
}

export type PatternHealth = {
  note: string;
  templateVariations: Count;
  distinctSignatures: Count;
  distinctPerSimulatedHour: Count;
  repetitionRate: Count;
  neverSelectedIn7Days: Count;
  invalidSequences: Count;
  moodCoverage: Count;
  duplicateNames: Count;
  duplicateHeadlines: Count;
};

export function patternHealth(): PatternHealth {
  const variations = templateCount();
  const absent = "PLAN-06 phase 4 is not built. No culture packs, mood state, selection log or headline store.";
  return {
    note: "The hologram file holds variations of one day template. Under the signature rule in PLAN-06 that is one distinct pattern. The curator opens no pull request from this report.",
    templateVariations: { measured: true, value: variations },
    distinctSignatures: { measured: true, value: 1, reason: "One template, read from the file header and PLAN-06." },
    distinctPerSimulatedHour: { measured: false, reason: absent },
    repetitionRate: { measured: false, reason: absent },
    neverSelectedIn7Days: { measured: false, reason: absent },
    invalidSequences: { measured: false, reason: absent },
    moodCoverage: { measured: false, reason: absent },
    duplicateNames: { measured: false, reason: "No identity generator yet." },
    duplicateHeadlines: { measured: false, reason: "No media layer yet." },
  };
}

function main() {
  const health = patternHealth();
  const file = writeReport("patterns.json", { metric: "patterns", generatedAt: new Date().toISOString(), ...health });
  console.log(JSON.stringify({ ok: true, file, templateVariations: health.templateVariations.value, distinctSignatures: health.distinctSignatures.value }));
}

if (process.argv[1]?.includes("patterns.ts")) main();
