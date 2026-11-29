/**
 * The shared scenario registry. Authored scenarios (exercises and confirmed
 * historical starting conditions) lead; the 270 catalog drills follow.
 */

import { DRILL_SCENARIOS } from "./drills";
import { EXERCISE_SCENARIOS } from "./exercises";
import { HISTORICAL_SCENARIOS } from "./historical";
import type { ScenarioMeta } from "./meta";

function byId(list: readonly ScenarioMeta[], id: string): ScenarioMeta {
  const found = list.find((s) => s.id === id);
  if (!found) throw new Error(`registry: missing authored scenario ${id}`);
  return found;
}

const AUTHORED_ORDER = [
  "singapore-importation-2027",
  "sars-toronto-2003",
  "ebola-west-africa-2014",
  "sverdlovsk-anthrax-1979",
  "h1n1-mexico-2009",
  "influenza-1918-autumn",
  "munich-winter-surge-2027",
  "london-mass-gathering-2027",
  "covid-lombardy-2020",
  "cholera-haiti-2010",
  "plague-madagascar-2017",
] as const;

const authoredPool = [...EXERCISE_SCENARIOS, ...HISTORICAL_SCENARIOS];

export const AUTHORED_SCENARIOS: readonly ScenarioMeta[] = Object.freeze(AUTHORED_ORDER.map((id) => byId(authoredPool, id)));

export const SCENARIOS: readonly ScenarioMeta[] = Object.freeze([...AUTHORED_SCENARIOS, ...DRILL_SCENARIOS]);

export const DEFAULT_SCENARIO_ID = AUTHORED_ORDER[0];

const INDEX = new Map(SCENARIOS.map((s) => [s.id, s] as const));

export function scenarioById(id: string | null | undefined): ScenarioMeta | undefined {
  return id ? INDEX.get(id) : undefined;
}

export function pathogenNames(): string[] {
  return [...new Set(SCENARIOS.map((s) => s.pathogen.name))].sort((a, b) => a.localeCompare(b));
}
