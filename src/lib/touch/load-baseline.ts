import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { TouchBaseline, TouchUnder } from "@/components/touch/TouchBoard";

export function loadTouchBaseline(): { baseline: TouchBaseline; under: TouchUnder } {
  const baseline = JSON.parse(readFileSync(join(process.cwd(), "docs/prompt-21-phase-0/baseline.json"), "utf8")) as TouchBaseline;
  const under = JSON.parse(readFileSync(join(process.cwd(), "docs/prompt-21-phase-0/under-44.json"), "utf8")) as TouchUnder;
  return { baseline, under };
}
