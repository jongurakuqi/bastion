/**
 * Open illustrative regions / hospitals / supply nodes for preparedness drills.
 * Coordinates are public city/hospital-campus approximate locations.
 */

import type { Hospital, Region, Scenario, ScenarioBriefing, SupplyNode } from "./types";

export const REGIONS: Region[] = [
  { id: "nyc", name: "New York Metro", country: "USA", position: { lat: 40.71, lng: -74.0 }, population: 19_000_000, connectivity: 0.95 },
  { id: "lon", name: "London", country: "GBR", position: { lat: 51.51, lng: -0.13 }, population: 14_000_000, connectivity: 0.92 },
  { id: "par", name: "Paris", country: "FRA", position: { lat: 48.86, lng: 2.35 }, population: 12_000_000, connectivity: 0.88 },
  { id: "ber", name: "Berlin", country: "DEU", position: { lat: 52.52, lng: 13.41 }, population: 6_000_000, connectivity: 0.8 },
  { id: "sgp", name: "Singapore", country: "SGP", position: { lat: 1.35, lng: 103.82 }, population: 5_900_000, connectivity: 0.97 },
  { id: "nbo", name: "Nairobi", country: "KEN", position: { lat: -1.29, lng: 36.82 }, population: 5_000_000, connectivity: 0.7 },
  { id: "sao", name: "São Paulo", country: "BRA", position: { lat: -23.55, lng: -46.63 }, population: 22_000_000, connectivity: 0.85 },
  { id: "tyo", name: "Tokyo", country: "JPN", position: { lat: 35.68, lng: 139.76 }, population: 37_000_000, connectivity: 0.9 },
];

export const HOSPITALS: Hospital[] = [
  { id: "h_nyc_1", regionId: "nyc", name: "Metro General (illustrative)", position: { lat: 40.74, lng: -73.98 }, beds: 1200, icuBeds: 180 },
  { id: "h_lon_1", regionId: "lon", name: "Thames University Hospital (illustrative)", position: { lat: 51.52, lng: -0.12 }, beds: 900, icuBeds: 140 },
  { id: "h_par_1", regionId: "par", name: "Seine Academic Medical (illustrative)", position: { lat: 48.84, lng: 2.36 }, beds: 850, icuBeds: 120 },
  { id: "h_sgp_1", regionId: "sgp", name: "Harbour Medical Centre (illustrative)", position: { lat: 1.3, lng: 103.8 }, beds: 700, icuBeds: 110 },
  { id: "h_nbo_1", regionId: "nbo", name: "Rift Valley Teaching Hospital (illustrative)", position: { lat: -1.3, lng: 36.8 }, beds: 500, icuBeds: 60 },
  { id: "h_sao_1", regionId: "sao", name: "Paulista Central (illustrative)", position: { lat: -23.56, lng: -46.65 }, beds: 1100, icuBeds: 150 },
  { id: "h_tyo_1", regionId: "tyo", name: "Kanto Regional Medical (illustrative)", position: { lat: 35.7, lng: 139.75 }, beds: 1400, icuBeds: 200 },
  { id: "h_ber_1", regionId: "ber", name: "Spree Clinical Campus (illustrative)", position: { lat: 52.51, lng: 13.38 }, beds: 750, icuBeds: 100 },
];

export const SUPPLIES: SupplyNode[] = [
  { id: "s_eu", name: "EU MCM Logistics Hub (illustrative)", position: { lat: 50.85, lng: 4.35 }, kind: "hub", stock: 2_000_000 },
  { id: "s_us", name: "Atlantic Strategic Stockpile (illustrative)", position: { lat: 39.0, lng: -77.0 }, kind: "warehouse", stock: 3_500_000 },
  { id: "s_as", name: "Asia-Pacific Response Cache (illustrative)", position: { lat: 1.4, lng: 103.9 }, kind: "hub", stock: 1_800_000 },
  { id: "s_af", name: "East Africa Clinic Cache (illustrative)", position: { lat: -1.2, lng: 36.9 }, kind: "clinic_cache", stock: 400_000 },
];

/** The four levers every briefing's role can pull. Same wording in every scenario. */
const LEVER_AUTHORITY = [
  "Set physical distancing (0–100%)",
  "Close or reopen schools",
  "Reduce travel between regions (0–100%)",
  "Set the vaccination / countermeasure campaign rate",
];

