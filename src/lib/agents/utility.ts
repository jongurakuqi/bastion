/**
 * Needs-driven choice of one activity.
 * Reads the shared world and the agent's own traits. The chosen activity
 * and the needs that produced it are returned. Nothing is stored on the side.
 * Opening hours are drill rules, not a business directory.
 */

import type { Agent, MobilityMode } from "./model";
import { readWorld, type SharedWorld } from "./world";

export const NEEDS = ["sleep", "food", "income", "social", "care", "health", "safety"] as const;
export type Need = (typeof NEEDS)[number];
export type Needs = Record<Need, number>;

export const ACTIVITIES = [
  "sleep",
  "commute",
  "workOnsite",
  "workRemote",
  "workShift",
  "school",
  "shop",
  "eatOut",
  "visitFamily",
  "worship",
  "sport",
  "leisure",
  "medical",
  "careRelative",
  "errands",
  "travel",
  "stayHome",
  "evacuate",
  "queue",
  "protest",
  "volunteer",
] as const;

export type ActivityId = (typeof ACTIVITIES)[number];

export const PLACE_TYPES = ["home", "work", "school", "shop", "clinic", "worship", "outdoors", "far"] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export type Clock = { hour: number; weekday: number };

export type ActivityDef = {
  id: ActivityId;
  label: string;
  place: PlaceType;
  /** Hours the block usually lasts, low then high. */
  duration: [number, number];
  /** How many people are met, and how close, on a 0 to 1 scale. */
  contact: number;
  transport: MobilityMode;
  serves: readonly Need[];
  /** Exposure of the place. 0 is alone at home, 1 is a dense indoor crowd. */
  exposure: number;
  /** Money the block costs. 0 is free. */
  cost: number;
};

export const ACTIVITY_DEFS: readonly ActivityDef[] = [
  { id: "sleep", label: "Sleep", place: "home", duration: [6, 9], contact: 0.05, transport: "none", serves: ["sleep"], exposure: 0.02, cost: 0 },
  { id: "commute", label: "Commute", place: "work", duration: [0.4, 1.2], contact: 0.45, transport: "transit", serves: ["income"], exposure: 0.55, cost: 0.15 },
  { id: "workOnsite", label: "Work on site", place: "work", duration: [6, 9], contact: 0.6, transport: "transit", serves: ["income"], exposure: 0.62, cost: 0.05 },
  { id: "workRemote", label: "Work from home", place: "home", duration: [6, 9], contact: 0.08, transport: "none", serves: ["income"], exposure: 0.05, cost: 0 },
  { id: "workShift", label: "Night shift", place: "work", duration: [8, 12], contact: 0.55, transport: "car", serves: ["income"], exposure: 0.5, cost: 0.05 },
  { id: "school", label: "School", place: "school", duration: [5, 7], contact: 0.75, transport: "walk", serves: ["social"], exposure: 0.7, cost: 0.05 },
  { id: "shop", label: "Shop", place: "shop", duration: [0.4, 1.5], contact: 0.4, transport: "walk", serves: ["food"], exposure: 0.48, cost: 0.35 },
  { id: "eatOut", label: "Eat out", place: "shop", duration: [0.6, 1.5], contact: 0.55, transport: "walk", serves: ["food", "social"], exposure: 0.58, cost: 0.55 },
  { id: "visitFamily", label: "Visit family", place: "far", duration: [2, 6], contact: 0.5, transport: "car", serves: ["social", "care"], exposure: 0.35, cost: 0.25 },
  { id: "worship", label: "Worship", place: "worship", duration: [1, 2], contact: 0.65, transport: "walk", serves: ["social"], exposure: 0.6, cost: 0.05 },
  { id: "sport", label: "Sport", place: "outdoors", duration: [1, 2], contact: 0.45, transport: "walk", serves: ["health", "social"], exposure: 0.3, cost: 0.1 },
  { id: "leisure", label: "Leisure", place: "outdoors", duration: [1, 3], contact: 0.35, transport: "walk", serves: ["social"], exposure: 0.28, cost: 0.2 },
  { id: "medical", label: "Medical visit", place: "clinic", duration: [0.5, 3], contact: 0.35, transport: "car", serves: ["health"], exposure: 0.4, cost: 0.3 },
  { id: "careRelative", label: "Care for a relative", place: "home", duration: [1, 4], contact: 0.4, transport: "none", serves: ["care"], exposure: 0.2, cost: 0 },
  { id: "errands", label: "Errands", place: "shop", duration: [0.5, 2], contact: 0.3, transport: "walk", serves: ["food"], exposure: 0.32, cost: 0.2 },
  { id: "travel", label: "Travel", place: "far", duration: [4, 12], contact: 0.4, transport: "car", serves: ["social"], exposure: 0.45, cost: 0.7 },
  { id: "stayHome", label: "Stay home", place: "home", duration: [1, 8], contact: 0.15, transport: "none", serves: ["safety", "care"], exposure: 0.05, cost: 0 },
  { id: "evacuate", label: "Evacuate", place: "far", duration: [4, 24], contact: 0.25, transport: "car", serves: ["safety"], exposure: 0.2, cost: 0.6 },
  { id: "queue", label: "Queue for a vaccine or test", place: "clinic", duration: [0.5, 3], contact: 0.5, transport: "walk", serves: ["health", "safety"], exposure: 0.45, cost: 0.05 },
  { id: "protest", label: "Protest", place: "outdoors", duration: [1, 4], contact: 0.8, transport: "walk", serves: ["social"], exposure: 0.75, cost: 0.05 },
  { id: "volunteer", label: "Volunteer", place: "work", duration: [2, 5], contact: 0.5, transport: "walk", serves: ["social", "care"], exposure: 0.4, cost: 0.05 },
];

