/**
 * SEIR-lite epidemic step for civilian preparedness drills.
 * Parameters are illustrative educational defaults — not clinical guidance.
 */

import type {
  Hospital,
  HospitalState,
  PolicyLevers,
  Region,
  RegionState,
  Scenario,
  SeedEvent,
  SimTime,
  SupplyNode,
  WorldSnapshot,
} from "./types";

const SEC_PER_DAY = 86400;
const DT_DAYS = 0.25; // quarter-day steps
const CHECKPOINT_EVERY = 64;

function clamp01(x: number) {
  return Math.min(1, Math.max(0, x));
}

function effectiveBeta(base: number, policy: PolicyLevers, connectivity: number): number {
  const dist = 1 - 0.55 * clamp01(policy.distancing);
  const school = policy.schoolClosed ? 0.85 : 1;
  const travel = 1 - 0.4 * clamp01(policy.travelReduction);
  const conn = 0.7 + 0.3 * connectivity;
  return base * dist * school * travel * conn;
}

function initRegion(r: Region): RegionState {
  return {
    regionId: r.id,
    S: r.population,
    E: 0,
    I: 0,
    R: 0,
    hospitalized: 0,
    deaths: 0,
    incidence: 0,
  };
}

function copyRegions(src: RegionState[]): RegionState[] {
  return src.map((r) => ({ ...r }));
}

/** Per-scenario lookups that never change while the scenario object is alive. */
type Prepared = {
  regions: Region[];
  betas: number[];
  /** Per region: floor(day) → total seeded exposed (summed in seed order). */
  seeds: Map<number, number>[];
  /** Per region id: total beds and hospital count, for demand sharing. */
  bedsByRegion: Map<string, { beds: number; count: number }>;
  supplyBase: number;
};

function prepare(scenario: Scenario): Prepared {
  const regions = scenario.regions;
  const indexById = new Map(regions.map((r, i) => [r.id, i]));
  const seeds = regions.map(() => new Map<number, number>());
  for (const s of scenario.seeds as SeedEvent[]) {
    const idx = indexById.get(s.regionId);
    if (idx === undefined) continue;
    const key = Math.floor(s.day);
    const m = seeds[idx]!;
    m.set(key, (m.get(key) ?? 0) + s.initialExposed);
  }

  const bedsByRegion = new Map<string, { beds: number; count: number }>();
  for (const h of scenario.hospitals) {
    const e = bedsByRegion.get(h.regionId) ?? { beds: 0, count: 0 };
    e.beds += h.beds;
    e.count += 1;
    bedsByRegion.set(h.regionId, e);
  }

  return {
    regions,
    betas: regions.map((r) => effectiveBeta(scenario.beta, scenario.policy, r.connectivity)),
    seeds,
    bedsByRegion,
    supplyBase: (scenario.supplies as SupplyNode[]).reduce((a, s) => a + s.stock, 0),
  };
}

/** Advances `st` in place by one step. */
function stepRegion(
  st: RegionState,
  region: Region,
  beta: number,
  seedsByDay: Map<number, number>,
  scenario: Scenario,
  day: number,
  dtDays: number
): void {
  let { S, E, I, R, deaths } = st;
  const N = Math.max(1, S + E + I + R);
  const sigma = scenario.sigma;
  const gamma = scenario.gamma;

  const seed = seedsByDay.get(Math.floor(day)) ?? 0;
  if (seed > 0 && S > seed) {
    S -= seed;
    E += seed;
  }

  // Vaccination / MCM campaign moves S → R (abstract coverage).
  const vax = clamp01(scenario.policy.campaignRate) * S * dtDays;
  S -= vax;
  R += vax;

  const newInf = (beta * S * I) / N * dtDays;
  const newProg = sigma * E * dtDays;
  const newRec = gamma * I * dtDays;
  const newDeath = scenario.ifr * newRec;

  S = Math.max(0, S - newInf);
  E = Math.max(0, E + newInf - newProg);
  I = Math.max(0, I + newProg - newRec);
  R = Math.max(0, R + newRec - newDeath);
  deaths += newDeath;

  st.S = S;
  st.E = E;
  st.I = I;
  st.R = R;
  st.deaths = deaths;
  // Crude hospital demand: ~12% of infectious need beds (illustrative surge visibility).
  st.hospitalized = Math.min(I * 0.12, region.population * 0.004);
  st.incidence = newProg;
}

