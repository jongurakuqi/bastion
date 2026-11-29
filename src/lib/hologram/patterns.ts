/**
 * A thousand day-patterns for the people in the hologram.
 * Pattern 0 is the one asked for: walk slowly, stop for two people, stay a while
 * with a third, go home, and remain there for eight hours. The other 999 are the
 * same kind of day with different paces, meetings and stays. Built once, then read
 * from typed tables so the crowd loop does not allocate.
 */

export const PATTERN_COUNT = 1000;
export const MAX_STEPS = 6;

export const P_MEET = 1;
export const P_LINGER = 2;
export const P_DEST = 3;
export const P_HOMEWARD = 4;
export const P_HOME = 5;

export const stepCount = new Uint8Array(PATTERN_COUNT);
export const stepKind = new Uint8Array(PATTERN_COUNT * MAX_STEPS);
export const stepA = new Float32Array(PATTERN_COUNT * MAX_STEPS);
export const stepB = new Float32Array(PATTERN_COUNT * MAX_STEPS);
export const stepPace = new Float32Array(PATTERN_COUNT * MAX_STEPS);

type Step = { kind: number; a: number; b: number; pace: number };

function write(id: number, steps: Step[]) {
  stepCount[id] = steps.length;
  for (let s = 0; s < MAX_STEPS; s++) {
    const o = id * MAX_STEPS + s;
    const step = steps[s];
    if (!step) {
      stepKind[o] = 0;
      stepA[o] = 0;
      stepB[o] = 0;
      stepPace[o] = 1;
      continue;
    }
    stepKind[o] = step.kind;
    stepA[o] = step.a;
    stepB[o] = step.b;
    stepPace[o] = step.pace;
  }
}

function day(pace: number, meet: number, lingerSec: number, destHours: number, homeMeet: number, homeHours: number): Step[] {
  const steps: Step[] = [];
  // A count of zero is the walk out with no greeting.
  steps.push({ kind: P_MEET, a: meet, b: meet > 0 ? 6 + meet : 0, pace });
  if (lingerSec > 0) steps.push({ kind: P_LINGER, a: 1, b: lingerSec, pace: Math.min(1, pace + 0.05) });
  if (destHours > 0) steps.push({ kind: P_DEST, a: destHours, b: 0, pace: 1 });
  if (homeMeet > 0) steps.push({ kind: P_MEET, a: homeMeet, b: 5, pace: Math.min(1, pace + 0.1) });
  steps.push({ kind: P_HOMEWARD, a: 0, b: 0, pace: Math.min(1.1, pace + 0.15) });
  steps.push({ kind: P_HOME, a: homeHours, b: 0, pace: 1 });
  return steps;
}

function build() {
  // The requested day, kept as pattern 0 so it is never lost in the mix.
  write(0, [
    { kind: P_MEET, a: 2, b: 7, pace: 0.4 },
    { kind: P_LINGER, a: 1, b: 25, pace: 0.45 },
    { kind: P_HOMEWARD, a: 0, b: 0, pace: 0.5 },
    { kind: P_HOME, a: 8, b: 0, pace: 1 },
  ]);
  const seen = new Set<string>(["0.4|2|25|0|0|8"]);
  const paces = [0.35, 0.5, 0.7, 0.9, 1.15];
  const meets = [0, 1, 2, 3, 4];
  const lingers = [0, 12, 25, 45, 90];
  const dests = [0, 1, 3, 6, 8];
  const homeMeets = [0, 1, 2];
  const homes = [2, 4, 6, 8, 10, 12];
  let id = 1;
  for (const pace of paces) {
    for (const meet of meets) {
      for (const linger of lingers) {
        for (const dest of dests) {
          for (const back of homeMeets) {
            for (const home of homes) {
              if (id >= PATTERN_COUNT) return;
              const sig = `${pace}|${meet}|${linger}|${dest}|${back}|${home}`;
              if (seen.has(sig)) continue;
              seen.add(sig);
              write(id, day(pace, meet, linger, dest, back, home));
              id++;
            }
          }
        }
      }
    }
  }
  if (id !== PATTERN_COUNT) throw new Error(`expected ${PATTERN_COUNT} patterns, built ${id}`);
}

build();

/** One sentence for a pattern. Pattern 0 is the day that was specified. */
export function describePattern(id: number): string {
  const n = stepCount[id] ?? 0;
  if (id === 0) {
    return "Walks slowly, stops to meet two people, stays a while with a third, then goes home and stays for 8 hours.";
  }
  const bits: string[] = [];
  for (let s = 0; s < n; s++) {
    const o = id * MAX_STEPS + s;
    const kind = stepKind[o]!;
    const a = stepA[o]!;
    const b = stepB[o]!;
    const pace = stepPace[o]!;
    if (kind === P_MEET && a <= 0) bits.push(pace < 0.6 ? "walks out slowly" : "walks out");
    else if (kind === P_MEET) bits.push(`stops for ${a} ${a === 1 ? "person" : "people"}`);
    else if (kind === P_LINGER) bits.push(`stays ${Math.round(b)}s with the next person`);
    else if (kind === P_DEST) bits.push(`stays out for ${a}h`);
    else if (kind === P_HOMEWARD) bits.push("goes home");
    else if (kind === P_HOME) bits.push(`stays home for ${a}h`);
  }
  const line = bits.join(", ");
  return line.charAt(0).toUpperCase() + line.slice(1) + ".";
}

export function homeStep(id: number): number {
  const n = stepCount[id] ?? 0;
  for (let s = 0; s < n; s++) if (stepKind[id * MAX_STEPS + s] === P_HOME) return s;
  return 0;
}
