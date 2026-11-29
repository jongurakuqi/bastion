import { createWorld, readWorld, setInput } from "../src/lib/agents/world.ts";
import { stepWorld } from "../src/lib/agents/links.ts";
import type { Agent } from "../src/lib/agents/model.ts";
import {
  ACTIVITIES,
  ACTIVITY_DEFS,
  availability,
  decide,
  needsAt,
  riseNeeds,
  satisfy,
  scoreActivities,
  type Needs,
} from "../src/lib/agents/utility.ts";

const failures: string[] = [];

function person(over: Partial<Agent> = {}): Agent {
  return {
    id: 1,
    age: "adult",
    householdId: 1,
    householdSize: 2,
    occupation: "office",
    home: { lat: 48.14, lng: 11.58 },
    work: { lat: 48.15, lng: 11.57 },
    income: "mid",
    health: "none",
    vax: "none",
    trust: 0.6,
    risk: 0.4,
    sources: ["official"],
    contacts: { household: 1, workplace: 4, friends: 2, neighbours: 2 },
    mobility: "transit",
    infection: "susceptible",
    stateDays: 1,
    ...over,
  };
}

function clock(hour: number, weekday = 2) {
  return { hour, weekday };
}

if (ACTIVITY_DEFS.length < 20) failures.push(`expected at least 20 activities, got ${ACTIVITY_DEFS.length}`);
if (new Set(ACTIVITIES).size !== ACTIVITY_DEFS.length) failures.push("activity ids are not unique");
for (const row of ACTIVITY_DEFS) {
  if (row.duration[0] <= 0 || row.duration[1] < row.duration[0]) failures.push(`${row.id} duration`);
  if (!(row.contact >= 0 && row.contact <= 1)) failures.push(`${row.id} contact`);
  if (!row.place || !row.transport) failures.push(`${row.id} place or transport`);
  if (row.serves.length === 0) failures.push(`${row.id} serves nothing`);
}

const calm = createWorld(4);
const office = person();
const night = person({ id: 2, occupation: "night", income: "low" });

if (availability("shop", office, clock(3), calm) !== 0) failures.push("shop is open at 03:00");
if (availability("shop", night, clock(3), calm) !== 0) failures.push("night worker can shop at 03:00");
if (decide(office, needsAt(office, 3, calm), calm, clock(3)).activity !== "sleep") {
  failures.push(`office at 03:00 chose ${decide(office, needsAt(office, 3, calm), calm, clock(3)).activity}`);
}
if (decide(night, needsAt(night, 3, calm), calm, clock(3)).activity !== "workShift") {
  failures.push(`night shift at 03:00 chose ${decide(night, needsAt(night, 3, calm), calm, clock(3)).activity}`);
}

const labourer = person({ id: 8, occupation: "labourer", income: "low", trust: 0.4, risk: 0.7 });
const labourChoice = decide(labourer, needsAt(labourer, 10, calm), calm, clock(10));
if (labourChoice.activity !== "workOnsite") failures.push(`labourer at 10:00 chose ${labourChoice.activity}`);

const remote = decide(office, needsAt(office, 10, calm), calm, clock(10));
if (remote.activity !== "workOnsite" && remote.activity !== "workRemote") {
  failures.push(`office at 10:00 chose ${remote.activity}`);
}

const ill = person({ id: 9, infection: "severe", occupation: "office" });
const illChoice = decide(ill, needsAt(ill, 11, calm), calm, clock(11));
if (illChoice.activity !== "medical" && illChoice.activity !== "stayHome") {
  failures.push(`severe at 11:00 chose ${illChoice.activity}`);
}

const dead = decide(person({ infection: "dead" }), needsAt(office, 10, calm), calm, clock(10));
if (dead.activity !== "stayHome" || !dead.why.includes("died")) failures.push("dead agent still travels");

const student = person({ id: 12, age: "teen", occupation: "student", income: "low", trust: 0.92 });
const openSchool = decide(student, needsAt(student, 10, calm), calm, clock(10));
if (openSchool.activity !== "school") failures.push(`student chose ${openSchool.activity} while school is open`);

