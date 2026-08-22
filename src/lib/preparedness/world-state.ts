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

function clamp01(x: number) {
  return Math.min(1, Math.max(0, x));
}

function seedForDay(seeds: SeedEvent[], day: number, regionId: string): number {
  return seeds
    .filter((s) => s.regionId === regionId && Math.floor(s.day) === Math.floor(day))
    .reduce((a, s) => a + s.initialExposed, 0);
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

function stepRegion(
  prev: RegionState,
  region: Region,
  scenario: Scenario,
  policy: PolicyLevers,
  day: number,
  dtDays: number
): RegionState {
  let { S, E, I, R, hospitalized, deaths } = prev;
  const N = Math.max(1, S + E + I + R);
  const beta = effectiveBeta(scenario.beta, policy, region.connectivity);
  const sigma = scenario.sigma;
  const gamma = scenario.gamma;

  const seed = seedForDay(scenario.seeds, day, region.id);
  if (seed > 0 && S > seed) {
    S -= seed;
    E += seed;
  }

  // Vaccination / MCM campaign moves S → R (abstract coverage).
  const vax = clamp01(policy.campaignRate) * S * dtDays;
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

  // Crude hospital demand: ~8% of infectious need beds.
  hospitalized = Math.min(I * 0.08, region.population * 0.002);
  const incidence = newProg;

  return { regionId: region.id, S, E, I, R, hospitalized, deaths, incidence };
}

function hospitalStates(
  hospitals: Hospital[],
  regions: RegionState[]
): HospitalState[] {
  const byRegion = new Map(regions.map((r) => [r.regionId, r]));
  return hospitals.map((h) => {
    const rs = byRegion.get(h.regionId);
    const demand = rs?.hospitalized ?? 0;
    // Share demand across hospitals in region roughly by bed capacity.
    const peers = hospitals.filter((x) => x.regionId === h.regionId);
    const share =
      peers.reduce((a, p) => a + p.beds, 0) > 0
        ? h.beds / peers.reduce((a, p) => a + p.beds, 0)
        : 1 / Math.max(1, peers.length);
    const load = demand * share;
    const occupiedBeds = Math.min(h.beds, load);
    const occupiedIcu = Math.min(h.icuBeds, load * 0.25);
    const stress = h.beds > 0 ? clamp01(load / h.beds) : 0;
    return { hospitalId: h.id, occupiedBeds, occupiedIcu, stress };
  });
}

function supplyRemaining(supplies: SupplyNode[], day: number, infectious: number): number {
  const base = supplies.reduce((a, s) => a + s.stock, 0);
  // Burn rate rises with infectious burden (logistics stress).
  const burn = infectious * 0.02 * Math.max(0, day);
  return Math.max(0, base - burn);
}

/**
 * Integrate from t=0 to `t` with fixed daily steps (deterministic).
 */
export function snapshotAt(scenario: Scenario, t: SimTime): WorldSnapshot {
  const day = t / SEC_PER_DAY;
  const dt = 0.25; // quarter-day steps
  const steps = Math.max(1, Math.ceil(day / dt));

  let regions: RegionState[] = scenario.regions.map(initRegion);
  const regionById = new Map(scenario.regions.map((r) => [r.id, r]));

  for (let i = 0; i < steps; i++) {
    const d = i * dt;
    if (d > day) break;
    regions = regions.map((rs) => {
      const region = regionById.get(rs.regionId)!;
      return stepRegion(rs, region, scenario, scenario.policy, d, dt);
    });
  }

  const hospitals = hospitalStates(scenario.hospitals, regions);
  const infectious = regions.reduce((a, r) => a + r.I, 0);
  const hospitalized = regions.reduce((a, r) => a + r.hospitalized, 0);
  const deaths = regions.reduce((a, r) => a + r.deaths, 0);
  const recovered = regions.reduce((a, r) => a + r.R, 0);
  const supplyUnits = supplyRemaining(scenario.supplies, day, infectious);

  return {
    time: t,
    day,
    regions,
    hospitals,
    totals: { infectious, hospitalized, deaths, recovered, supplyUnits },
    policy: scenario.policy,
  };
}

export function withPolicy(scenario: Scenario, policy: Partial<PolicyLevers>): Scenario {
  return { ...scenario, policy: { ...scenario.policy, ...policy } };
}