function baseScenario(
  id: string,
  name: string,
  description: string,
  seeds: Scenario["seeds"],
  policy: Scenario["policy"],
  briefing: ScenarioBriefing
): Scenario {
  return {
    id,
    name,
    description,
    t0Utc: new Date().toISOString(),
    // Illustrative SEIR defaults (educational).
    beta: 0.45,
    sigma: 0.2,
    gamma: 0.12,
    ifr: 0.004,
    regions: REGIONS,
    hospitals: HOSPITALS,
    supplies: SUPPLIES,
    seeds,
    policy,
    briefing,
  };
}

export function demoImportationWave(): Scenario {
  return baseScenario(
    "import_wave",
    "Importation wave — multi-city",
    "Civilian drill: sequential natural importations into high-connectivity metros. Practice hospital surge and MCM logistics.",
    [
      { id: "seed1", regionId: "sgp", day: 0, initialExposed: 220, label: "Importation — Singapore" },
      { id: "seed2", regionId: "lon", day: 2, initialExposed: 180, label: "Importation — London" },
      { id: "seed3", regionId: "nyc", day: 4, initialExposed: 200, label: "Importation — New York" },
    ],
    { distancing: 0.15, schoolClosed: false, travelReduction: 0.05, campaignRate: 0.0005 },
    {
      codename: "Operation Relay",
      role: {
        title: "Regional Preparedness Coordinator",
        reportsTo: "National health emergency committee (exercise)",
        authority: LEVER_AUTHORITY,
        limits: [
          "The scenario decides where and when new importations land",
          "No powers beyond the four levers",
        ],
      },
      objectives: [
        { id: "stress", metric: "peak_hospital_stress", comparator: "<=", target: 0.85, points: 25 },
        { id: "deaths", metric: "deaths", comparator: "<=", target: 150, byDay: 60, points: 25 },
        { id: "infectious", metric: "infectious", comparator: "<=", target: 8000, byDay: 60, points: 25 },
        { id: "stock", metric: "supply_remaining_pct", comparator: ">=", target: 95, byDay: 60, points: 25 },
      ],
      phases: [
        { name: "Importation", fromDay: 0, toDay: 4, focus: "Three metros are seeded one after another. Read the early curves." },
        { name: "Local spread", fromDay: 5, toDay: 25, focus: "Cases compound; the first hospital pressure appears." },
        { name: "Peak pressure", fromDay: 26, toDay: 45, focus: "Beds and ICU are tested. Your levers decide how high the peak goes." },
        { name: "Settlement", fromDay: 46, toDay: 60, focus: "Hold the line and spend stock with care." },
      ],
      decisions: [
        "When to tighten distancing as a curve bends upward",
        "Whether to close schools early or late",
        "How hard to cut travel out of seeded metros",
        "How fast to run the campaign against the stock you hold",
      ],
      durationDays: 60,
      allowance: {
        budgetMusd: 120,
        teams: [
          { name: "Rapid-response teams", count: 12 },
          { name: "Mobile vaccination teams", count: 8 },
          { name: "Hospital liaison officers", count: 6 },
        ],
      },
      scoring: { passMark: 75 },
      failure: [
        { metric: "peak_hospital_stress", comparator: ">=", target: 1 },
        { metric: "deaths", comparator: ">=", target: 1000 },
        { metric: "supply_remaining_pct", comparator: "<=", target: 70 },
      ],
    }
  );
}

export function demoHospitalSurge(): Scenario {
  return baseScenario(
    "hospital_surge",
    "Hospital surge stress test",
    "Concentrated early exposure in one metro to stress bed/ICU capacity and supply burn.",
    [{ id: "seed_nyc", regionId: "nyc", day: 0, initialExposed: 4_500, label: "Cluster — New York Metro" }],
    { distancing: 0.2, schoolClosed: false, travelReduction: 0.1, campaignRate: 0.001 },
    {
      codename: "Operation Overflow",
      role: {
        title: "Metro Hospital Surge Commander",
        reportsTo: "State emergency operations centre (exercise)",
        authority: LEVER_AUTHORITY,
        limits: [
          "Beds are fixed: you cannot add capacity, only slow the load",
          "No powers beyond the four levers",
        ],
      },
      objectives: [
        { id: "hospitalized", metric: "peak_hospitalized", comparator: "<=", target: 2500, points: 30 },
        { id: "deaths", metric: "deaths", comparator: "<=", target: 500, byDay: 60, points: 30 },
        { id: "infectious", metric: "infectious", comparator: "<=", target: 15000, byDay: 60, points: 25 },
        { id: "stock", metric: "supply_remaining_pct", comparator: ">=", target: 95, byDay: 60, points: 15 },
      ],
      phases: [
        { name: "Shock", fromDay: 0, toDay: 7, focus: "A large cluster is already exposed. Beds start filling within days." },
        { name: "Spillover", fromDay: 8, toDay: 30, focus: "Admissions outrun beds. How steep the climb is depends on you." },
        { name: "Plateau or peak", fromDay: 31, toDay: 60, focus: "Carry the load and protect countermeasure stock." },
      ],
      decisions: [
        "How early and how hard to apply distancing",
        "Whether to cut travel out of the metro",
        "How fast to push the campaign while stock lasts",
      ],
      durationDays: 60,
      allowance: {
        budgetMusd: 90,
        teams: [
          { name: "Rapid-response teams", count: 8 },
          { name: "Mobile vaccination teams", count: 6 },
          { name: "Hospital liaison officers", count: 4 },
        ],
      },
      scoring: { passMark: 70 },
      failure: [
        { metric: "deaths", comparator: ">=", target: 2000 },
        { metric: "infectious", comparator: ">=", target: 100000 },
        { metric: "supply_remaining_pct", comparator: "<=", target: 70 },
      ],
    }
  );
}