const shut = createWorld(4);
setInput(shut, "schoolClosed", 1);
if (availability("school", student, clock(10), shut) > 0.2) {
  failures.push(`trusting student still finds school open (${availability("school", student, clock(10), shut).toFixed(2)})`);
}
const skeptic = person({ id: 13, age: "teen", occupation: "student", trust: 0.05, risk: 0.8 });
if (availability("school", skeptic, clock(10), shut) < 0.45) {
  failures.push(`low-trust student was locked out of school (${availability("school", skeptic, clock(10), shut).toFixed(2)})`);
}
const skepticChoice = decide(skeptic, needsAt(skeptic, 10, shut), shut, clock(10));
if (skepticChoice.activity !== "school") failures.push(`low-trust student chose ${skepticChoice.activity} under closure`);

const scared = createWorld(4);
setInput(scared, "infection", 1);
setInput(scared, "hospitalLoad", 0.8);
for (let day = 0; day < 6; day++) stepWorld(scared, 1);
const officeScared = decide(office, needsAt(office, 11, scared), scared, clock(11));
if (officeScared.activity === "workOnsite" || officeScared.activity === "commute") {
  failures.push(`scared office worker still went in: ${officeScared.activity} (fear ${readWorld(scared, "fear").toFixed(2)})`);
}
const labourScared = decide(labourer, needsAt(labourer, 11, scared), scared, clock(11));
if (labourScared.activity !== "workOnsite" && labourScared.activity !== "commute") {
  failures.push(`scared labourer stayed off the job: ${labourScared.activity}`);
}

const seen = new Set<string>();
for (let id = 1; id <= 40; id++) {
  const agent = person({ id, risk: 0.2 + (id % 5) * 0.15 });
  seen.add(decide(agent, needsAt(agent, 12, calm), calm, clock(12)).activity);
}
if (seen.size < 2) failures.push(`40 office workers moved in lockstep: ${[...seen].join(",")}`);

const once = decide(office, needsAt(office, 15, calm), calm, clock(15));
const twice = decide(office, needsAt(office, 15, calm), calm, clock(15));
if (JSON.stringify(once) !== JSON.stringify(twice)) failures.push("same seed drifted");

const rose = riseNeeds(
  { sleep: 0.1, food: 0.1, income: 0.1, social: 0.1, care: 0.1, health: 0.1, safety: 0.1 },
  8,
  office,
);
if (!(rose.sleep > 0.1 && rose.food > 0.1 && rose.sleep <= 1)) failures.push("needs did not rise");
const slept = satisfy(rose, "sleep", 8);
if (!(slept.sleep < rose.sleep)) failures.push("sleep did not relieve rest");
const capped = riseNeeds(rose, 200, office);
for (const key of Object.keys(capped) as (keyof Needs)[]) {
  if (capped[key] < 0 || capped[key] > 1) failures.push(`need ${key} left 0-1`);
}

for (let hour = 0; hour < 24; hour++) {
  for (const row of scoreActivities(office, needsAt(office, hour, calm), calm, clock(hour))) {
    if (!Number.isFinite(row.score)) failures.push(`non finite score ${row.id} at ${hour}`);
  }
}

const child = person({ age: "child", occupation: "child", income: "low" });
if (decide(child, needsAt(child, 3, calm), calm, clock(3)).activity !== "sleep") failures.push("child is not asleep at 03:00");
if (decide(child, needsAt(child, 10, calm), calm, clock(10)).activity !== "stayHome") {
  failures.push(`healthy child at 10:00 chose ${decide(child, needsAt(child, 10, calm), calm, clock(10)).activity}`);
}
if (availability("shop", child, clock(15), calm) !== 0) failures.push("child can shop alone");

const report = {
  ok: failures.length === 0,
  failures,
  activities: ACTIVITY_DEFS.length,
  officeAt10: remote.activity,
  nightAt3: decide(night, needsAt(night, 3, calm), calm, clock(3)).activity,
  spread: [...seen],
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
