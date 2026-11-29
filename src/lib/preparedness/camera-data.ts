/**
 * Data behind the navigation widget: which outbreaks to jump to, and what the
 * "go to country or city" box can find. No map or DOM code in here.
 */

import { MAJOR_CITIES, cityCenter, formatCityPop } from "./major-cities";
import type { Scenario } from "./types";
import { snapshotAt } from "./world-state";

const DAY = 86400;

export type HotspotRow = {
  id: string;
  name: string;
  lng: number;
  lat: number;
  growth: number;
  infectious: number;
};

/**
 * Regions ranked by how fast their outbreak grew over the last simulated day.
 * "Cases" is infectious plus exposed, so a freshly seeded region already counts.
 * The +50 floor keeps a region going from 1 to 3 cases from outranking a metro
 * that really is exploding.
 */
export function rankHotspots(scenario: Scenario, simTimeSec: number): HotspotRow[] {
  const now = snapshotAt(scenario, simTimeSec);
  const before = snapshotAt(scenario, Math.max(0, simTimeSec - DAY));
  const prevById = new Map(before.regions.map((r) => [r.regionId, r]));
  const rows: HotspotRow[] = [];
  for (const meta of scenario.regions) {
    const st = now.regions.find((r) => r.regionId === meta.id);
    if (!st) continue;
    const cases = st.I + st.E;
    if (cases < 1) continue;
    const prev = prevById.get(meta.id);
    const prevCases = prev ? prev.I + prev.E : 0;
    rows.push({
      id: meta.id,
      name: meta.name,
      lng: meta.position.lng,
      lat: meta.position.lat,
      growth: (cases - prevCases) / (prevCases + 50),
      infectious: st.I,
    });
  }
  rows.sort((a, b) => b.growth - a.growth || b.infectious - a.infectious);
  return rows.slice(0, 5);
}

export type Place = {
  kind: "city" | "region" | "country";
  id: string;
  label: string;
  sub: string;
  lng: number;
  lat: number;
  /** Camera zoom to land on. */
  zoom: number;
  weight: number;
};

export type CountryEntry = { name: string; lng: number; lat: number };

function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function buildPlaceIndex(scenario: Scenario, countries: CountryEntry[]): Place[] {
  const out: Place[] = [];
  for (const c of MAJOR_CITIES) {
    const center = cityCenter(c);
    out.push({
      kind: "city",
      id: c.id,
      label: c.name,
      sub: `${c.country} · ${formatCityPop(c.population)}`,
      lng: center.lng,
      lat: center.lat,
      zoom: 12,
      weight: Math.log10(c.population),
    });
  }
  for (const r of scenario.regions) {
    out.push({
      kind: "region",
      id: r.id,
      label: r.name,
      sub: `Drill region · ${r.country}`,
      lng: r.position.lng,
      lat: r.position.lat,
      zoom: 6,
      weight: 5,
    });
  }
  for (const c of countries) {
    out.push({
      kind: "country",
      id: c.name,
      label: c.name,
      sub: "Country",
      lng: c.lng,
      lat: c.lat,
      zoom: 4,
      weight: 4,
    });
  }
  return out;
}

/** Prefix matches first, then word starts, then anywhere. Keeps one row per label and kind. */
export function searchPlaces(index: Place[], query: string, limit = 8): Place[] {
  const q = norm(query);
  if (q.length === 0) return [];
  const scored: { p: Place; s: number }[] = [];
  for (const p of index) {
    const name = norm(p.label);
    let s = -1;
    if (name === q) s = 0;
    else if (name.startsWith(q)) s = 1;
    else if (name.split(/[\s-]+/).some((w) => w.startsWith(q))) s = 2;
    else if (name.includes(q)) s = 3;
    else if (p.kind === "city" && norm(p.sub).startsWith(q)) s = 4;
    if (s >= 0) scored.push({ p, s });
  }
  scored.sort((a, b) => a.s - b.s || b.p.weight - a.p.weight || a.p.label.localeCompare(b.p.label));
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const { p } of scored) {
    const key = `${p.kind}:${norm(p.label)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
    if (out.length >= limit) break;
  }
  return out;
}
