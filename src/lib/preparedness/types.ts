/**
 * Civilian pandemic preparedness — types only.
 * Educational / policy-drill model. Not for bioweapon or attack planning.
 */

export type LatLng = { lat: number; lng: number };
export type SimTime = number; // seconds from scenario t0
export type EntityId = string;

/** Sim seconds advanced per wall-clock second. Includes Fast (6h/s) and Very Fast (1d/s). */
export type TimeScale = 1 | 15 | 60 | 300 | 900 | 3600 | 21600 | 86400;

export type RegionId = string;

export type Region = {
  id: RegionId;
  name: string;
  country: string;
  position: LatLng;
  population: number;
  /** Relative connectivity 0–1 (travel / trade intensity). */
  connectivity: number;
};

export type Hospital = {
  id: EntityId;
  regionId: RegionId;
  name: string;
  position: LatLng;
  beds: number;
  icuBeds: number;
};

export type SupplyNode = {
  id: EntityId;
  name: string;
  position: LatLng;
  kind: "warehouse" | "hub" | "clinic_cache";
  /** Abstract medical countermeasure units (PPE / vaccines / kits — not agents). */
  stock: number;
};

/** Natural introduction / importation — never framed as an attack. */
export type SeedEvent = {
  id: EntityId;
  regionId: RegionId;
  day: number;
  initialExposed: number;
  label: string;
};

export type PolicyLevers = {
  /** 0 = none, 1 = strong distancing */
  distancing: number;
  schoolClosed: boolean;
  travelReduction: number;
  /** Vaccination / MCM rollout rate (fraction of pop / day). */
  campaignRate: number;
};

export type RegionState = {
  regionId: RegionId;
  S: number;
  E: number;
  I: number;
  R: number;
  hospitalized: number;
  deaths: number;
  incidence: number;
};

export type HospitalState = {
  hospitalId: EntityId;
  occupiedBeds: number;
  occupiedIcu: number;
  stress: number; // 0–1
};

/** What the sim can measure about a run. Every briefing objective and failure rule uses one. */
export type BriefingMetric =
  | "peak_hospital_stress" // highest bed stress in any drill hospital so far, 0-1
  | "peak_hospitalized" // highest number of people in hospital at once, all drill hospitals
  | "deaths" // cumulative deaths
  | "infectious" // people infectious right now
  | "supply_remaining_pct" // MCM units still in stock, % of the starting total
  | "distancing_lever"; // current physical-distancing setting, 0-1

export type BriefingCondition = {
  metric: BriefingMetric;
  comparator: "<=" | ">=";
  target: number;
  /** Judged on this sim day. Omitted means "at every moment". */
  byDay?: number;
};

export type BriefingObjective = BriefingCondition & {
  id: string;
  points: number;
};

/** Practice task for a sandbox: done or not done by the player, not measured by the sim. */
export type BriefingPractice = { id: string; text: string };

export type ScenarioBriefing = {
  /** Operation name shown as the briefing's headline. */
  codename: string;
  role: { title: string; reportsTo: string; authority: string[]; limits: string[] };
  /** Three to five measurable goals. Empty for a sandbox, which lists practice tasks instead. */
  objectives: BriefingObjective[];
  practice?: BriefingPractice[];
  phases: { name: string; fromDay: number; toDay: number; focus: string }[];
  /** The kinds of call the player will be making. */
  decisions: string[];
  durationDays: number;
  /** Exercise allowance. Illustrative game currency, not real funds. */
  allowance: { budgetMusd: number; teams: { name: string; count: number }[] };
  /** Objective points add up to the score; reaching the pass mark by the end passes the run. */
  scoring: { passMark: number };
  /** Any one of these ends the run as a failure. */
  failure: BriefingCondition[];
};

export type Scenario = {
  id: string;
  name: string;
  description: string;
  t0Utc: string;
  /** SEIR parameters (illustrative educational defaults). */
  beta: number;
  sigma: number;
  gamma: number;
  ifr: number;
  regions: Region[];
  hospitals: Hospital[];
  supplies: SupplyNode[];
  seeds: SeedEvent[];
  policy: PolicyLevers;
  briefing?: ScenarioBriefing;
};

export type WorldSnapshot = {
  time: SimTime;
  day: number;
  regions: RegionState[];
  hospitals: HospitalState[];
  totals: {
    infectious: number;
    hospitalized: number;
    deaths: number;
    recovered: number;
    supplyUnits: number;
  };
  policy: PolicyLevers;
};
