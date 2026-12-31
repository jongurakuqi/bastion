/**
 * Mode URL, memory, and shared-view checks for Prompt 26 Phase A.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/mode-shell-check.ts
 */

import {
  modeFromSearch,
  otherMode,
  parseMode,
  readMemory,
  rememberedMode,
  resolveMode,
  withModeParam,
  writeMemory,
} from "../src/lib/modes/console-mode";
import { cameraHeld, linkedDayLabel, selectionHeld } from "../src/lib/modes/shared-view";

const failures: string[] = [];
const eq = (actual: unknown, expected: unknown, label: string) => {
  if (actual !== expected) failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
};

eq(parseMode("satellite"), "satellite", "parse satellite");
eq(parseMode("SIMULATION"), "simulation", "parse simulation");
eq(parseMode("water"), null, "reject unknown mode");
eq(resolveMode({ urlMode: "satellite", remembered: "simulation" }), "satellite", "url wins");
eq(resolveMode({ urlMode: null, remembered: "satellite" }), "satellite", "memory used");
eq(resolveMode({ urlMode: "nope", remembered: null }), "simulation", "default simulation");
eq(otherMode("satellite"), "simulation", "toggle");

const kept = withModeParam("?s=demo&day=3", "satellite");
eq(kept.includes("s=demo"), true, "keeps scenario");
eq(kept.includes("day=3"), true, "keeps day");
eq(modeFromSearch(kept), "satellite", "round trip mode");

const raw = writeMemory(null, "user-a", "scenario-1", "satellite");
const memory = readMemory(raw, "user-a");
eq(rememberedMode(memory, "scenario-1"), "satellite", "remembered per scenario");
eq(rememberedMode(readMemory(raw, "user-b"), "scenario-1"), null, "other user stays empty");

const cam = { lng: 10, lat: 25, altitude: 12000000, bearing: 0, pitch: 0 };
eq(cameraHeld(cam, { ...cam, altitude: 12000000.2 }), true, "camera held");
eq(cameraHeld(cam, { ...cam, lng: 11 }), false, "camera moved");
eq(
  selectionHeld(
    { regionId: "nyc", cityId: null, hospitalId: null, day: 2 },
    { regionId: "nyc", cityId: null, hospitalId: null, day: 2 },
  ),
  true,
  "selection held",
);
eq(linkedDayLabel(4).includes("day 4"), true, "day label");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("mode-shell-check ok");
