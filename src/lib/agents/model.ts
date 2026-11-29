/**
 * Agent traits, and the same traits as counts on an aggregated dot.
 * A dot stores a mix (how many people are in each band), never one
 * stand-in person. Split and merge move those counts and do not drop people.
 * Weights are a drill mix, not a census.
 */

export const AGE_BANDS = ["child", "teen", "young", "adult", "older", "elder"] as const;
export const INCOME_BANDS = ["low", "mid", "high"] as const;
export const MOBILITY_MODES = ["walk", "bike", "car", "transit", "none"] as const;
export const INFECTION_STATES = ["susceptible", "exposed", "infectious", "severe", "recovered", "dead"] as const;
export const VAX_STATUSES = ["none", "partial", "full"] as const;
export const HEALTH_FLAGS = ["none", "chronic", "pregnant", "immunocompromised"] as const;
export const OCCUPATIONS = [
  "child",
  "student",
  "office",
  "nurse",
  "teacher",
  "driver",
  "shop",
  "farmer",
  "labourer",
  "caregiver",
  "night",
  "retiree",
  "unemployed",
  "tourist",
  "border",
] as const;
export const INFO_SOURCES = ["official", "news", "friends", "social", "workplace"] as const;
export const HOUSEHOLD_SIZES = ["1", "2", "3", "4", "5", "6"] as const;
export const DISTANCE_BANDS = ["home", "walk", "city", "far"] as const;
export const CONTACT_BINS = ["0", "2", "4", "9", "16"] as const;
export const TRUST_BINS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
export const DAY_BINS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14"] as const;

export type AgeBand = (typeof AGE_BANDS)[number];
export type IncomeBand = (typeof INCOME_BANDS)[number];
export type MobilityMode = (typeof MOBILITY_MODES)[number];
export type InfectionState = (typeof INFECTION_STATES)[number];
export type VaxStatus = (typeof VAX_STATUSES)[number];
export type HealthFlag = (typeof HEALTH_FLAGS)[number];
export type Occupation = (typeof OCCUPATIONS)[number];
export type InfoSource = (typeof INFO_SOURCES)[number];
export type HouseholdSize = (typeof HOUSEHOLD_SIZES)[number];
export type DistanceBand = (typeof DISTANCE_BANDS)[number];
export type ContactBin = (typeof CONTACT_BINS)[number];
export type TrustBin = (typeof TRUST_BINS)[number];
export type DayBin = (typeof DAY_BINS)[number];

export type CountMap<K extends string> = Record<K, number>;

export type LatLng = { lat: number; lng: number };

export type Agent = {
  id: number;
  age: AgeBand;
  householdId: number;
  householdSize: number;
  occupation: Occupation;
  home: LatLng;
  work: LatLng;
  income: IncomeBand;
  health: HealthFlag;
  vax: VaxStatus;
  trust: number;
  risk: number;
  sources: InfoSource[];
  contacts: { household: number; workplace: number; friends: number; neighbours: number };
  mobility: MobilityMode;
  infection: InfectionState;
  stateDays: number;
};

export type DotTraits = {
  people: number;
  seed: number;
  /** Sample location for this dot. Not a census geography. */
  anchor: { lat: number; lng: number; spanDeg: number };
  age: CountMap<AgeBand>;
  income: CountMap<IncomeBand>;
  mobility: CountMap<MobilityMode>;
  infection: CountMap<InfectionState>;
  vax: CountMap<VaxStatus>;
  health: CountMap<HealthFlag>;
  occupation: CountMap<Occupation>;
  householdSize: CountMap<HouseholdSize>;
  /** Followers of each source. A person may follow more than one, so these do not sum to people. */
  sources: CountMap<InfoSource>;
  trust: CountMap<TrustBin>;
  risk: CountMap<TrustBin>;
  stateDays: CountMap<DayBin>;
  workDistance: CountMap<DistanceBand>;
  workplace: CountMap<ContactBin>;
  friends: CountMap<ContactBin>;
  neighbours: CountMap<ContactBin>;
};

const PARTITION_KEYS = [
  "age",
  "income",
  "mobility",
  "infection",
  "vax",
  "health",
  "occupation",
  "householdSize",
  "trust",
  "risk",
  "stateDays",
  "workDistance",
  "workplace",
  "friends",
  "neighbours",
] as const;

