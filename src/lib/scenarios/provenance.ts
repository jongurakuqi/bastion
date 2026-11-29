/**
 * Provenance rules. A scenario may be shown as "Confirmed" only when every value
 * it displays is tied to a published source with a locator and the passage it
 * was read from. Run by scripts/dashboard-provenance-check.ts.
 */

import type { ScenarioMeta } from "./meta";
import { type Sourced, sourceById } from "./sources";

export type ProvenanceIssue = { scenarioId: string; path: string; problem: string };

function isSourced(x: unknown): x is Sourced {
  const s = x as Sourced;
  return !!s && typeof s === "object" && "sourceId" in s && "display" in s && "value" in s;
}

function walk(node: unknown, path: string, visit: (value: unknown, path: string) => void): void {
  visit(node, path);
  if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k, visit);
  }
}

const LONG_DASH = /[\u2013\u2014]/;

export function checkScenario(s: ScenarioMeta): ProvenanceIssue[] {
  const issues: ProvenanceIssue[] = [];
  const add = (path: string, problem: string) => issues.push({ scenarioId: s.id, path, problem });
  const confirmed = s.verification === "confirmed";

  if (confirmed && s.category !== "historical") add("verification", "only historical scenarios can be Confirmed");
  if (s.category === "hypothetical" && s.verification !== "exercise") add("verification", "hypothetical scenarios must be labelled Exercise");
  if (s.tiles.length !== 4) add("tiles", `expected 4 parameter tiles, found ${s.tiles.length}`);

  walk(s, "", (value, path) => {
    if (typeof value === "string" && LONG_DASH.test(value)) add(path, "contains a long dash");
    if (!isSourced(value)) return;
    const src = sourceById(value.sourceId);
    if (!src) {
      add(path, `unknown source "${value.sourceId}"`);
      return;
    }
    if (!src.doi && !src.url) add(path, `source "${src.id}" has no DOI or URL`);
    if (!src.retrieved) add(path, `source "${src.id}" has no retrieved date`);
    if (value.range) {
      const [lo, hi] = value.range;
      if (typeof value.value !== "number" || lo > hi || value.value < lo || value.value > hi) {
        add(path, `value ${String(value.value)} outside its range [${lo}, ${hi}]`);
      }
    }
    if (confirmed) {
      if (src.kind === "design") add(path, `confirmed scenario uses design source "${src.id}"`);
      if (!value.quote || value.quote.trim().length < 12) add(path, "confirmed value has no source passage");
    } else if (!value.quote && !value.derivation) {
      add(path, "value has neither a source passage nor a stated derivation");
    }
  });

  for (const [i, r] of s.routes.entries()) {
    const src = sourceById(r.sourceId);
    if (!src) add(`routes.${i}`, `unknown source "${r.sourceId}"`);
    else if (confirmed && src.kind === "design") add(`routes.${i}`, "confirmed route uses a design source");
    if (!s.places[r.from] || !s.places[r.to]) add(`routes.${i}`, "route endpoint missing from places");
  }

  if (confirmed) {
    const free: [string, string][] = [
      ["title", s.title.replace(s.year.display, "")],
      ["summary", s.summary],
      ["briefingNote", s.briefingNote],
    ];
    for (const [path, text] of free) {
      if (/\d/.test(text)) add(path, "free text in a confirmed scenario contains a number with no source");
    }
  }
  return issues;
}

export function checkAll(list: readonly ScenarioMeta[]): ProvenanceIssue[] {
  const issues = list.flatMap(checkScenario);
  const seen = new Set<string>();
  for (const s of list) {
    if (seen.has(s.id)) issues.push({ scenarioId: s.id, path: "id", problem: "duplicate id" });
    seen.add(s.id);
  }
  return issues;
}

/** Counts distinct sources behind a scenario's displayed values. */
export function sourceCount(s: ScenarioMeta): number {
  const ids = new Set<string>();
  walk(s, "", (value) => {
    if (isSourced(value)) ids.add(value.sourceId);
  });
  for (const r of s.routes) ids.add(r.sourceId);
  return ids.size;
}
