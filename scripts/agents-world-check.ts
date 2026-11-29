import { LINK_TABLE, assertLinkTable, stepWorld, type WorldLink } from "../src/lib/agents/links.ts";
import {
  DERIVED_BASE,
  INPUT_KEYS,
  createWorld,
  isDerivedKey,
  readWorld,
  setInput,
  type InputKey,
  type SharedWorld,
} from "../src/lib/agents/world.ts";

const failures: string[] = [];

function near(a: number, b: number, tol = 1e-6): boolean {
  return Math.abs(a - b) <= tol;
}

function zeroInputs(world: SharedWorld) {
  for (const key of INPUT_KEYS) setInput(world, key, 0);
}

function run(days: number, world: SharedWorld, rows?: readonly WorldLink[]) {
  for (let i = 0; i < days; i++) stepWorld(world, 1, rows);
}

failures.push(...assertLinkTable());

const applied = LINK_TABLE.filter((row) => row.status === "applied");
const declared = LINK_TABLE.filter((row) => row.status === "declared");
if (applied.length < 20) failures.push(`expected at least 20 applied links, got ${applied.length}`);
if (declared.length < 6) failures.push(`expected the booked links, got ${declared.length}`);

// A derived channel cannot be written as an input.
{
  const world = createWorld();
  let threw = false;
  try {
    setInput(world, "fear" as InputKey, 1);
  } catch {
    threw = true;
  }
  if (!threw) failures.push("setInput accepted a derived key");
}

// Infection does not move fear until the delay has elapsed.
{
  const world = createWorld();
  zeroInputs(world);
  setInput(world, "infection", 1);
  const before = readWorld(world, "fear");
  run(1, world);
  if (!near(readWorld(world, "fear"), before) || !near(before, DERIVED_BASE.fear)) {
    failures.push(`fear moved before the 2 day delay: ${readWorld(world, "fear")}`);
  }
  run(2, world);
  if (readWorld(world, "fear") < 0.5) failures.push(`fear did not follow infection: ${readWorld(world, "fear")}`);
  if (readWorld(world, "knownInfection") > 0.01) failures.push("known infection arrived before its 3 day delay");
  run(2, world);
  if (readWorld(world, "knownInfection") < 0.9) {
    failures.push(`known infection did not catch up: ${readWorld(world, "knownInfection")}`);
  }
}

// Switch each applied link off. The effect must change. A link that does nothing fails.
function driver(row: WorldLink): InputKey | null {
  const seen = new Set<string>();
  let cause: WorldLink["cause"] = row.cause;
  while (isDerivedKey(cause)) {
    if (seen.has(cause)) return null;
    seen.add(cause);
    const upstream = applied.find((item) => item.effect === cause && item.id !== row.id);
    if (!upstream) return null;
    cause = upstream.cause;
  }
  return cause;
}

for (const row of applied) {
  const input = driver(row);
  if (!input) {
    failures.push(`${row.id} has no input to drive it`);
    continue;
  }
  const days = 8;
  const muted = applied.map((item) => (item.id === row.id ? { ...item, strength: 0, decay: 0 } : item));
  const plain = createWorld();
  const cut = createWorld();
  zeroInputs(plain);
  zeroInputs(cut);
  setInput(plain, input, 1);
  setInput(cut, input, 1);
  run(days, plain);
  run(days, cut, muted);
  if (near(readWorld(plain, row.effect), readWorld(cut, row.effect), 0.01)) {
    failures.push(`${row.id} has no measurable effect (${readWorld(plain, row.effect).toFixed(3)})`);
  }
}

// Fatigue ramps. It does not jump to 1 on the first day, and it fades when the order is lifted.
{
  const world = createWorld();
  zeroInputs(world);
  setInput(world, "distancing", 1);
  run(1, world);
  const day1 = readWorld(world, "fatigue");
  if (day1 <= 0 || day1 > 0.12) failures.push(`fatigue jumped: ${day1}`);
  run(14, world);
  const later = readWorld(world, "fatigue");
  if (later < 0.4) failures.push(`fatigue did not build: ${later}`);
  setInput(world, "distancing", 0);
  run(10, world);
  if (readWorld(world, "fatigue") >= later) failures.push("fatigue did not fade");
}

// Same seed, same steps, same world. No random draw in this step.
{
  const a = createWorld(7);
  const b = createWorld(7);
  zeroInputs(a);
  zeroInputs(b);
  setInput(a, "infection", 0.4);
  setInput(b, "infection", 0.4);
  setInput(a, "heat", 0.8);
  setInput(b, "heat", 0.8);
  run(6, a);
  run(6, b);
  if (JSON.stringify(a) !== JSON.stringify(b)) failures.push("same seed diverged");
}

const report = {
  ok: failures.length === 0,
  failures,
  applied: applied.length,
  declared: declared.length,
  links: LINK_TABLE.length,
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
