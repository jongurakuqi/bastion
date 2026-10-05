/**
 * Open illustrative regions / hospitals / supply nodes for preparedness drills.
 * Coordinates are public city/hospital-campus approximate locations.
 */

import type { Hospital, Region, Scenario, SupplyNode } from "./types";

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

function baseScenario(
  id: string,
  name: string,
  description: string,
  seeds: Scenario["seeds"],
  policy: Scenario["policy"]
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
    { distancing: 0.15, schoolClosed: false, travelReduction: 0.05, campaignRate: 0.0005 }
  );
}

export function demoHospitalSurge(): Scenario {
  return baseScenario(
    "hospital_surge",
    "Hospital surge stress test",
    "Concentrated early exposure in one metro to stress bed/ICU capacity and supply burn.",
    [{ id: "seed_nyc", regionId: "nyc", day: 0, initialExposed: 4_500, label: "Cluster — New York Metro" }],
    { distancing: 0.2, schoolClosed: false, travelReduction: 0.1, campaignRate: 0.001 }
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
    { distancing: 0.7, schoolClosed: true, travelReduction: 0.55, campaignRate: 0.008 }
  );
}

export function blankPreparedness(): Scenario {
  return baseScenario(
    "sandbox",
    "Sandbox — no active seeds",
    "Empty civilian sandbox. Adjust policy levers; add seeds via scenario picker presets.",
    [],
    { distancing: 0, schoolClosed: false, travelReduction: 0, campaignRate: 0 }
  );
}