const BY_ID = new Map(ACTIVITY_DEFS.map((row) => [row.id, row]));

export function activityDef(id: ActivityId): ActivityDef {
  const row = BY_ID.get(id);
  if (!row) throw new Error(`unknown activity ${id}`);
  return row;
}

const NEED_LABEL: Record<Need, string> = {
  sleep: "Rest",
  food: "Food",
  income: "Wages",
  social: "Company",
  care: "Care for the household",
  health: "Health",
  safety: "Safety",
};

const RISE_PER_HOUR: Record<Need, number> = {
  sleep: 0.045,
  food: 0.05,
  income: 0.012,
  social: 0.02,
  care: 0.015,
  health: 0.008,
  safety: 0.01,
};

const REMOTE_JOBS = new Set(["office"]);
const SHIFT_JOBS = new Set(["night", "nurse"]);
const ONSITE_JOBS = new Set(["office", "driver", "shop", "farmer", "labourer", "caregiver", "border"]);
const DAY_JOBS = new Set(["office", "driver", "shop", "farmer", "labourer", "caregiver", "border", "teacher", "nurse"]);

export type Scored = { id: ActivityId; score: number; availability: number };

export type Decision = {
  activity: ActivityId;
  label: string;
  score: number;
  availability: number;
  topNeeds: { need: Need; label: string; value: number }[];
  why: string;
};

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function hourOf(hour: number): number {
  return ((Math.floor(hour) % 24) + 24) % 24;
}

function between(hour: number, start: number, end: number): boolean {
  const h = hourOf(hour);
  if (start === end) return true;
  if (start < end) return h >= start && h < end;
  return h >= start || h < end;
}

function weekday(clock: Clock): boolean {
  return clock.weekday >= 0 && clock.weekday <= 4;
}

function weekend(clock: Clock): boolean {
  return clock.weekday >= 5;
}

