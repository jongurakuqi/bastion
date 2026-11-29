/**
 * Builds the console `Scenario` for a registry entry, so the console runs the
 * same parameters the dashboard showed.
 */

import { exerciseById } from "../preparedness/catalog";
import { demoImportationWave } from "../preparedness/scenarios";
import type { Hospital, Region, Scenario, ScenarioBriefing, SupplyNode } from "../preparedness/types";
import type { ScenarioMeta } from "./meta";
import { scenarioById } from "./registry";

/** Population of the single fully mixed region used for historical starting conditions. Illustrative. */
export const MODEL_POPULATION = 1_000_000;
export const MODEL_SEED = 10;

const NO_POLICY = { distancing: 0, schoolClosed: false, travelReduction: 0, campaignRate: 0 };

function t0For(meta: ScenarioMeta): string {
  return `${meta.year.value}-01-01T00:00:00Z`;
}

function briefingFor(meta: ScenarioMeta, people: number): ScenarioBriefing {
  const days = meta.durationDays;
  const third = Math.max(1, Math.round(days / 3));
  return {
    codename: meta.title,
    role: {
      title: "Outbreak Response Coordinator",
      reportsTo: meta.category === "historical" ? "Health emergency committee" : "National health emergency committee (exercise)",
      authority: [
        "Set physical distancing (0-100%)",
        "Close or reopen schools",
        "Reduce travel between regions (0-100%)",
        "Set the vaccination / countermeasure campaign rate",
      ],
      limits: [meta.briefingNote, "No powers beyond the four levers"],
    },
    objectives: [
      { id: "stress", metric: "peak_hospital_stress", comparator: "<=", target: 0.85, points: 50 },
      { id: "infectious", metric: "infectious", comparator: "<=", target: Math.round(people * 0.01), byDay: days, points: 50 },
    ],
    phases: [
      { name: "Detection", fromDay: 0, toDay: third, focus: meta.summary },
      { name: "Response", fromDay: third + 1, toDay: third * 2, focus: "Beds and staff are tested. Adjust the levers as the curve moves." },
      { name: "Settlement", fromDay: third * 2 + 1, toDay: days, focus: `Hold the line through day ${days}.` },
    ],
    decisions: ["When to move distancing", "Whether to close schools", "How hard to cut travel", "How fast to spend the countermeasure stock"],
    durationDays: days,
    allowance: { budgetMusd: 80, teams: [{ name: "Rapid-response teams", count: 8 }] },
    scoring: { passMark: 75 },
    failure: [{ metric: "peak_hospital_stress", comparator: ">=", target: 1 }],
  };
}

function singleRegion(meta: ScenarioMeta): { region: Region; hospitals: Hospital[]; supplies: SupplyNode[] } {
  const place = meta.places[0]!;
  const region: Region = {
    id: "model",
    name: place.name,
    country: `${meta.placeLabel.display} (model population, illustrative)`,
    position: { lat: place.lat, lng: place.lng },
    population: MODEL_POPULATION,
    connectivity: 1,
  };
  const hospitals: Hospital[] = [
    {
      id: "model-hospital",
      regionId: region.id,
      name: "Referral hospitals (illustrative)",
      position: region.position,
      beds: 2500,
      icuBeds: 250,
    },
  ];
  const supplies: SupplyNode[] = [
    { id: "model-stock", name: "Regional stockpile (illustrative)", position: region.position, kind: "warehouse", stock: 100000 },
  ];
  return { region, hospitals, supplies };
}

/**
 * - Drills: the catalog scenario itself.
 * - Singapore drill: the existing importation demo, with the exercise rates.
 * - Point exposure: one exposed group, no onward spread (beta 0).
 * - Everything else: one fully mixed model region seeded at day 0.
 */
export function playableScenario(meta: ScenarioMeta): Scenario {
  if (meta.kind === "drill") {
    const ex = exerciseById(meta.id);
    if (!ex) throw new Error(`playable: missing drill ${meta.id}`);
    return ex;
  }

  if (meta.model.kind === "onset") {
    const { region, hospitals, supplies } = singleRegion(meta);
    const cases = meta.model.cases.value;
    const deaths = meta.tiles.find((t) => t.key === "deaths")?.value.value;
    return {
      id: meta.id,
      name: meta.title,
      description: meta.summary,
      t0Utc: t0For(meta),
      beta: 0,
      // Mean incubation 14.2 d (Brookmeyer 2001); onset to death about 3 d (Meselson 1994).
      sigma: 1 / 14.2,
      gamma: 1 / 3,
      ifr: typeof deaths === "number" ? deaths / cases : 0,
      regions: [region],
      hospitals,
      supplies,
      seeds: [{ id: "exposure", regionId: region.id, day: 0, initialExposed: cases, label: "Common exposure" }],
      policy: NO_POLICY,
      briefing: briefingFor(meta, cases),
    };
  }

  const gamma = 1 / meta.model.infectiousDays.value;
  const rates = {
    beta: meta.model.r0.value * gamma,
    sigma: 1 / meta.model.latentDays.value,
    gamma,
    ifr: Number(meta.tiles.find((t) => t.key === "fatality")?.value.value ?? 0),
  };

  if (meta.id === "singapore-importation-2027") {
    const demo = demoImportationWave();
    const people = demo.regions.reduce((a, r) => a + r.population, 0);
    return {
      ...demo,
      ...rates,
      id: meta.id,
      name: meta.title,
      description: meta.summary,
      t0Utc: t0For(meta),
      briefing: briefingFor(meta, people),
    };
  }

  const { region, hospitals, supplies } = singleRegion(meta);
  return {
    id: meta.id,
    name: meta.title,
    description: meta.summary,
    t0Utc: t0For(meta),
    ...rates,
    regions: [region],
    hospitals,
    supplies,
    seeds: [{ id: "seed", regionId: region.id, day: 0, initialExposed: MODEL_SEED, label: "Initial cases" }],
    policy: NO_POLICY,
    briefing: briefingFor(meta, MODEL_POPULATION),
  };
}

export function playableById(id: string | null | undefined): Scenario | undefined {
  const meta = scenarioById(id);
  return meta ? playableScenario(meta) : undefined;
}
