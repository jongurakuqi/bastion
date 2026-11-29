/**
 * 270 preparedness exercises. Each one is a drill built from the same eight metros,
 * three seed sizes, three opening postures and a follow-on. None of them is a
 * historical outbreak, and none claims a real case count.
 */

import { HOSPITALS, REGIONS, SUPPLIES } from "./scenarios";
import type { PolicyLevers, Scenario, ScenarioBriefing, SeedEvent } from "./types";

const T0 = "2026-01-06T00:00:00Z";

const NEXT: Record<string, string> = {
  nyc: "lon",
  lon: "par",
  par: "ber",
  ber: "sgp",
  sgp: "nbo",
  nbo: "sao",
  sao: "tyo",
  tyo: "nyc",
};

const SIZES = [
  { id: "s", label: "Small seed", people: 120 },
  { id: "m", label: "Medium seed", people: 600 },
  { id: "l", label: "Large seed", people: 2500 },
] as const;

const POSTURES: { id: string; label: string; policy: PolicyLevers }[] = [
  { id: "open", label: "Open", policy: { distancing: 0.05, schoolClosed: false, travelReduction: 0, campaignRate: 0.0002 } },
  { id: "cautious", label: "Cautious", policy: { distancing: 0.35, schoolClosed: false, travelReduction: 0.2, campaignRate: 0.001 } },
  { id: "strict", label: "Strict", policy: { distancing: 0.7, schoolClosed: true, travelReduction: 0.55, campaignRate: 0.002 } },
];

const FOLLOWS = [
  { id: "solo", label: "single metro", day: -1 },
  { id: "d4", label: "second metro on day 4", day: 4 },
  { id: "d10", label: "second metro on day 10", day: 10 },
] as const;

const WAVES: { id: string; regions: [string, string, string] }[] = [
  { id: "atl", regions: ["nyc", "lon", "par"] },
  { id: "pac", regions: ["tyo", "sgp", "sao"] },
];

function region(id: string) {
  const found = REGIONS.find((r) => r.id === id);
  if (!found) throw new Error(`missing region ${id}`);
  return found;
}

function briefing(codename: string, focus: string, people: number, policy: PolicyLevers): ScenarioBriefing {
  const deathCap = people < 200 ? 40 : people < 1000 ? 200 : 800;
  const caseCap = people < 200 ? 1500 : people < 1000 ? 8000 : 20000;
  return {
    codename,
    role: {
      title: "Regional Preparedness Coordinator",
      reportsTo: "National health emergency committee (exercise)",
      authority: [
        "Set physical distancing (0–100%)",
        "Close or reopen schools",
        "Reduce travel between regions (0–100%)",
        "Set the vaccination / countermeasure campaign rate",
      ],
      limits: ["The exercise decides where the seed lands", "No powers beyond the four levers"],
    },
    objectives: [
      { id: "stress", metric: "peak_hospital_stress", comparator: "<=", target: 0.85, points: 25 },
      { id: "deaths", metric: "deaths", comparator: "<=", target: deathCap, byDay: 60, points: 25 },
      { id: "infectious", metric: "infectious", comparator: "<=", target: caseCap, byDay: 60, points: 25 },
      { id: "stock", metric: "supply_remaining_pct", comparator: ">=", target: 90, byDay: 60, points: 25 },
    ],
    phases: [
      { name: "Seed", fromDay: 0, toDay: 4, focus },
      { name: "Local spread", fromDay: 5, toDay: 25, focus: "Watch the curve in the seeded metros." },
      { name: "Peak", fromDay: 26, toDay: 45, focus: "Beds are tested. The opening posture is only a start." },
      { name: "Settlement", fromDay: 46, toDay: 60, focus: "Hold the line through day 60." },
    ],
    decisions: [
      "When to move distancing off the opening setting",
      policy.schoolClosed ? "When it is safe to reopen schools" : "Whether to close schools",
      "How hard to cut travel",
      "How fast to spend the countermeasure stock",
    ],
    durationDays: 60,
    allowance: {
      budgetMusd: people < 200 ? 40 : people < 1000 ? 80 : 140,
      teams: [
        { name: "Rapid-response teams", count: 8 },
        { name: "Mobile vaccination teams", count: 4 },
      ],
    },
    scoring: { passMark: 75 },
    failure: [
      { metric: "peak_hospital_stress", comparator: ">=", target: 1 },
      { metric: "deaths", comparator: ">=", target: deathCap * 4 },
    ],
  };
}

function make(
  id: string,
  name: string,
  description: string,
  seeds: SeedEvent[],
  policy: PolicyLevers,
  people: number,
  focus: string,
): Scenario {
  return {
    id,
    name,
    description,
    t0Utc: T0,
    beta: 0.45,
    sigma: 0.2,
    gamma: 0.12,
    ifr: 0.004,
    regions: REGIONS,
    hospitals: HOSPITALS,
    supplies: SUPPLIES,
    seeds,
    policy,
    briefing: briefing(name, focus, people, policy),
  };
}

function build(): Scenario[] {
  const out: Scenario[] = [];
  for (const size of SIZES) {
    for (const posture of POSTURES) {
      for (const follow of FOLLOWS) {
        for (const home of REGIONS) {
          const seeds: SeedEvent[] = [
            {
              id: `${home.id}-0`,
              regionId: home.id,
              day: 0,
              initialExposed: size.people,
              label: `Exercise seed — ${home.name}`,
            },
          ];
          if (follow.day >= 0) {
            const other = region(NEXT[home.id]!);
            seeds.push({
              id: `${other.id}-f`,
              regionId: other.id,
              day: follow.day,
              initialExposed: Math.round(size.people * 0.6),
              label: `Exercise seed — ${other.name}`,
            });
          }
          const n = String(out.length + 1).padStart(3, "0");
          out.push(
            make(
              `ex-${n}`,
              `Drill ${n} — ${home.name}, ${posture.label.toLowerCase()}`,
              `Exercise, not a historical outbreak. ${size.label} of ${size.people.toLocaleString("en-US")} people in ${home.name}, opening posture ${posture.label.toLowerCase()}, ${follow.label}.`,
              seeds,
              posture.policy,
              size.people,
              `${size.people.toLocaleString("en-US")} people are introduced in ${home.name}.`,
            ),
          );
        }
      }
    }
  }
  for (const wave of WAVES) {
    for (const size of SIZES) {
      for (const posture of POSTURES) {
        for (const gap of [2, 5, 9]) {
          const seeds: SeedEvent[] = wave.regions.map((id, i) => {
            const r = region(id);
            return {
              id: `${wave.id}-${id}`,
              regionId: id,
              day: i * gap,
              initialExposed: Math.round(size.people * (1 - i * 0.2)),
              label: `Exercise seed — ${r.name}`,
            };
          });
          const n = String(out.length + 1).padStart(3, "0");
          const names = wave.regions.map((id) => region(id).name).join(", ");
          out.push(
            make(
              `ex-${n}`,
              `Drill ${n} — wave ${names}`,
              `Exercise, not a historical outbreak. ${size.label} moving through ${names} every ${gap} days, opening posture ${posture.label.toLowerCase()}.`,
              seeds,
              posture.policy,
              size.people,
              `The wave enters ${names}.`,
            ),
          );
        }
      }
    }
  }
  if (out.length !== 270) throw new Error(`expected 270 exercises, built ${out.length}`);
  return out;
}

export const EXERCISES: Scenario[] = build();

export function exerciseById(id: string): Scenario | undefined {
  return EXERCISES.find((s) => s.id === id);
}
