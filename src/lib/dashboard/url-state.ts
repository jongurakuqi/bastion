/**
 * Dashboard view state <-> URL search params. Defaults are omitted so a fresh
 * dashboard has a clean URL; unknown or invalid values fall back to defaults.
 */

import { CATEGORIES, DIFFICULTIES, ERAS, PLAY_TIMES, REGION_TAGS, TRANSMISSIONS } from "../scenarios/meta";
import { type DashboardQuery, DEFAULT_QUERY, SORTS, TABS } from "../scenarios/search";

export type DashboardView = { query: DashboardQuery; sel: string | null };

export type UrlValidators = {
  pathogen: (name: string) => boolean;
  scenario: (id: string) => boolean;
};

const MAX_QUERY_LENGTH = 120;

function oneOf<T extends string>(allowed: readonly T[], raw: string | null): T | null {
  return raw !== null && (allowed as readonly string[]).includes(raw) ? (raw as T) : null;
}

type ParamsLike = { get(name: string): string | null };

export function parseView(params: ParamsLike, valid: UrlValidators): DashboardView {
  const pathogen = params.get("pathogen");
  const sel = params.get("sel");
  const query: DashboardQuery = {
    tab: oneOf(TABS, params.get("tab")) ?? DEFAULT_QUERY.tab,
    q: (params.get("q") ?? "").slice(0, MAX_QUERY_LENGTH),
    cat: oneOf(CATEGORIES, params.get("cat")),
    era: oneOf(ERAS, params.get("era")),
    region: oneOf(REGION_TAGS, params.get("region")),
    pathogen: pathogen && valid.pathogen(pathogen) ? pathogen : null,
    tx: oneOf(TRANSMISSIONS, params.get("tx")),
    diff: oneOf(DIFFICULTIES, params.get("diff")),
    time: oneOf(PLAY_TIMES, params.get("time")),
    drills: params.get("drills") !== "0",
    sort: oneOf(SORTS, params.get("sort")) ?? DEFAULT_QUERY.sort,
  };
  return { query, sel: sel && valid.scenario(sel) ? sel : null };
}

/** Stable key order, defaults omitted. Returns "" for the default view. */
export function serializeView(view: DashboardView): string {
  const { query: v, sel } = view;
  const p = new URLSearchParams();
  if (v.tab !== DEFAULT_QUERY.tab) p.set("tab", v.tab);
  if (v.q.trim()) p.set("q", v.q.slice(0, MAX_QUERY_LENGTH));
  if (v.cat) p.set("cat", v.cat);
  if (v.era) p.set("era", v.era);
  if (v.region) p.set("region", v.region);
  if (v.pathogen) p.set("pathogen", v.pathogen);
  if (v.tx) p.set("tx", v.tx);
  if (v.diff) p.set("diff", v.diff);
  if (v.time) p.set("time", v.time);
  if (!v.drills) p.set("drills", "0");
  if (v.sort !== DEFAULT_QUERY.sort) p.set("sort", v.sort);
  if (sel) p.set("sel", sel);
  return p.toString();
}

export function activeFilterCount(q: DashboardQuery): number {
  return [q.cat, q.era, q.region, q.pathogen, q.tx, q.diff, q.time].filter(Boolean).length + (q.drills ? 0 : 1);
}

export function clearFilters(q: DashboardQuery): DashboardQuery {
  return { ...q, cat: null, era: null, region: null, pathogen: null, tx: null, diff: null, time: null, drills: true };
}

/** Console hand-off. The console reads these three params on mount. */
export function consoleHref(scenarioId: string, seed: string, day: number): string {
  const p = new URLSearchParams({ s: scenarioId, seed, day: String(Math.max(0, Math.floor(day))) });
  return `/console?${p.toString()}`;
}
