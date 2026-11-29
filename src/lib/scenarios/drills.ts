/**
 * The 270 generated preparedness drills from the console catalog, described in
 * dashboard terms. Their rates are catalog design values, sourced to the catalog.
 */

import { EXERCISES } from "../preparedness/catalog";
import { REGIONS } from "../preparedness/scenarios";
import type { Difficulty, RegionTag, ScenarioMeta } from "./meta";
import type { Sourced } from "./sources";

const REGION_TAG: Record<string, RegionTag> = {
  nyc: "americas",
  sao: "americas",
  lon: "europe",
  par: "europe",
  ber: "europe",
  sgp: "asia_pacific",
  tyo: "asia_pacific",
  nbo: "africa",
};

const DESIGN = "Catalog drill setting; not a measurement.";

function c<T extends number | string>(value: T, display: string): Sourced<T> {
  return { value, display, sourceId: "bastion-catalog", derivation: DESIGN };
}

/** Catalog names and copy use a long dash; the dashboard never shows one. */
export function sanitizeDashes(text: string): string {
  return text.replace(/\s*[\u2013\u2014]\s*/g, " - ");
}

function difficultyFor(people: number): Difficulty {
  if (people <= 200) return "medium";
  if (people <= 1000) return "hard";
  return "expert";
}

function buildDrills(): ScenarioMeta[] {
  const year = Number(EXERCISES[0]?.t0Utc.slice(0, 4) ?? 2026);
  return EXERCISES.map((ex) => {
    const seedRegions = ex.seeds.map((s) => REGIONS.find((r) => r.id === s.regionId)!);
    const home = seedRegions[0]!;
    const r0 = ex.beta / ex.gamma;
    const latent = 1 / ex.sigma;
    const infectious = 1 / ex.gamma;
    const people = ex.seeds[0]?.initialExposed ?? 0;
    return {
      id: ex.id,
      version: 1,
      kind: "drill",
      title: sanitizeDashes(ex.name),
      year: c(year, String(year)),
      placeLabel: c(`${home.name}, ${home.country}`, `${home.name}, ${home.country}`),
      places: seedRegions.map((r) => ({ name: r.name, lat: r.position.lat, lng: r.position.lng })),
      region: REGION_TAG[home.id] ?? "europe",
      category: "hypothetical",
      verification: "exercise",
      transmission: "contagious",
      pathogen: { name: "Drill respiratory (exercise)" },
      difficulty: difficultyFor(people),
      playMinutes: [10, 15],
      featured: false,
      routes: seedRegions.length > 1 ? [{ from: 0, to: 1, sourceId: "bastion-catalog" }] : [],
      summary: sanitizeDashes(ex.description),
      briefingNote: "Exercise, not a historical outbreak. A generated drill from the preparedness catalog.",
      tiles: [
        { key: "r0", label: "R0", value: c(r0, r0.toFixed(2)) },
        { key: "incubation", label: "Incubation", value: c(latent, `${latent.toFixed(1)} d`) },
        { key: "infectious", label: "Infectious", value: c(infectious, `${infectious.toFixed(1)} d`) },
        { key: "fatality", label: "Fatality", value: c(ex.ifr, `${(ex.ifr * 100).toFixed(1)}%`) },
      ],
      model: {
        kind: "seir",
        r0: c(r0, r0.toFixed(2)),
        latentDays: c(latent, `${latent.toFixed(1)} d`),
        infectiousDays: c(infectious, `${infectious.toFixed(1)} d`),
      },
      durationDays: ex.briefing?.durationDays ?? 60,
    } satisfies ScenarioMeta;
  });
}

export const DRILL_SCENARIOS: readonly ScenarioMeta[] = buildDrills();
