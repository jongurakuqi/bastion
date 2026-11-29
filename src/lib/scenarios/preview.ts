/**
 * The numbers and sources the command dashboard shows for one scenario.
 * The briefing reads this same module, so the two screens cannot drift.
 */

import type { ScenarioMeta } from "./meta";
import { baseline, onsetCurve } from "./projection";
import { type SourceRecord, sourceById } from "./sources";

export type PreviewCurve = {
  title: string;
  values: number[];
  peakDay: number;
  stats: { label: string; value: string }[];
  footnote: string;
  axisEnd: string;
};

function pct(x: number): string {
  return `${(x * 100).toFixed(x < 0.1 ? 1 : 0)}%`;
}

export function previewCurve(meta: ScenarioMeta): PreviewCurve {
  const m = meta.model;
  switch (m.kind) {
    case "seir": {
      const b = baseline({ r0: m.r0.value, latentDays: m.latentDays.value, infectiousDays: m.infectiousDays.value });
      return {
        title: "Baseline projection - no interventions",
        values: b.infectious,
        peakDay: b.peakDay,
        stats: [
          { label: "Peak", value: `Day ${b.peakDay}` },
          { label: "Peak infectious", value: pct(b.peakShare) },
          { label: "Attack rate", value: pct(b.attackRate) },
        ],
        footnote:
          "SEIR model, fully mixed population, parameters from published ranges. Illustrative baseline before any player action, computed in your browser.",
        axisEnd: `Day ${b.horizonDays}`,
      };
    }
    case "onset": {
      const o = onsetCurve({ medianDays: m.medianDays.value, dispersion: m.dispersion.value, cases: m.cases.value });
      return {
        title: "Case onset - log-normal incubation, cases / day",
        values: o.onsets,
        peakDay: o.peakDay,
        stats: [
          { label: "Peak onsets", value: `Day ${o.peakDay}` },
          { label: "Onsets / day", value: o.peakOnsets.toFixed(1) },
          { label: "Onward spread", value: "None" },
        ],
        footnote:
          "Single common exposure, log-normal incubation fitted to the published case series. Illustrative, not a replay.",
        axisEnd: `Day ${o.horizonDays}`,
      };
    }
    default: {
      const never: never = m;
      throw new Error(`unknown model ${String(never)}`);
    }
  }
}

/** Published sources cited by the card. Design records are left out, as on the dashboard. */
export function previewSources(meta: ScenarioMeta): SourceRecord[] {
  const ids = new Set<string>([meta.year.sourceId, meta.placeLabel.sourceId]);
  for (const t of meta.tiles) ids.add(t.value.sourceId);
  for (const v of Object.values(meta.model)) {
    if (v && typeof v === "object" && "sourceId" in v) ids.add((v as { sourceId: string }).sourceId);
  }
  for (const r of meta.routes) ids.add(r.sourceId);
  return [...ids].map(sourceById).filter((x): x is SourceRecord => x !== undefined && x.kind !== "design");
}