function hospitalStates(
  hospitals: Hospital[],
  regions: RegionState[],
  bedsByRegion: Prepared["bedsByRegion"]
): HospitalState[] {
  const byRegion = new Map(regions.map((r) => [r.regionId, r]));
  return hospitals.map((h) => {
    const rs = byRegion.get(h.regionId);
    const demand = rs?.hospitalized ?? 0;
    // Share demand across hospitals in region roughly by bed capacity.
    const peers = bedsByRegion.get(h.regionId) ?? { beds: 0, count: 0 };
    const share = peers.beds > 0 ? h.beds / peers.beds : 1 / Math.max(1, peers.count);
    const load = demand * share;
    const occupiedBeds = Math.min(h.beds, load);
    const occupiedIcu = Math.min(h.icuBeds, load * 0.25);
    const stress = h.beds > 0 ? clamp01(load / h.beds) : 0;
    return { hospitalId: h.id, occupiedBeds, occupiedIcu, stress };
  });
}

type Checkpoint = { step: number; regions: RegionState[] };

type IntegratorCache = {
  prepared: Prepared;
  step: number;
  work: RegionState[];
  checkpoints: Checkpoint[];
  /** Arrays handed out for `outStep`; reused so callers can skip work by identity. */
  outStep: number;
  outRegions: RegionState[] | null;
  outHospitals: HospitalState[] | null;
};

const caches = new WeakMap<Scenario, IntegratorCache>();

function cacheFor(scenario: Scenario): IntegratorCache {
  let c = caches.get(scenario);
  if (!c) {
    const work = scenario.regions.map(initRegion);
    c = {
      prepared: prepare(scenario),
      step: 0,
      work,
      checkpoints: [{ step: 0, regions: copyRegions(work) }],
      outStep: -1,
      outRegions: null,
      outHospitals: null,
    };
    caches.set(scenario, c);
  }
  return c;
}

function stepsForDay(day: number): number {
  if (day < 0) return 0;
  return Math.max(1, Math.ceil(day / DT_DAYS));
}

function integrateTo(c: IntegratorCache, scenario: Scenario, target: number) {
  if (target < c.step) {
    let cp = c.checkpoints[0]!;
    for (const k of c.checkpoints) {
      if (k.step <= target) cp = k;
      else break;
    }
    c.work = copyRegions(cp.regions);
    c.step = cp.step;
  }

  const { regions, betas, seeds } = c.prepared;
  while (c.step < target) {
    const d = c.step * DT_DAYS;
    for (let r = 0; r < regions.length; r++) {
      stepRegion(c.work[r]!, regions[r]!, betas[r]!, seeds[r]!, scenario, d, DT_DAYS);
    }
    c.step++;
    if (c.step % CHECKPOINT_EVERY === 0) {
      const last = c.checkpoints[c.checkpoints.length - 1]!;
      if (last.step < c.step) c.checkpoints.push({ step: c.step, regions: copyRegions(c.work) });
    }
  }
}

/**
 * State at `t` after fixed quarter-day steps from t=0 (deterministic).
 * Results are cached per scenario object, so advancing time only runs the new steps.
 */
export function snapshotAt(scenario: Scenario, t: SimTime): WorldSnapshot {
  const day = t / SEC_PER_DAY;
  const target = stepsForDay(day);
  const c = cacheFor(scenario);

  if (c.outStep !== target || !c.outRegions || !c.outHospitals) {
    integrateTo(c, scenario, target);
    c.outRegions = copyRegions(c.work);
    c.outHospitals = hospitalStates(scenario.hospitals, c.outRegions, c.prepared.bedsByRegion);
    c.outStep = target;
  }

  const regions = c.outRegions;
  let infectious = 0;
  let hospitalized = 0;
  let deaths = 0;
  let recovered = 0;
  for (const r of regions) {
    infectious += r.I;
    hospitalized += r.hospitalized;
    deaths += r.deaths;
    recovered += r.R;
  }
  // Burn rate rises with infectious burden (logistics stress).
  const supplyUnits = Math.max(0, c.prepared.supplyBase - infectious * 0.02 * Math.max(0, day));

  return {
    time: t,
    day,
    regions,
    hospitals: c.outHospitals,
    totals: { infectious, hospitalized, deaths, recovered, supplyUnits },
    policy: scenario.policy,
  };
}

export function withPolicy(scenario: Scenario, policy: Partial<PolicyLevers>): Scenario {
  return { ...scenario, policy: { ...scenario.policy, ...policy } };
}
