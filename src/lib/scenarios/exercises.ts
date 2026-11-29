/**
 * Hypothetical exercises. Every value is an exercise setting chosen for play and is
 * sourced to the BASTION specification, never to the literature.
 */

import type { ScenarioMeta } from "./meta";
import type { Sourced } from "./sources";

const EXERCISE_NOTE = "Exercise, not a real outbreak. Values are chosen for play and do not describe any real pathogen.";
const DESIGN = "Exercise value chosen for play; not a measurement.";

function d<T extends number | string>(value: T, display: string): Sourced<T> {
  return { value, display, sourceId: "bastion-spec-2026", derivation: DESIGN };
}

function seir(r0: number, latent: number, infectious: number, ifr: number, ifrDisplay: string) {
  return {
    tiles: [
      { key: "r0", label: "R0", value: d(r0, r0.toFixed(1)) },
      { key: "incubation", label: "Incubation", value: d(latent, `${latent.toFixed(1)} d`) },
      { key: "infectious", label: "Infectious", value: d(infectious, `${infectious.toFixed(1)} d`) },
      { key: "fatality", label: "Fatality", value: d(ifr, ifrDisplay) },
    ],
    model: {
      kind: "seir" as const,
      r0: d(r0, r0.toFixed(1)),
      latentDays: d(latent, `${latent.toFixed(1)} d`),
      infectiousDays: d(infectious, `${infectious.toFixed(1)} d`),
    },
  };
}

export const EXERCISE_SCENARIOS: readonly ScenarioMeta[] = [
  {
    id: "singapore-importation-2027",
    version: 1,
    kind: "authored",
    title: "Singapore Importation Drill",
    year: d(2027, "2027"),
    placeLabel: d("Singapore", "Singapore"),
    places: [
      { name: "Singapore", lat: 1.35, lng: 103.82 },
      { name: "London", lat: 51.51, lng: -0.13 },
      { name: "New York", lat: 40.71, lng: -74.01 },
    ],
    region: "asia_pacific",
    category: "hypothetical",
    verification: "exercise",
    transmission: "contagious",
    pathogen: { name: "Novel respiratory (exercise)" },
    difficulty: "hard",
    playMinutes: [20, 20],
    featured: true,
    routes: [
      { from: 0, to: 1, sourceId: "bastion-spec-2026" },
      { from: 0, to: 2, sourceId: "bastion-spec-2026" },
    ],
    summary: "A novel respiratory pathogen lands at a global air hub. Screen, trace and slow the onward flights.",
    briefingNote: EXERCISE_NOTE,
    ...seir(3.2, 4.0, 7.1, 0.004, "0.4%"),
    durationDays: 60,
  },
  {
    id: "munich-winter-surge-2027",
    version: 1,
    kind: "authored",
    title: "Munich Winter Surge",
    year: d(2027, "2027"),
    placeLabel: d("Munich, Germany", "Munich, Germany"),
    places: [{ name: "Munich", lat: 48.14, lng: 11.58 }],
    region: "europe",
    category: "hypothetical",
    verification: "exercise",
    transmission: "contagious",
    pathogen: { name: "Seasonal respiratory (exercise)" },
    difficulty: "medium",
    playMinutes: [15, 15],
    featured: true,
    routes: [],
    summary: "A mild strain meets full winter wards. Keep beds and staff ahead of the curve.",
    briefingNote: EXERCISE_NOTE,
    ...seir(1.5, 2.0, 3.0, 0.001, "0.1%"),
    durationDays: 60,
  },
  {
    id: "london-mass-gathering-2027",
    version: 1,
    kind: "authored",
    title: "London Mass-Gathering Drill",
    year: d(2027, "2027"),
    placeLabel: d("London, United Kingdom", "London, United Kingdom"),
    places: [
      { name: "London", lat: 51.51, lng: -0.13 },
      { name: "Paris", lat: 48.86, lng: 2.35 },
      { name: "New York", lat: 40.71, lng: -74.01 },
    ],
    region: "europe",
    category: "hypothetical",
    verification: "exercise",
    transmission: "contagious",
    pathogen: { name: "Novel respiratory (exercise)" },
    difficulty: "expert",
    playMinutes: [20, 25],
    featured: true,
    routes: [
      { from: 0, to: 1, sourceId: "bastion-spec-2026" },
      { from: 0, to: 2, sourceId: "bastion-spec-2026" },
    ],
    summary: "Visitors disperse after a major event. Find the clusters before they travel home.",
    briefingNote: EXERCISE_NOTE,
    ...seir(2.4, 3.0, 5.0, 0.002, "0.2%"),
    durationDays: 60,
  },
];
