import { PEOPLE_PER_DOT, BANDS } from "../src/lib/camera/rig.ts";
import { allocateDots, bucketTotal, emptyBuckets, mergeBuckets, represent, splitBuckets, type Buckets } from "../src/lib/population/counts.ts";
import { KIND_ROAD, flowFrac, illnessTotal, stepPopulation, type PopState } from "../src/lib/population/motion.ts";

const failures: string[] = [];

function checkCountry(name: string, people: number) {
  for (const band of BANDS) {
    const n = PEOPLE_PER_DOT[band];
    const { dots, represented } = represent(people, n);
    const err = Math.abs(represented - people) / people;
    // A band whose dot is larger than the country cannot resolve it. Everywhere
    // else the represented total stays inside 2 percent.
    if (people >= n * 50 && err > 0.02) failures.push(`${name} ${band} err ${(err * 100).toFixed(2)}% dots ${dots}`);
  }
}

checkCountry("India", 1_366_417_754);
checkCountry("China", 1_397_715_000);
checkCountry("United States", 328_239_523);
checkCountry("Nigeria", 200_963_599);
checkCountry("United Kingdom", 66_834_405);
checkCountry("Singapore", 5_703_569);

// Splitting a cell and merging it back does not create or destroy people,
// and the infection buckets travel with the split.
const parent: Buckets = { neutral: 10000, light: 800, serious: 200, recovered: 400, dead: 17 };
const parts = splitBuckets(parent, [1, 2, 0, 3]);
const back = mergeBuckets(parts);
for (const key of ["neutral", "light", "serious", "recovered", "dead"] as const) {
  if (back[key] !== parent[key]) failures.push(`bucket ${key} ${back[key]} != ${parent[key]}`);
}
if (bucketTotal(back) !== bucketTotal(parent)) failures.push("total drifted");
if (parts[2]!.neutral !== 0) failures.push("zero weight received people");

// Dots allocated across a country sum to the country's dot count at every band.
const cells = [5_000_000, 800_000, 120_000, 40_000, 2_000, 50];
const people = cells.reduce((a, b) => a + b, 0);
for (const band of BANDS) {
  const n = PEOPLE_PER_DOT[band];
  const { dots } = represent(people, n);
  const got = allocateDots(cells, dots);
  const sum = got.reduce((a, b) => a + b, 0);
  if (sum !== dots) failures.push(`allocate ${band} ${sum} != ${dots}`);
  const represented = sum * (n <= 1 ? 1 : n);
  const err = Math.abs(represented - people) / people;
  if (people >= n * 50 && err > 0.02) failures.push(`cells ${band} ${(err * 100).toFixed(2)}%`);
}

void emptyBuckets;

const morning = { hour: 8, weekend: false, schoolClosed: false, severity: 0, mobility: 1 };
const night = flowFrac({ ...morning, hour: 3 }, false, true, KIND_ROAD, 0, 0);
const day = flowFrac(morning, false, true, KIND_ROAD, 0, 0);
if (!(day.ab > night.ab * 3)) failures.push("morning commute is not stronger than night");
const shut = flowFrac({ ...morning, schoolClosed: true }, false, true, KIND_ROAD, 0, 0);
if (!(day.ab > shut.ab)) failures.push("closing schools did not cut the morning flow");
const avoided = flowFrac({ ...morning, severity: 0.9 }, false, true, KIND_ROAD, 0.2, 0);
if (!(day.ab > avoided.ab * 2)) failures.push("high incidence did not cut travel");

function stocks(light: number[], serious: number[], work: number[]): PopState {
  return {
    pop: Float32Array.from([1000, 1000, 1000]),
    light: Float32Array.from(light),
    serious: Float32Array.from(serious),
    recovered: new Float32Array(3),
    dead: new Float32Array(3),
    work: Uint8Array.from(work),
  };
}
const ill = stocks([0, 0, 0], [80, 0, 0], [0, 1, 0]);
const hop = Int32Array.from([0, 1, KIND_ROAD, 1000]);
for (let i = 0; i < 12; i++) stepPopulation(ill, hop, morning);
if (ill.serious[1] !== 0 || ill.serious[0] !== 80) failures.push("serious illness travelled");

const trip = stocks([400, 0, 0], [0, 0, 0], [0, 1, 0]);
const before = illnessTotal(trip);
for (let i = 0; i < 16; i++) stepPopulation(trip, hop, morning);
if (!(trip.light[1]! > 20)) failures.push("light illness did not arrive with the commute");
if (trip.light[2] !== 0) failures.push("infection appeared without an arriving person");
if (Math.abs(illnessTotal(trip) - before) > 0.01) failures.push("movement created or destroyed infection");

console.log(JSON.stringify({ ok: failures.length === 0, failures }, null, 2));
if (failures.length) process.exit(1);
