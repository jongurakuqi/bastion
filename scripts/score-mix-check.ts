/**
 * The bed stays alone when a run is calm, the storm joins a high steady outbreak,
 * and Critical Moment takes the front for the whole of an infection surge.
 */
import { EMPTY_SURGE, infectionShare, mixFor, stepSurge } from "../src/lib/audio/score.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};

const calm = mixFor(0);
check(calm.bed === 1 && calm.storm === 0 && calm.critical === 0, `calm mix ${JSON.stringify(calm)}`);

const below = mixFor(0.01);
check(below.storm === 0 && below.bed === 1 && below.critical === 0, `below the storm threshold ${JSON.stringify(below)}`);

const hot = mixFor(0.2);
check(hot.storm > 0.8 && hot.bed < 0.35 && hot.bed > 0 && hot.critical === 0, `hot mix ${JSON.stringify(hot)}`);
check(hot.bed + hot.storm <= 1.2, `tracks stacked too high ${hot.bed + hot.storm}`);

const surgeMix = mixFor(0.2, true);
check(surgeMix.critical === 1 && surgeMix.bed < 0.2 && surgeMix.storm < 0.15, `surge did not put Critical Moment in front ${JSON.stringify(surgeMix)}`);
check(surgeMix.bed + surgeMix.storm + surgeMix.critical <= 1.35, `surge stacked too high ${surgeMix.bed + surgeMix.storm + surgeMix.critical}`);

let mark = stepSurge(EMPTY_SURGE, 0.01, 0);
check(!mark.surging, "the first sample was treated as a surge");

mark = stepSurge(mark, 0.012, 0.4);
check(!mark.surging && mark.day === 0, "a short step closed the window early");

mark = stepSurge(mark, 0.02, 1);
check(mark.surging, "a doubling across a day was not a surge");

const held = stepSurge(mark, 0.021, 1.4);
check(held.surging && held.day === 1, "the theme dropped before the surge window ended");

const still = stepSurge(mark, 0.0205, 2);
check(still.surging, "a surge that is still climbing let the theme go");

const over = stepSurge(mark, 0.02, 2);
check(!over.surging, "a flat day stayed in the surge");

const falling = stepSurge(mark, 0.015, 2);
check(!falling.surging, "a falling day stayed in the surge");

const early = stepSurge(stepSurge(EMPTY_SURGE, 0.001, 0), 0.0013, 1);
check(early.surging, "an early 30 percent day was not a surge");

const tiny = stepSurge(stepSurge(EMPTY_SURGE, 0.0001, 0), 0.0002, 1);
check(!tiny.surging, "a handful of cases was treated as a surge");

const reset = stepSurge(mark, 0, 0);
check(!reset.surging && reset.day === 0, "rewinding the clock kept the old surge");

check(infectionShare(0, 0) === 0, "empty population produced a share");
check(infectionShare(25, 100) === 0.25, `share ${infectionShare(25, 100)}`);
check(infectionShare(-1, 100) === 0, "negative infectious produced a share");

console.log(JSON.stringify({ ok: failures.length === 0, failures }));
process.exit(failures.length === 0 ? 0 : 1);
