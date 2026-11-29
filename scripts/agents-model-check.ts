import {
  HOUSEHOLD_SIZES,
  INFECTION_STATES,
  INFO_SOURCES,
  agentAt,
  countsEqual,
  createDot,
  dotProblems,
  householdAt,
  mergeDots,
  splitDot,
  type Agent,
} from "../src/lib/agents/model.ts";

const failures: string[] = [];

function agentOk(agent: Agent, people: number): string[] {
  const bad: string[] = [];
  if (!Number.isInteger(agent.id) || agent.id < 0 || agent.id >= people) bad.push("id");
  if (!(agent.trust > 0 && agent.trust < 1)) bad.push("trust");
  if (!(agent.risk > 0 && agent.risk < 1)) bad.push("risk");
  if (!Number.isFinite(agent.home.lat) || !Number.isFinite(agent.home.lng)) bad.push("home");
  if (!Number.isFinite(agent.work.lat) || !Number.isFinite(agent.work.lng)) bad.push("work");
  if (!INFECTION_STATES.includes(agent.infection)) bad.push("infection");
  if (!Number.isInteger(agent.stateDays) || agent.stateDays < 0 || agent.stateDays > 14) bad.push("timer");
  if (agent.householdSize < 1 || agent.householdSize > 6) bad.push("household size");
  if (agent.contacts.household !== agent.householdSize - 1) bad.push("household contacts");
  if (!Array.isArray(agent.sources)) bad.push("sources");
  for (const source of agent.sources) if (!INFO_SOURCES.includes(source)) bad.push("source name");
  return bad;
}

const dot = createDot(10_000, 11, 0.2);
failures.push(...dotProblems(dot).map((item) => `dot ${item}`));

const infected =
  dot.infection.exposed + dot.infection.infectious + dot.infection.severe + dot.infection.recovered + dot.infection.dead;
if (infected + dot.infection.susceptible !== 10_000) failures.push("infection total");
if (Math.abs(infected / 10_000 - 0.2) > 0.002) failures.push(`infection share ${infected}`);

for (const take of [0, 1, 3700, 9999, 10_000]) {
  const [left, right] = splitDot(dot, take);
  failures.push(...dotProblems(left).map((item) => `left ${take} ${item}`));
  failures.push(...dotProblems(right).map((item) => `right ${take} ${item}`));
  if (left.people + right.people !== dot.people) failures.push(`people ${take}`);
  const back = mergeDots(left, right);
  if (!countsEqual(back, dot)) failures.push(`merge lost counts at ${take}`);
  const backInfected =
    back.infection.exposed +
    back.infection.infectious +
    back.infection.severe +
    back.infection.recovered +
    back.infection.dead;
  if (backInfected !== infected) failures.push(`infection not conserved at ${take}`);
}

let start = 0;
for (const key of HOUSEHOLD_SIZES) {
  if (key === "4") break;
  start += dot.householdSize[key];
}
const houseA = householdAt(dot, start);
const houseB = householdAt(dot, start + 1);
if (houseA.size !== 4 || houseB.size !== 4 || houseA.id !== houseB.id) failures.push("household group");
if (householdAt(dot, start + 4).id === houseA.id) failures.push("household ran into the next group");

for (let index = 0; index < 400; index++) {
  const agent = agentAt(dot, index);
  const jobOk =
    (agent.age !== "child" || agent.occupation === "child") &&
    (agent.age !== "teen" || agent.occupation === "student") &&
    (agent.age !== "elder" || agent.occupation === "retiree" || agent.occupation === "caregiver") &&
    (agent.age === "young" || agent.age === "adult" || agent.health !== "pregnant");
  if (!jobOk) failures.push(`age and role clash at ${index}: ${agent.age} ${agent.occupation} ${agent.health}`);
}

const person = agentAt(dot, 40);
failures.push(...agentOk(person, dot.people).map((item) => `agent ${item}`));
if (JSON.stringify(agentAt(dot, 40)) !== JSON.stringify(person)) failures.push("same index drifted");

const otherSeed = createDot(10_000, 99, 0.2);
if (!countsEqual(otherSeed, dot)) failures.push("seed changed the mix");
if (agentAt(otherSeed, 40).home.lat === person.home.lat && agentAt(otherSeed, 40).home.lng === person.home.lng) {
  failures.push("seed did not move the person");
}

const calm = createDot(10_000, 11, 0);
if (calm.infection.susceptible !== 10_000) failures.push("calm dot is not all susceptible");

const empty = createDot(0, 1, 0);
failures.push(...dotProblems(empty).map((item) => `empty ${item}`));
let threw = false;
try {
  agentAt(empty, 0);
} catch {
  threw = true;
}
if (!threw) failures.push("empty dot should refuse a person");

const report = { ok: failures.length === 0, failures, people: dot.people, infected };
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
