/**
 * Shared interaction layer: tokens, press scale, toast timing, gestures, menu length.
 * Run: node --experimental-strip-types --import ./scripts/ts-ext.mjs scripts/interaction-check.ts
 */

import { readFileSync } from "node:fs";

import { personActions } from "../src/lib/ui/contextMenu";
import { isLongPress, swipeDirection } from "../src/lib/ui/gestures";
import { durationMs, MOTION } from "../src/lib/ui/motion";
import { createToasts, TOAST_MS, UNDO_MS, type Clock } from "../src/lib/ui/toast";

const failures: string[] = [];
const eq = (actual: unknown, expected: unknown, label: string) => {
  if (actual !== expected) failures.push(`${label}: ${String(actual)} != ${String(expected)}`);
};

eq(MOTION.instant, 80, "instant");
eq(MOTION.quick, 160, "quick");
eq(MOTION.standard, 240, "standard");
eq(MOTION.slow, 360, "slow");
eq(MOTION.pressScale, 0.96, "press scale");
eq(durationMs("quick", true), 0, "reduced motion cuts movement");
eq(durationMs("quick", false), 160, "full motion keeps quick");
eq(TOAST_MS, 4000, "toast");
eq(UNDO_MS, 5000, "undo");

const actions = personActions();
if (actions.length < 4 || actions.length > 6) failures.push(`menu length ${actions.length}`);
if (new Set(actions.map((item) => item.id)).size !== actions.length) failures.push("menu ids repeat");

eq(swipeDirection({ x: 0, y: 0, t: 0 }, { x: 0, y: 80, t: 40 }), "down", "swipe down");
eq(swipeDirection({ x: 0, y: 0, t: 0 }, { x: 10, y: 10, t: 40 }), null, "short drag is not a swipe");
eq(isLongPress(420, 2), true, "long press");
eq(isLongPress(420, 20), false, "moved finger cancels long press");
eq(isLongPress(100, 0), false, "short hold is not a long press");

function fakeClock(): Clock & { fire(): void } {
  let now = 0;
  const timers: { at: number; fn: () => void }[] = [];
  return {
    now: () => now,
    setTimeout(fn, ms) {
      const timer = { at: now + ms, fn };
      timers.push(timer);
      return timer;
    },
    clearTimeout(handle) {
      const index = timers.indexOf(handle as { at: number; fn: () => void });
      if (index >= 0) timers.splice(index, 1);
    },
    fire() {
      now += 10_000;
      const due = timers.splice(0, timers.length);
      due.forEach((timer) => timer.fn());
    },
  };
}

const clock = fakeClock();
const toasts = createToasts(clock);
let seen = toasts.current();
toasts.subscribe((view) => {
  seen = view;
});
toasts.push({ message: "Run saved" });
eq(seen?.message, "Run saved", "toast shows at once");
let undone = false;
toasts.push({ message: "Schools closed from day 6", onAction: () => { undone = true; } });
eq(toasts.act(), true, "undo runs");
eq(undone, true, "undo callback");
eq(toasts.current(), null, "undo clears the toast");
toasts.push({ message: "Useful" });
clock.fire();
eq(toasts.current(), null, "toast leaves on its timer");

const css = readFileSync(new URL("../src/styles/motion.css", import.meta.url), "utf8");
const holo = readFileSync(new URL("../src/app/holo.css", import.meta.url), "utf8");
if (!css.includes("scale(0.96)") && !holo.includes("scale(0.96)")) failures.push("pressed scale missing");
if (!holo.includes("scale(0.96)")) failures.push("global press scale missing");
if (!css.includes("prefers-reduced-motion")) failures.push("reduced motion missing");
if (!css.includes("--motion-instant: 80ms")) failures.push("instant token missing");
if (holo.slice(holo.indexOf("Press:"), holo.indexOf("Tooltip")).includes("filter")) failures.push("press still animates filter");

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("interaction-check ok");
