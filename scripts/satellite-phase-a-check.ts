/**
 * Phase A checks for the satellite water layout.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/satellite-phase-a-check.ts
 */

import { contrastRatio, SAT_CHIP_TEXT, SAT_PANEL_BG, SAT_PANEL_MUTED, SAT_PANEL_TEXT } from "../src/lib/satellite/contrast";
import { overlappingPairs, placeLabels, type MapLabel } from "../src/lib/satellite/labels";
import { barsOverlap, mergeAcquisitions, type Acquisition } from "../src/lib/satellite/timeline";

const failures: string[] = [];

function check(name: string, ok: boolean, detail = "") {
  if (!ok) failures.push(detail ? `${name}: ${detail}` : name);
}

const textContrast = contrastRatio(SAT_PANEL_TEXT, SAT_PANEL_BG);
const mutedContrast = contrastRatio(SAT_PANEL_MUTED, SAT_PANEL_BG);
const chipContrast = contrastRatio(SAT_CHIP_TEXT, "#1a3148");
const chipOnContrast = contrastRatio(SAT_CHIP_TEXT, "#244868");
check("panel text contrast", textContrast >= 4.5, textContrast.toFixed(2));
check("panel muted contrast", mutedContrast >= 4.5, mutedContrast.toFixed(2));
check("chip contrast", chipContrast >= 4.5, chipContrast.toFixed(2));
check("chip on contrast", chipOnContrast >= 4.5, chipOnContrast.toFixed(2));

const month: Acquisition[] = [];
for (let day = 1; day <= 20; day++) {
  const date = `2026-06-${String(day).padStart(2, "0")}`;
  month.push({ id: `s1-a-${day}`, lane: "S1", date, clearSky: 1 });
  month.push({ id: `s1-b-${day}`, lane: "S1", date, clearSky: 1 });
  month.push({ id: `s2-${day}`, lane: "S2", date, clearSky: 0.4 + (day % 5) * 0.1 });
}
const bars = mergeAcquisitions(month);
check("forty acquisitions merge", month.length === 60 && bars.length === 40, `${month.length} scenes, ${bars.length} bars`);
check("same-day radar scenes merge", bars.some((bar) => bar.lane === "S1" && bar.count === 2));

const laid = bars.map((bar, index) => {
  const laneTop = bar.lane === "S1" ? 0 : 36;
  return { left: index * 8, right: index * 8 + 6, top: laneTop, bottom: laneTop + 28 };
});
let overlaps = 0;
for (let i = 0; i < laid.length; i++) {
  for (let j = i + 1; j < laid.length; j++) {
    if (barsOverlap(laid[i]!, laid[j]!)) overlaps += 1;
  }
}
check("timeline bars do not overlap", overlaps === 0, String(overlaps));

const labels: MapLabel[] = [];
for (let i = 0; i < 40; i++) {
  labels.push({
    id: `town-${i}`,
    kind: "settlement",
    text: `Town ${i}`,
    x: (i % 8) * 18,
    y: Math.floor(i / 8) * 10,
    width: 64,
    height: 14,
  });
}
for (let i = 0; i < 200; i++) {
  labels.push({
    id: `det-${i}`,
    kind: "detection",
    text: "possible exposure",
    x: (i % 20) * 16,
    y: Math.floor(i / 20) * 12,
    width: 112,
    height: 14,
  });
}
const placed = placeLabels(labels, "CITY");
check("dense labels do not overlap", overlappingPairs(placed) === 0, String(overlappingPairs(placed)));
check("detection labels outrank towns", placed.some((label) => label.kind === "detection" && !label.hidden));

if (failures.length > 0) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      textContrast: Number(textContrast.toFixed(2)),
      mutedContrast: Number(mutedContrast.toFixed(2)),
      chipContrast: Number(chipContrast.toFixed(2)),
      chipOnContrast: Number(chipOnContrast.toFixed(2)),
      bars: bars.length,
      visibleLabels: placed.filter((label) => !label.hidden).length,
    },
    null,
    2,
  ),
);
