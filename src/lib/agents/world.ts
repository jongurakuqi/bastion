/**
 * Shared world for agent behaviour.
 * Renderers and the SEIR step may read a copy. They do not keep a second
 * copy they write. Inputs change only through setInput. Derived fields
 * change only through stepWorld, which applies the link table.
 */

export const INPUT_KEYS = [
  "heat",
  "rain",
  "winter",
  "distancing",
  "schoolClosed",
  "curfew",
  "travelLimit",
  "hospitalLoad",
  "infection",
  "supply",
  "news",
  "rumour",
] as const;

export const DERIVED_KEYS = [
  "fear",
  "compliance",
  "mobility",
  "indoorCrowding",
  "economy",
  "incomeStress",
  "vaccineUptake",
  "transitRidership",
  "shoppingPressure",
  "householdSpread",
  "fatigue",
  "knownInfection",
  "knownHospital",
] as const;

export type InputKey = (typeof INPUT_KEYS)[number];
export type DerivedKey = (typeof DERIVED_KEYS)[number];
export type WorldKey = InputKey | DerivedKey;

export const WORLD_KEYS: WorldKey[] = [...INPUT_KEYS, ...DERIVED_KEYS];

const INPUT_SET = new Set<string>(INPUT_KEYS);
const DERIVED_SET = new Set<string>(DERIVED_KEYS);

export function isInputKey(key: string): key is InputKey {
  return INPUT_SET.has(key);
}

export function isDerivedKey(key: string): key is DerivedKey {
  return DERIVED_SET.has(key);
}

export function isWorldKey(key: string): key is WorldKey {
  return isInputKey(key) || isDerivedKey(key);
}

/** Starting derived values before any link is added. Inputs default to a calm drill day. */
export const DERIVED_BASE: Record<DerivedKey, number> = {
  fear: 0.05,
  compliance: 0.45,
  mobility: 0.75,
  indoorCrowding: 0.35,
  economy: 0.85,
  incomeStress: 0.75,
  vaccineUptake: 0.15,
  transitRidership: 0.55,
  shoppingPressure: 0.75,
  householdSpread: 0.45,
  fatigue: 0,
  knownInfection: 0,
  knownHospital: 0,
};

const INPUT_DEFAULT: Record<InputKey, number> = {
  heat: 0.2,
  rain: 0.1,
  winter: 0.3,
  distancing: 0,
  schoolClosed: 0,
  curfew: 0,
  travelLimit: 0,
  hospitalLoad: 0.15,
  infection: 0,
  supply: 1,
  news: 0.2,
  rumour: 0.05,
};

export type WorldSample = { day: number; values: Record<WorldKey, number> };

export type SharedWorld = {
  seed: number;
  /** Exercise day. Fractional days are allowed. */
  day: number;
  values: Record<WorldKey, number>;
  /** Past input readings. This is the delay memory, and it is part of the world. */
  past: WorldSample[];
};

function clamp01(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

function valuesFrom(partial?: Partial<Record<WorldKey, number>>): Record<WorldKey, number> {
  const values = {} as Record<WorldKey, number>;
  for (const key of INPUT_KEYS) values[key] = INPUT_DEFAULT[key];
  for (const key of DERIVED_KEYS) values[key] = DERIVED_BASE[key];
  if (partial) {
    for (const key of WORLD_KEYS) {
      const n = partial[key];
      if (typeof n === "number") values[key] = clamp01(n);
    }
  }
  return values;
}

export function createWorld(seed = 1, partial?: Partial<Record<WorldKey, number>>): SharedWorld {
  const values = valuesFrom(partial);
  return { seed, day: 0, values, past: [{ day: 0, values: { ...values } }] };
}

export function readWorld(world: SharedWorld, key: WorldKey): number {
  return world.values[key];
}

/** Player, weather and the epidemic step write inputs here. Derived keys are refused. */
export function setInput(world: SharedWorld, key: InputKey, value: number): void {
  if (!isInputKey(key)) throw new Error(`not an input channel: ${String(key)}`);
  world.values[key] = clamp01(value);
}

export function delayedValue(world: SharedWorld, key: WorldKey, delayDays: number): number | null {
  if (delayDays <= 0) return world.values[key];
  const target = world.day - delayDays;
  if (target < -1e-9) return null;
  let found: number | null = null;
  for (const sample of world.past) {
    if (sample.day <= target + 1e-9) found = sample.values[key];
  }
  return found;
}