function hashUnit(seed: number, id: number, salt: number): number {
  let x = Math.imul(seed ^ salt, 0x9e3779b1) ^ Math.imul(id + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

/** Needs climb while they are unmet. Values stay on a 0 to 1 scale. */
export function riseNeeds(needs: Needs, hours: number, agent?: Pick<Agent, "householdSize" | "infection">): Needs {
  const span = Math.max(0, hours);
  const careBoost = agent && agent.householdSize >= 3 ? 1.6 : 1;
  const healthBoost = agent && (agent.infection === "infectious" || agent.infection === "severe") ? 2.2 : 1;
  const next = { ...needs };
  for (const need of NEEDS) {
    let rate = RISE_PER_HOUR[need];
    if (need === "care") rate *= careBoost;
    if (need === "health") rate *= healthBoost;
    next[need] = clamp01(needs[need] + rate * span);
  }
  return next;
}

/** Doing the activity wears down the needs it serves. */
export function satisfy(needs: Needs, id: ActivityId, hours: number): Needs {
  const row = activityDef(id);
  const span = Math.max(0, hours);
  const next = { ...needs };
  for (const need of row.serves) next[need] = clamp01(needs[need] - 0.12 * span);
  return next;
}

/** A readable need mix for one hour. This is the state a decision reads. */
export function needsAt(agent: Agent, hour: number, world: SharedWorld): Needs {
  const h = hourOf(hour);
  const nightShift = agent.occupation === "night";
  const sleep = nightShift ? (h >= 9 && h <= 16 ? 0.84 : 0.12) : h < 6 || h >= 22 ? 0.84 : h < 8 ? 0.4 : 0.16;
  const food = (h >= 11 && h <= 14) || (h >= 18 && h <= 21) ? 0.72 : 0.26;
  const earns = DAY_JOBS.has(agent.occupation) || nightShift;
  const income = !earns ? 0.06 : agent.income === "low" || agent.occupation === "labourer" ? 0.88 : 0.5;
  const social = agent.contacts.friends >= 4 ? 0.42 : 0.2;
  const care = agent.householdSize >= 3 ? 0.58 : 0.1;
  const health =
    agent.infection === "severe" ? 0.96 : agent.infection === "infectious" ? 0.64 : agent.infection === "exposed" ? 0.28 : agent.health === "none" ? 0.1 : 0.34;
  const safety = clamp01(0.06 + readWorld(world, "knownInfection") * 0.75 + readWorld(world, "fear") * 0.35);
  return { sleep, food, income, social, care, health, safety };
}

function obey(world: SharedWorld, trust: number): number {
  return clamp01(readWorld(world, "compliance") * (0.25 + 0.75 * trust));
}

/** 0 when the block is closed or this person cannot do it. 1 when it is fully open. */
export function availability(id: ActivityId, agent: Agent, clock: Clock, world: SharedWorld): number {
  if (agent.infection === "dead") return id === "stayHome" ? 1 : 0;
  const h = hourOf(clock.hour);
  const trust = agent.trust;
  const closed = obey(world, trust);
  const severe = agent.infection === "severe";
  const child = agent.age === "child";

  const open = ((): number => {
    switch (id) {
      case "sleep":
        if (agent.occupation === "night") return between(h, 8, 17) ? 1 : 0.15;
        return between(h, 21, 7) ? 1 : 0.2;
      case "commute":
        if (agent.occupation === "night") return between(h, 19, 23) || between(h, 5, 8) ? 1 : 0;
        if (!DAY_JOBS.has(agent.occupation) || !weekday(clock)) return 0;
        return between(h, 7, 10) || between(h, 16, 19) ? 1 : 0;
      case "workOnsite":
        if (!ONSITE_JOBS.has(agent.occupation) || !weekday(clock)) return 0;
        return between(h, 8, 18) ? 1 : 0;
      case "workRemote": {
        if (!REMOTE_JOBS.has(agent.occupation) || !weekday(clock) || !between(h, 8, 18)) return 0;
        const wantsHome = Math.max(readWorld(world, "fear"), readWorld(world, "knownInfection"), readWorld(world, "compliance") * 0.35);
        return clamp01(0.2 + 0.8 * wantsHome);
      }
      case "workShift":
        if (!SHIFT_JOBS.has(agent.occupation)) return 0;
        if (agent.occupation === "nurse") return between(h, 6, 15) || between(h, 20, 7) ? 1 : 0;
        return between(h, 20, 7) ? 1 : 0;
      case "school": {
        const goes = agent.occupation === "student" || agent.occupation === "teacher" || agent.age === "teen";
        if (!goes || !weekday(clock) || !between(h, 8, 15)) return 0;
        const shut = readWorld(world, "schoolClosed");
        const personal = shut * (trust * 0.85 + readWorld(world, "compliance") * 0.15);
        return clamp01(1 - personal);
      }
      case "shop":
        return between(h, 8, 20) ? 1 : 0;
      case "eatOut":
        return between(h, 11, 15) || between(h, 18, 22) ? 1 : 0;
      case "visitFamily":
        if (weekend(clock) && between(h, 10, 19)) return 1;
        return between(h, 17, 21) ? 0.7 : 0;
      case "worship":
        return clock.weekday === 6 && between(h, 9, 13) ? 1 : 0;
      case "sport":
        return between(h, 6, 9) || between(h, 17, 21) ? 1 : 0;
      case "leisure":
        return between(h, 17, 22) ? 1 : 0;
      case "medical":
        if (severe || agent.infection === "infectious") return 1;
        if ((agent.age === "child" || agent.age === "teen") && agent.health === "none" && agent.infection === "susceptible") return 0;
        return between(h, 8, 18) ? 1 : 0;
      case "careRelative":
        if (agent.householdSize < 2) return 0;
        return between(h, 7, 21) ? 1 : 0.35;
      case "errands":
        return between(h, 9, 18) ? 1 : 0;
      case "travel": {
        if (!between(h, 7, 19)) return 0;
        const blocked = readWorld(world, "travelLimit") * (0.3 + 0.7 * trust);
        return clamp01(1 - blocked);
      }
      case "stayHome":
        return 1;
      case "evacuate":
        return readWorld(world, "fear") >= 0.8 && readWorld(world, "knownHospital") >= 0.6 ? 1 : 0;
      case "queue": {
        if (agent.vax === "full" && agent.infection === "susceptible") return 0.25;
        if (!weekday(clock) || !between(h, 8, 16)) return 0;
        const rumour = readWorld(world, "rumour");
        return clamp01(1 - rumour * (1 - trust));
      }
      case "protest":
        if (trust > 0.45) return 0;
        return weekend(clock) && between(h, 12, 18) ? 1 : 0;
      case "volunteer":
        return weekday(clock) && between(h, 10, 16) ? 0.55 : 0;
      default:
        return 0;
    }
  })();

  let gate = open;
  if (child) {
    const allowed = id === "sleep" || id === "stayHome" || id === "school" || id === "medical" || id === "visitFamily" || id === "leisure";
    if (!allowed) gate = 0;
  }
  const mustEarn =
    DAY_JOBS.has(agent.occupation) &&
    (agent.income === "low" || agent.occupation === "labourer" || agent.occupation === "farmer");
  if (id === "stayHome" && mustEarn) {
    const wagePressure = agent.occupation === "labourer" || agent.occupation === "farmer" ? 0.85 : 0.7;
    gate *= 1 - 0.8 * wagePressure;
  }
  if (severe && id !== "medical" && id !== "stayHome" && id !== "sleep" && id !== "careRelative") gate *= 0.06;
  const out = id === "sleep" || id === "stayHome" || id === "workRemote" || id === "careRelative";
  if (!out && readWorld(world, "curfew") > 0) gate *= 1 - readWorld(world, "curfew") * closed;
  return clamp01(gate);
}

function urgency(row: ActivityDef, needs: Needs, agent: Agent): number {
  let best = 0;
  for (const need of row.serves) if (needs[need] > best) best = needs[need];
  const inClass = agent.occupation === "student" || agent.occupation === "teacher" || agent.age === "teen";
  if (row.id === "school" && inClass) best = Math.max(best, 0.74);
  return Math.max(0.05, best);
}

function distanceFactor(row: ActivityDef, agent: Agent): number {
  const home = row.place === "home" || row.id === "workRemote";
  if (home) return 1;
  if (agent.mobility === "none") return 0.12;
  if (row.place === "far" || row.id === "travel" || row.id === "evacuate") return 0.42;
  if (row.place === "work" || row.place === "school") return 0.74;
  return 0.86;
}

function costFactor(row: ActivityDef, agent: Agent, needs: Needs): number {
  const poor = agent.income === "low" ? 1 : agent.income === "mid" ? 0.55 : 0.25;
  return Math.max(0.08, 1 - row.cost * poor * (0.35 + 0.65 * needs.income));
}

function socialFactor(row: ActivityDef, agent: Agent, clock: Clock, needs: Needs, world: SharedWorld): number {
  const h = hourOf(clock.hour);
  const night = h < 6 || h >= 22;
  let align = 0.4;
  if (night && row.id === "sleep" && agent.occupation !== "night") align = 1;
  if (night && row.id === "workShift" && agent.occupation === "night") align = 1;
  if (weekday(clock) && h >= 8 && h < 17 && (row.id === "workOnsite" || row.id === "workRemote" || row.id === "school" || row.id === "workShift")) {
    align = Math.max(align, 0.92);
  }
  if (needs.social > 0.55 && (row.id === "visitFamily" || row.id === "leisure" || row.id === "eatOut" || row.id === "worship")) {
    align = Math.max(align, 0.8);
  }
  if (readWorld(world, "compliance") > 0.55 && (row.id === "stayHome" || row.id === "workRemote")) align = Math.max(align, 0.84);
  return 0.35 + 0.65 * align;
}

function riskFactor(row: ActivityDef, agent: Agent, world: SharedWorld): number {
  const perceived = clamp01(
    readWorld(world, "knownInfection") * 0.62 + readWorld(world, "knownHospital") * 0.22 + readWorld(world, "fear") * 0.28,
  );
  const shrugs = 0.3 + 0.7 * (1 - agent.risk);
  return Math.max(0.05, 1 - perceived * row.exposure * shrugs);
}

export function scoreActivities(agent: Agent, needs: Needs, world: SharedWorld, clock: Clock): Scored[] {
  const seed = world.seed;
  return ACTIVITY_DEFS.map((row) => {
    const open = availability(row.id, agent, clock, world);
    const noise = 0.8 + 0.4 * hashUnit(seed, agent.id, row.id.length * 17 + clock.hour);
    const score =
      open <= 0
        ? 0
        : urgency(row, needs, agent) * open * distanceFactor(row, agent) * costFactor(row, agent, needs) * socialFactor(row, agent, clock, needs, world) * riskFactor(row, agent, world) * noise;
    return { id: row.id, score: Number.isFinite(score) ? score : 0, availability: open };
  });
}

function topNeeds(needs: Needs): Decision["topNeeds"] {
  return NEEDS.map((need) => ({ need, label: NEED_LABEL[need], value: needs[need] }))
    .sort((a, b) => b.value - a.value || a.need.localeCompare(b.need))
    .slice(0, 3);
}

function why(row: ActivityDef, needs: Needs, clock: Clock): string {
  const lead = topNeeds(needs)[0]!;
  const h = hourOf(clock.hour);
  if (row.id === "sleep") return `${lead.label} is the strongest need, and ${h < 6 || h >= 21 ? "it is night" : "rest is still open"}.`;
  if (row.id === "workShift") return `${lead.label} is the strongest need, and this shift is the one their job keeps open.`;
  if (row.id === "workRemote") return `${lead.label} is the strongest need, and home is the safer place to earn it.`;
  if (row.id === "medical") return `${lead.label} is the strongest need, so a clinic outranks work.`;
  if (row.id === "stayHome") return `${lead.label} is the strongest need, and leaving the house scores worse.`;
  return `${row.label} wins because ${lead.label.toLowerCase()} is the strongest need and the place is open.`;
}

export function decide(agent: Agent, needs: Needs, world: SharedWorld, clock: Clock): Decision {
  if (agent.infection === "dead") {
    const row = activityDef("stayHome");
    return {
      activity: "stayHome",
      label: row.label,
      score: 0,
      availability: 1,
      topNeeds: topNeeds(needs),
      why: "They have died and do not travel.",
    };
  }
  const scored = scoreActivities(agent, needs, world, clock);
  let best = scored[0]!;
  for (const row of scored) if (row.score > best.score) best = row;
  const def = activityDef(best.id);
  return {
    activity: best.id,
    label: def.label,
    score: best.score,
    availability: best.availability,
    topNeeds: topNeeds(needs),
    why: why(def, needs, clock),
  };
}