type PartitionKey = (typeof PARTITION_KEYS)[number];

const AGE_W = [0.18, 0.1, 0.16, 0.28, 0.16, 0.12];
const INCOME_W = [0.35, 0.45, 0.2];
const MOBILITY_W = [0.22, 0.08, 0.4, 0.25, 0.05];
const VAX_W = [0.4, 0.22, 0.38];
const HEALTH_W = [0.78, 0.16, 0.03, 0.03];
const OCCUPATION_W = [0.12, 0.1, 0.14, 0.04, 0.05, 0.06, 0.07, 0.04, 0.08, 0.05, 0.04, 0.1, 0.06, 0.03, 0.02];

/** Jobs a person of this age can hold. The dot's job counts are built from these, per age band. */
const JOBS_FOR_AGE: Record<AgeBand, readonly Occupation[]> = {
  child: ["child"],
  teen: ["student"],
  young: ["student", "office", "nurse", "teacher", "driver", "shop", "labourer", "night", "unemployed", "tourist"],
  adult: ["office", "nurse", "teacher", "driver", "shop", "farmer", "labourer", "caregiver", "night", "unemployed", "tourist", "border"],
  older: ["office", "nurse", "teacher", "driver", "shop", "farmer", "labourer", "caregiver", "night", "unemployed", "border"],
  elder: ["retiree", "caregiver"],
};

const HEALTH_FOR_AGE: Record<AgeBand, readonly HealthFlag[]> = {
  child: ["none", "chronic", "immunocompromised"],
  teen: ["none", "chronic", "immunocompromised"],
  young: ["none", "chronic", "pregnant", "immunocompromised"],
  adult: ["none", "chronic", "pregnant", "immunocompromised"],
  older: ["none", "chronic", "immunocompromised"],
  elder: ["none", "chronic", "immunocompromised"],
};
const HOUSEHOLD_W = [0.28, 0.32, 0.18, 0.14, 0.06, 0.02];
const DISTANCE_W = [0.16, 0.34, 0.38, 0.12];
const WORK_CONTACT_W = [0.22, 0.18, 0.34, 0.2, 0.06];
const FRIEND_CONTACT_W = [0.08, 0.3, 0.36, 0.2, 0.06];
const NEIGHBOUR_CONTACT_W = [0.12, 0.34, 0.32, 0.16, 0.06];
const TRUST_W = [0.04, 0.05, 0.07, 0.09, 0.12, 0.16, 0.16, 0.14, 0.11, 0.06];
const RISK_W = [0.06, 0.08, 0.1, 0.12, 0.14, 0.14, 0.12, 0.1, 0.08, 0.06];
const DAY_W = [0.22, 0.16, 0.12, 0.1, 0.08, 0.06, 0.05, 0.04, 0.04, 0.03, 0.03, 0.02, 0.02, 0.02, 0.01];
const SOURCE_RATES: Record<InfoSource, number> = {
  official: 0.55,
  news: 0.42,
  friends: 0.7,
  social: 0.48,
  workplace: 0.36,
};

const KM: Record<DistanceBand, number> = { home: 0, walk: 0.45, city: 3.2, far: 18 };

function allocate(people: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!Number.isInteger(people) || people < 0 || !(sum > 0)) throw new Error("allocate");
  const raw = weights.map((w) => (w / sum) * people);
  const base = raw.map((x) => Math.floor(x));
  const remain = people - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((x, i) => ({ i, frac: x - base[i]! }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let n = 0; n < remain; n++) base[order[n]!.i]! += 1;
  return base;
}

function fill<K extends string>(keys: readonly K[], weights: readonly number[], people: number): CountMap<K> {
  const counts = allocate(people, weights);
  const out = {} as CountMap<K>;
  keys.forEach((key, i) => {
    out[key] = counts[i]!;
  });
  return out;
}

