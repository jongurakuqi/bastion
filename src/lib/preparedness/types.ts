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