export function demoPolicyDrill(): Scenario {
  return baseScenario(
    "policy_drill",
    "Policy drill — strong NPIs + campaign",
    "Compare containment with stronger distancing, travel reduction, and faster MCM campaign.",
    [
      { id: "seed_a", regionId: "par", day: 0, initialExposed: 60, label: "Importation — Paris" },
      { id: "seed_b", regionId: "ber", day: 2, initialExposed: 40, label: "Importation — Berlin" },
    ],
    { distancing: 0.7, schoolClosed: true, travelReduction: 0.55, campaignRate: 0.008 },
    {
      codename: "Operation Lightest Touch",
      role: {
        title: "Policy Analyst, Preparedness Unit",
        reportsTo: "Director of public health preparedness (exercise)",
        authority: LEVER_AUTHORITY,
        limits: [
          "Strong measures are already on; relaxing them is your call and your risk",
          "No powers beyond the four levers",
        ],
      },
      objectives: [
        { id: "stress", metric: "peak_hospital_stress", comparator: "<=", target: 0.85, points: 25 },
        { id: "deaths", metric: "deaths", comparator: "<=", target: 60, byDay: 90, points: 25 },
        { id: "infectious", metric: "infectious", comparator: "<=", target: 1500, byDay: 90, points: 25 },
        { id: "distancing", metric: "distancing_lever", comparator: "<=", target: 0.5, byDay: 90, points: 25 },
      ],
      phases: [
        { name: "Baseline", fromDay: 0, toDay: 14, focus: "Strong measures are already on. Read how the curve behaves." },
        { name: "Relax and test", fromDay: 15, toDay: 60, focus: "Loosen levers one at a time and watch what moves." },
        { name: "Hold", fromDay: 61, toDay: 90, focus: "Prove the lighter policy holds." },
      ],
      decisions: [
        "Which lever to relax first, and by how much",
        "Whether schools can reopen",
        "How much of the campaign rate is worth its stock",
      ],
      durationDays: 90,
      allowance: {
        budgetMusd: 60,
        teams: [
          { name: "Rapid-response teams", count: 6 },
          { name: "Mobile vaccination teams", count: 4 },
          { name: "Hospital liaison officers", count: 3 },
        ],
      },
      scoring: { passMark: 75 },
      failure: [
        { metric: "peak_hospital_stress", comparator: ">=", target: 1 },
        { metric: "deaths", comparator: ">=", target: 150 },
      ],
    }
  );
}

export function blankPreparedness(): Scenario {
  return baseScenario(
    "sandbox",
    "Sandbox — no active seeds",
    "Empty civilian sandbox. Adjust policy levers; add seeds via scenario picker presets.",
    [],
    { distancing: 0, schoolClosed: false, travelReduction: 0, campaignRate: 0 },
    {
      codename: "Sandbox",
      role: {
        title: "Exercise Analyst",
        reportsTo: "",
        authority: LEVER_AUTHORITY,
        limits: ["Nothing spreads here: there are no seeds, so the levers have nothing to act on"],
      },
      objectives: [],
      practice: [
        { id: "search", text: "Find a city with the search box and fly to it" },
        { id: "view", text: "Switch between the 3D globe and the 2D map" },
        { id: "levers", text: "Open Policy levers and move each one once" },
        { id: "load", text: "Load a seeded scenario from the Scenarios panel" },
      ],
      phases: [],
      decisions: ["Nothing is scored here, so explore freely"],
      durationDays: 0,
      allowance: { budgetMusd: 0, teams: [] },
      scoring: { passMark: 0 },
      failure: [],
    }
  );
}