function countsForAge<K extends string>(
  age: CountMap<AgeBand>,
  keys: readonly K[],
  weights: readonly number[],
  allowed: Record<AgeBand, readonly K[]>,
): CountMap<K> {
  const out = {} as CountMap<K>;
  for (const key of keys) out[key] = 0;
  const weightAt = (key: K) => weights[keys.indexOf(key)] ?? 0;
  for (const band of AGE_BANDS) {
    const jobs = allowed[band];
    const part = allocate(age[band], jobs.map((job) => weightAt(job)));
    jobs.forEach((job, i) => {
      out[job] += part[i]!;
    });
  }
  return out;
}

function infectionWeights(share: number): number[] {
  const s = Math.min(1, Math.max(0, share));
  const exposed = s * 0.22;
  const infectious = s * 0.62;
  const severe = s * 0.08;
  const recovered = s * 0.08;
  const susceptible = 1 - exposed - infectious - severe - recovered;
  return [susceptible, exposed, infectious, severe, recovered, 0];
}

export function createDot(
  people: number,
  seed = 1,
  infectionShare = 0,
  anchor: DotTraits["anchor"] = { lat: 48.1374, lng: 11.5755, spanDeg: 0.04 },
): DotTraits {
  if (!Number.isInteger(people) || people < 0) throw new Error("people");
  const sources = {} as CountMap<InfoSource>;
  for (const source of INFO_SOURCES) sources[source] = allocate(people, [SOURCE_RATES[source], 1 - SOURCE_RATES[source]])[0]!;
  const age = fill(AGE_BANDS, AGE_W, people);
  return {
    people,
    seed,
    anchor: { ...anchor },
    age,
    income: fill(INCOME_BANDS, INCOME_W, people),
    mobility: fill(MOBILITY_MODES, MOBILITY_W, people),
    infection: fill(INFECTION_STATES, infectionWeights(infectionShare), people),
    vax: fill(VAX_STATUSES, VAX_W, people),
    health: countsForAge(age, HEALTH_FLAGS, HEALTH_W, HEALTH_FOR_AGE),
    occupation: countsForAge(age, OCCUPATIONS, OCCUPATION_W, JOBS_FOR_AGE),
    householdSize: fill(HOUSEHOLD_SIZES, HOUSEHOLD_W, people),
    sources,
    trust: fill(TRUST_BINS, TRUST_W, people),
    risk: fill(TRUST_BINS, RISK_W, people),
    stateDays: fill(DAY_BINS, DAY_W, people),
    workDistance: fill(DISTANCE_BANDS, DISTANCE_W, people),
    workplace: fill(CONTACT_BINS, WORK_CONTACT_W, people),
    friends: fill(CONTACT_BINS, FRIEND_CONTACT_W, people),
    neighbours: fill(CONTACT_BINS, NEIGHBOUR_CONTACT_W, people),
  };
}

function mapSum(counts: Record<string, number>): number {
  let n = 0;
  for (const key of Object.keys(counts)) n += counts[key]!;
  return n;
}

/** Empty string list means the dot's counts add up. */
export function dotProblems(dot: DotTraits): string[] {
  const problems: string[] = [];
  if (!Number.isInteger(dot.people) || dot.people < 0) problems.push("people");
  for (const key of PARTITION_KEYS) {
    const sum = mapSum(dot[key]);
    if (sum !== dot.people) problems.push(`${key} sums to ${sum}`);
  }
  for (const source of INFO_SOURCES) {
    const n = dot.sources[source];
    if (!Number.isInteger(n) || n < 0 || n > dot.people) problems.push(`source ${source}`);
  }
  const infected =
    dot.infection.exposed +
    dot.infection.infectious +
    dot.infection.severe +
    dot.infection.recovered +
    dot.infection.dead;
  if (infected + dot.infection.susceptible !== dot.people) problems.push("infection conserved");
  return problems;
}

