// Political environment from the World Bank Worldwide Governance Indicators (WGI).
// Six official indicators, scores roughly -2.5 (weak) to +2.5 (strong).
// IMPORTANT: this module uses ONLY official indicator data. The summary line is
// derived strictly from the numeric scores — no free-text political commentary.

import { getLatestIndicators } from "./worldbank";

// NOTE: the bare WGI codes from the spec (PV.EST, RL.EST, …) are now archived in
// the World Bank API. The current official WGI "Governance estimate (≈ -2.5..+2.5)"
// indicators live under source 3 with a GOV_WGI_ prefix. Same six concepts,
// same official data — only the indicator IDs were renamed by the World Bank.
const WGI_SOURCE = 3;

export const WGI_INDICATORS = [
  { code: "GOV_WGI_PV.EST", label: "Political Stability" },
  { code: "GOV_WGI_RL.EST", label: "Rule of Law" },
  { code: "GOV_WGI_CC.EST", label: "Control of Corruption" },
  { code: "GOV_WGI_GE.EST", label: "Government Effectiveness" },
  { code: "GOV_WGI_RQ.EST", label: "Regulatory Quality" },
  { code: "GOV_WGI_VA.EST", label: "Voice & Accountability" },
] as const;

export type GovIndicator = {
  code: string;
  label: string;
  value: number | null; // -2.5 .. +2.5
  year: number | null;
};

export type Governance = {
  indicators: GovIndicator[];
  summary: string; // derived ONLY from the scores
  source: "World Bank WGI";
  available: boolean;
};

// Classification thresholds relative to the global mean (0).
const ABOVE = 0.5;
const BELOW = -0.5;

function joinList(items: string[]): string {
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function deriveSummary(indicators: GovIndicator[]): string {
  const scored = indicators.filter((i) => i.value !== null);
  if (scored.length === 0) return "No governance scores are currently available.";

  const above = scored.filter((i) => (i.value as number) >= ABOVE).map((i) => i.label.toLowerCase());
  const below = scored.filter((i) => (i.value as number) <= BELOW).map((i) => i.label.toLowerCase());

  const parts: string[] = [];
  if (above.length) parts.push(`Above-average ${joinList(above)}`);
  if (below.length) parts.push(`below-average ${joinList(below)}`);

  if (parts.length === 0) {
    return "All measured governance indicators sit near the global average (around 0).";
  }
  const sentence = parts.join("; ") + ".";
  return sentence.charAt(0).toUpperCase() + sentence.slice(1);
}

export async function getGovernance(iso3: string): Promise<Governance> {
  const results = await getLatestIndicators(
    iso3,
    WGI_INDICATORS.map((w) => w.code),
    { source: WGI_SOURCE }
  );

  const indicators: GovIndicator[] = WGI_INDICATORS.map((w) => {
    const hit = results.get(w.code);
    return { code: w.code, label: w.label, value: hit?.value ?? null, year: hit?.year ?? null };
  });

  return {
    indicators,
    summary: deriveSummary(indicators),
    source: "World Bank WGI",
    available: indicators.some((i) => i.value !== null),
  };
}
