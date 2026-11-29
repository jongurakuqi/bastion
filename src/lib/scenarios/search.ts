/**
 * Tabs, search, filters and sort over the registry. Pure and synchronous: the
 * whole registry is under 300 entries, so filtering runs well inside a frame.
 */

import {
  type Category,
  type Difficulty,
  type Era,
  type PlayTimeBucket,
  type RegionTag,
  type ScenarioMeta,
  type Transmission,
  DIFFICULTIES,
  eraOf,
  playTimeOf,
} from "./meta";

export type Tab = "featured" | "historical" | "hypothetical" | "saved" | "recent";
export const TABS: readonly Tab[] = ["featured", "historical", "hypothetical", "saved", "recent"];
export const TAB_LABELS: Record<Tab, string> = {
  featured: "Featured",
  historical: "Historical",
  hypothetical: "Hypothetical",
  saved: "Saved",
  recent: "Recent",
};

export type SortKey = "date" | "title" | "difficulty" | "time";
export const SORTS: readonly SortKey[] = ["date", "title", "difficulty", "time"];
export const SORT_LABELS: Record<SortKey, string> = {
  date: "Date",
  title: "Title",
  difficulty: "Difficulty",
  time: "Play time",
};

export type DashboardQuery = {
  tab: Tab;
  q: string;
  cat: Category | null;
  era: Era | null;
  region: RegionTag | null;
  pathogen: string | null;
  tx: Transmission | null;
  diff: Difficulty | null;
  time: PlayTimeBucket | null;
  /** The 270 catalog drills are included. Off hides them unless a search is typed. */
  drills: boolean;
  sort: SortKey;
};

export const DEFAULT_QUERY: DashboardQuery = Object.freeze({
  tab: "featured",
  q: "",
  cat: null,
  era: null,
  region: null,
  pathogen: null,
  tx: null,
  diff: null,
  time: null,
  drills: true,
  sort: "date",
});

/** Saved and recent scenario ids, newest first, from the runs store. */
export type TabLists = { saved: readonly string[]; recent: readonly string[] };

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/** Every whitespace-separated token must appear in the title, place or pathogen. */
export function matchesSearch(s: ScenarioMeta, q: string): boolean {
  const tokens = normalizeText(q).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const hay = normalizeText(
    [s.title, s.placeLabel.display, s.pathogen.name, ...s.places.map((p) => p.name)].join(" "),
  );
  return tokens.every((t) => hay.includes(t));
}

export function matchesFilters(s: ScenarioMeta, f: DashboardQuery): boolean {
  if (f.cat && s.category !== f.cat) return false;
  if (f.era && eraOf(s.year.value) !== f.era) return false;
  if (f.region && s.region !== f.region) return false;
  if (f.pathogen && s.pathogen.name !== f.pathogen) return false;
  if (f.tx && s.transmission !== f.tx) return false;
  if (f.diff && s.difficulty !== f.diff) return false;
  if (f.time && playTimeOf(s.playMinutes) !== f.time) return false;
  return true;
}

function drillsVisible(f: DashboardQuery): boolean {
  return f.drills || f.q.trim().length > 0;
}

function tabBase(all: readonly ScenarioMeta[], tab: Tab, f: DashboardQuery, lists: TabLists): ScenarioMeta[] {
  const byId = new Map(all.map((s) => [s.id, s] as const));
  const fromIds = (ids: readonly string[]) => ids.map((id) => byId.get(id)).filter((s): s is ScenarioMeta => !!s);
  const drills = drillsVisible(f);
  switch (tab) {
    case "featured":
      return all.filter((s) => (s.kind === "authored" ? s.featured : drills));
    case "historical":
      return all.filter((s) => s.category === "historical");
    case "hypothetical":
      return all.filter((s) => s.category === "hypothetical" && (s.kind === "authored" || drills));
    case "saved":
      return fromIds(lists.saved);
    case "recent":
      return fromIds(lists.recent);
  }
}

function sorted(list: ScenarioMeta[], sort: SortKey, keepOrder: boolean): ScenarioMeta[] {
  if (keepOrder) return list;
  const rank = new Map(list.map((s, i) => [s.id, i] as const));
  const tie = (a: ScenarioMeta, b: ScenarioMeta) => rank.get(a.id)! - rank.get(b.id)!;
  const authoredFirst = (a: ScenarioMeta, b: ScenarioMeta) => (a.kind === b.kind ? 0 : a.kind === "authored" ? -1 : 1);
  const cmp: Record<SortKey, (a: ScenarioMeta, b: ScenarioMeta) => number> = {
    date: (a, b) => b.year.value - a.year.value,
    title: (a, b) => a.title.localeCompare(b.title),
    difficulty: (a, b) => DIFFICULTIES.indexOf(a.difficulty) - DIFFICULTIES.indexOf(b.difficulty),
    time: (a, b) => a.playMinutes[1] - b.playMinutes[1],
  };
  return [...list].sort((a, b) => authoredFirst(a, b) || cmp[sort](a, b) || tie(a, b));
}

/** The cards for the active tab. Saved and Recent keep their newest-first order. */
export function runQuery(all: readonly ScenarioMeta[], f: DashboardQuery, lists: TabLists): ScenarioMeta[] {
  const base = tabBase(all, f.tab, f, lists).filter((s) => matchesSearch(s, f.q) && matchesFilters(s, f));
  return sorted(base, f.sort, f.tab === "saved" || f.tab === "recent");
}

/** Per-tab counts under the current search and filters. */
export function tabCounts(all: readonly ScenarioMeta[], f: DashboardQuery, lists: TabLists): Record<Tab, number> {
  const out = {} as Record<Tab, number>;
  for (const tab of TABS) {
    out[tab] = tabBase(all, tab, f, lists).filter((s) => matchesSearch(s, f.q) && matchesFilters(s, f)).length;
  }
  return out;
}