export function splitCounts<K extends string>(counts: CountMap<K>, take: number): [CountMap<K>, CountMap<K>] {
  const keys = Object.keys(counts) as K[];
  const total = mapSum(counts);
  if (!Number.isInteger(take) || take < 0 || take > total) throw new Error("split out of range");
  const left = {} as CountMap<K>;
  const right = {} as CountMap<K>;
  if (total === 0 || take === 0 || take === total) {
    for (const key of keys) {
      left[key] = take === 0 ? 0 : counts[key];
      right[key] = take === total ? 0 : counts[key];
    }
    return [left, right];
  }
  const raw = keys.map((key) => (counts[key] * take) / total);
  const base = raw.map((x) => Math.floor(x));
  let remain = take - base.reduce((a, b) => a + b, 0);
  const order = raw
    .map((x, i) => ({ i, frac: x - base[i]! }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const item of order) {
    if (remain === 0) break;
    if (base[item.i]! < counts[keys[item.i]!]!) {
      base[item.i]! += 1;
      remain -= 1;
    }
  }
  if (remain !== 0) throw new Error("split could not place every person");
  keys.forEach((key, i) => {
    left[key] = base[i]!;
    right[key] = counts[key] - base[i]!;
  });
  return [left, right];
}

function addMaps<K extends string>(a: CountMap<K>, b: CountMap<K>): CountMap<K> {
  const out = {} as CountMap<K>;
  for (const key of Object.keys(a) as K[]) out[key] = a[key] + (b[key] ?? 0);
  return out;
}

function proportional(count: number, take: number, people: number): number {
  if (count === 0 || take === 0 || people === 0) return 0;
  if (take === people) return count;
  const n = Math.round((count * take) / people);
  return Math.min(count, Math.max(0, n));
}

export function splitDot(dot: DotTraits, take: number): [DotTraits, DotTraits] {
  if (!Number.isInteger(take) || take < 0 || take > dot.people) throw new Error("split out of range");
  const left = { ...dot, people: take, anchor: { ...dot.anchor } } as DotTraits;
  const right = { ...dot, people: dot.people - take, anchor: { ...dot.anchor } } as DotTraits;
  for (const key of PARTITION_KEYS) {
    const [a, b] = splitCounts(dot[key] as CountMap<string>, take);
    (left[key] as CountMap<string>) = a;
    (right[key] as CountMap<string>) = b;
  }
  const sourceLeft = {} as CountMap<InfoSource>;
  const sourceRight = {} as CountMap<InfoSource>;
  for (const source of INFO_SOURCES) {
    const [a, b] = splitCounts({ n: dot.sources[source] }, proportional(dot.sources[source], take, dot.people));
    sourceLeft[source] = a.n;
    sourceRight[source] = b.n;
  }
  left.sources = sourceLeft;
  right.sources = sourceRight;
  return [left, right];
}

export function mergeDots(a: DotTraits, b: DotTraits): DotTraits {
  const people = a.people + b.people;
  const out = { ...a, people, anchor: mergeAnchor(a, b, people) } as DotTraits;
  for (const key of PARTITION_KEYS) {
    (out[key] as CountMap<string>) = addMaps(a[key] as CountMap<string>, b[key] as CountMap<string>);
  }
  out.sources = addMaps(a.sources, b.sources);
  out.seed = a.seed;
  return out;
}

function mergeAnchor(a: DotTraits, b: DotTraits, people: number): DotTraits["anchor"] {
  if (people === 0) return { ...a.anchor };
  const lat = (a.anchor.lat * a.people + b.anchor.lat * b.people) / people;
  const lng = (a.anchor.lng * a.people + b.anchor.lng * b.people) / people;
  const span = Math.max(a.anchor.spanDeg, b.anchor.spanDeg, Math.abs(a.anchor.lat - b.anchor.lat), Math.abs(a.anchor.lng - b.anchor.lng));
  return { lat, lng, spanDeg: span };
}

function unit(seed: number, index: number, salt: number): number {
  let x = Math.imul(seed ^ salt, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function pickAllowed<K extends string>(counts: CountMap<K>, allowed: readonly K[], index: number, salt: number): K {
  const total = allowed.reduce((sum, key) => sum + counts[key], 0);
  if (total <= 0) return allowed[0]!;
  const slot = (Math.imul(index + 1, salt * 2 + 1) >>> 0) % total;
  let acc = 0;
  for (const key of allowed) {
    acc += counts[key];
    if (slot < acc) return key;
  }
  return allowed[allowed.length - 1]!;
}

function pick<K extends string>(counts: CountMap<K>, keys: readonly K[], index: number, salt: number, people: number): K {
  const slot = (Math.imul(index + 1, salt * 2 + 1) >>> 0) % people;
  let acc = 0;
  for (const key of keys) {
    acc += counts[key];
    if (slot < acc) return key;
  }
  return keys[keys.length - 1]!;
}

/** Household id and reported size for person `index` inside this dot. Ids restart after a split. */
export function householdAt(dot: DotTraits, index: number): { id: number; size: number } {
  const i = ((index % Math.max(1, dot.people)) + dot.people) % Math.max(1, dot.people);
  let start = 0;
  let id = 0;
  for (const key of HOUSEHOLD_SIZES) {
    const size = Number(key);
    const n = dot.householdSize[key];
    if (i < start + n) {
      const local = i - start;
      return { id: id + Math.floor(local / size), size };
    }
    start += n;
    id += Math.ceil(n / size);
  }
  return { id: 0, size: 1 };
}

function offset(home: LatLng, km: number, seed: number, index: number): LatLng {
  if (km === 0) return { lat: home.lat, lng: home.lng };
  const ang = unit(seed, index, 11) * Math.PI * 2;
  const lat = home.lat + (km / 111) * Math.cos(ang);
  const cos = Math.cos((home.lat * Math.PI) / 180);
  const lng = home.lng + (km / (111 * Math.max(0.2, cos))) * Math.sin(ang);
  return { lat, lng };
}

/** One person drawn from the dot's mix. The same index and seed always return the same person. */
export function agentAt(dot: DotTraits, index: number): Agent {
  if (dot.people <= 0) throw new Error("empty dot");
  const i = ((index % dot.people) + dot.people) % dot.people;
  const home = {
    lat: dot.anchor.lat + (unit(dot.seed, i, 1) - 0.5) * dot.anchor.spanDeg,
    lng: dot.anchor.lng + (unit(dot.seed, i, 2) - 0.5) * dot.anchor.spanDeg,
  };
  const band = pick(dot.workDistance, DISTANCE_BANDS, i, 3, dot.people);
  const age = pick(dot.age, AGE_BANDS, i, 6, dot.people);
  const household = householdAt(dot, i);
  const trustBin = pick(dot.trust, TRUST_BINS, i, 4, dot.people);
  const riskBin = pick(dot.risk, TRUST_BINS, i, 5, dot.people);
  const sources = INFO_SOURCES.filter((source) => {
    const slot = (Math.imul(i + 1, source.length * 2 + 1) >>> 0) % dot.people;
    return slot < dot.sources[source];
  });
  return {
    id: i,
    age,
    householdId: household.id,
    householdSize: household.size,
    occupation: pickAllowed(dot.occupation, JOBS_FOR_AGE[age], i, 7),
    home,
    work: offset(home, KM[band], dot.seed, i),
    income: pick(dot.income, INCOME_BANDS, i, 8, dot.people),
    health: pickAllowed(dot.health, HEALTH_FOR_AGE[age], i, 9),
    vax: pick(dot.vax, VAX_STATUSES, i, 10, dot.people),
    trust: (Number(trustBin) + 0.5) / 10,
    risk: (Number(riskBin) + 0.5) / 10,
    sources,
    contacts: {
      household: Math.max(0, household.size - 1),
      workplace: Number(pick(dot.workplace, CONTACT_BINS, i, 12, dot.people)),
      friends: Number(pick(dot.friends, CONTACT_BINS, i, 13, dot.people)),
      neighbours: Number(pick(dot.neighbours, CONTACT_BINS, i, 14, dot.people)),
    },
    mobility: pick(dot.mobility, MOBILITY_MODES, i, 15, dot.people),
    infection: pick(dot.infection, INFECTION_STATES, i, 16, dot.people),
    stateDays: Number(pick(dot.stateDays, DAY_BINS, i, 17, dot.people)),
  };
}

export function countsEqual(a: DotTraits, b: DotTraits): boolean {
  if (a.people !== b.people) return false;
  for (const key of PARTITION_KEYS) {
    const left = a[key] as CountMap<string>;
    const right = b[key] as CountMap<string>;
    for (const name of Object.keys(left)) if (left[name] !== right[name]) return false;
  }
  for (const source of INFO_SOURCES) if (a.sources[source] !== b.sources[source]) return false;
  return true;
}
