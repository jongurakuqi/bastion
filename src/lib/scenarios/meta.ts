import type { Sourced } from "./sources";

export type Category = "historical" | "hypothetical";
export type Verification = "confirmed" | "exercise";
export type Transmission = "contagious" | "point_exposure";
export type Difficulty = "medium" | "hard" | "expert";
export type RegionTag = "africa" | "americas" | "asia_pacific" | "europe";
export type Era = "pre_1950" | "1950_1999" | "2000s" | "2010s" | "2020s";
export type PlayTimeBucket = "short" | "medium" | "long";

export const CATEGORIES: readonly Category[] = ["historical", "hypothetical"];
export const TRANSMISSIONS: readonly Transmission[] = ["contagious", "point_exposure"];
export const DIFFICULTIES: readonly Difficulty[] = ["medium", "hard", "expert"];
export const REGION_TAGS: readonly RegionTag[] = ["africa", "americas", "asia_pacific", "europe"];
export const ERAS: readonly Era[] = ["pre_1950", "1950_1999", "2000s", "2010s", "2020s"];
export const PLAY_TIMES: readonly PlayTimeBucket[] = ["short", "medium", "long"];

export const LABELS = {
  category: { historical: "Historical", hypothetical: "Hypothetical" },
  transmission: { contagious: "Contagious", point_exposure: "Point exposure" },
  difficulty: { medium: "Medium", hard: "Hard", expert: "Expert" },
  region: { africa: "Africa", americas: "Americas", asia_pacific: "Asia-Pacific", europe: "Europe" },
  era: { pre_1950: "Before 1950", "1950_1999": "1950-1999", "2000s": "2000s", "2010s": "2010s", "2020s": "2020s" },
  playTime: { short: "Up to 15 min", medium: "16-20 min", long: "Over 20 min" },
  verification: { confirmed: "Confirmed", exercise: "Exercise" },
} as const;

export type Place = { name: string; lat: number; lng: number };

/** An importation route from `places[from]` to `places[to]`. */
export type Route = { from: number; to: number; sourceId: string };

/** One parameter tile under the globe. */
export type Tile = { key: string; label: string; value: Sourced };

/** Inputs to the baseline SEIR projection. */
export type SeirModel = {
  kind: "seir";
  r0: Sourced<number>;
  latentDays: Sourced<number>;
  infectiousDays: Sourced<number>;
};

/** Inputs to the case-onset curve for a single common exposure. */
export type OnsetModel = {
  kind: "onset";
  /** Median incubation in days (log-normal). */
  medianDays: Sourced<number>;
  /** Geometric standard deviation of the log-normal, a dimensionless factor. */
  dispersion: Sourced<number>;
  cases: Sourced<number>;
};

export type ScenarioMeta = {
  id: string;
  version: number;
  /** "authored" scenarios lead every tab; "drill" is one of the 270 generated exercises. */
  kind: "authored" | "drill";
  title: string;
  year: Sourced<number>;
  placeLabel: Sourced<string>;
  places: Place[];
  region: RegionTag;
  category: Category;
  verification: Verification;
  transmission: Transmission;
  pathogen: { name: string; profileId?: string };
  difficulty: Difficulty;
  playMinutes: [number, number];
  featured: boolean;
  routes: Route[];
  /** Card text: one or two sentences, responder-side. */
  summary: string;
  /** Shown above the briefing hand-off. Historical scenarios say they are a starting condition. */
  briefingNote: string;
  tiles: Tile[];
  model: SeirModel | OnsetModel;
  /** Days of play, used for "Day n of m". */
  durationDays: number;
};

export function eraOf(year: number): Era {
  if (year < 1950) return "pre_1950";
  if (year < 2000) return "1950_1999";
  if (year < 2010) return "2000s";
  if (year < 2020) return "2010s";
  return "2020s";
}

export function playTimeOf(minutes: [number, number]): PlayTimeBucket {
  const hi = minutes[1];
  if (hi <= 15) return "short";
  if (hi <= 20) return "medium";
  return "long";
}

export function formatPlayTime(minutes: [number, number]): string {
  return minutes[0] === minutes[1] ? `${minutes[0]} min` : `${minutes[0]}-${minutes[1]} min`;
}
