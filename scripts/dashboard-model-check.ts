/**
 * Baseline projection maths: final-size relation, agreement with the console's
 * world-state integrator on a single fully mixed region, the onset curve, and
 * the console scenarios built from the registry.
 */
import { AUTHORED_SCENARIOS, SCENARIOS, scenarioById } from "../src/lib/scenarios/registry.ts";
import { SEED_SHARE, baseline, finalSize, lognormalCdf, onsetCurve, simulateSeir } from "../src/lib/scenarios/projection.ts";
import { MODEL_POPULATION, playableScenario } from "../src/lib/scenarios/playable.ts";
import { snapshotAt } from "../src/lib/preparedness/world-state.ts";
import type { Scenario } from "../src/lib/preparedness/types.ts";

const failures: string[] = [];
const check = (ok: boolean, msg: string) => {
  if (!ok) failures.push(msg);
};
const DAY = 86400;
const pct = (x: number) => Math.round(x * 1000) / 10;

/* 1. The specification example: R0 3.2, 4.0 d, 7.1 d */
const sgp = baseline({ r0: 3.2, latentDays: 4, infectiousDays: 7.1 });
const z32 = finalSize(3.2);
check(sgp.peakDay === 84, `peak day ${sgp.peakDay}, expected 84`);
check(Math.abs(sgp.peakShare - 0.2024) < 0.0005, `peak share ${sgp.peakShare}`);
check(Math.abs(sgp.attackRate - z32) < 0.001, `attack ${sgp.attackRate} vs final size ${z32}`);
check(Math.abs(z32 - (1 - Math.exp(-3.2 * z32))) < 1e-12, "final-size root does not satisfy z = 1 - exp(-R0 z)");

/* 2. Every authored SEIR scenario against the final-size relation */
const finalSizeRows: Record<string, { r0: number; attack: number; finalSize: number; peakDay: number; peak: number }> = {};
for (const s of AUTHORED_SCENARIOS) {
  if (s.model.kind !== "seir") continue;
  const r0 = s.model.r0.value;
  const b = baseline({ r0, latentDays: s.model.latentDays.value, infectiousDays: s.model.infectiousDays.value });
  // Seeding 1e-5 shifts the final size by about that much; allow a little slack.
  const z = finalSize(r0);
  finalSizeRows[s.id] = { r0, attack: pct(b.attackRate), finalSize: pct(z), peakDay: b.peakDay, peak: pct(b.peakShare) };
  check(Math.abs(b.attackRate - z) < 0.003, `${s.id}: attack ${b.attackRate} vs final size ${z}`);
  check(b.infectious.length === b.horizonDays + 1, `${s.id}: series length`);
  check(b.peakDay < b.horizonDays, `${s.id}: peak beyond the chart horizon`);
}
check(finalSize(0.9) === 0 && baseline({ r0: 0.9, latentDays: 2, infectiousDays: 3 }).attackRate < 0.001, "R0 below 1 still spreads");

/* 3. Against world-state.ts on one region (connectivity 1, no policy, no deaths) */
const N = 1_000_000;
const seedPeople = 10;
function singleRegion(r0: number, latent: number, infectious: number): Scenario {
  return {
    id: "check",
    name: "check",
    description: "",
    t0Utc: "2026-01-01T00:00:00Z",
    beta: r0 / infectious,
    sigma: 1 / latent,
    gamma: 1 / infectious,
    ifr: 0,
    regions: [{ id: "r", name: "R", country: "", position: { lat: 0, lng: 0 }, population: N, connectivity: 1 }],
    hospitals: [],
    supplies: [],
    seeds: [{ id: "s", regionId: "r", day: 0, initialExposed: seedPeople, label: "" }],
    policy: { distancing: 0, schoolClosed: false, travelReduction: 0, campaignRate: 0 },
  };
}

// How many times world-state applies a day-0 seed (it seeds on every step of that day).
const probe = singleRegion(3.2, 4, 7.1);
probe.beta = 0;
const after = snapshotAt(probe, 2 * DAY).regions[0]!;
const seededTotal = after.E + after.I + after.R;
const seedMultiplier = Math.round(seededTotal / seedPeople);

const worldRows: Record<string, unknown> = {};
for (const [label, r0, latent, inf] of [
  ["spec 3.2/4.0/7.1", 3.2, 4, 7.1],
  ["sars", 2.7, 6.4, 4],
  ["h1n1", 1.5, 1.91 / 3, (1.91 * 2) / 3],
] as const) {
  const sc = singleRegion(r0, latent, inf);
  let wsPeakDay = 0;
  let wsPeak = 0;
  for (let d = 0; d <= 400; d++) {
    const i = snapshotAt(sc, d * DAY).regions[0]!.I / N;
    if (i > wsPeak) {
      wsPeak = i;
      wsPeakDay = d;
    }
  }
  const wsAttack = 1 - snapshotAt(sc, 400 * DAY).regions[0]!.S / N;
  const ours = simulateSeir({ r0, latentDays: latent, infectiousDays: inf }, 400, { share: (seedPeople * seedMultiplier) / N, into: "E" });
  let peakDay = 0;
  for (let d = 1; d < ours.i.length; d++) if (ours.i[d]! > ours.i[peakDay]!) peakDay = d;
  const attack = 1 - ours.s[400]!;
  worldRows[label] = {
    worldState: { peakDay: wsPeakDay, peak: pct(wsPeak), attack: pct(wsAttack) },
    dashboard: { peakDay, peak: pct(ours.i[peakDay]!), attack: pct(attack) },
  };
  // Euler quarter-day steps vs RK4: same model, small discretisation differences.
  check(Math.abs(wsPeakDay - peakDay) <= 3, `${label}: peak day ${peakDay} vs world-state ${wsPeakDay}`);
  check(Math.abs(wsPeak - ours.i[peakDay]!) / wsPeak < 0.05, `${label}: peak ${ours.i[peakDay]} vs world-state ${wsPeak}`);
  check(Math.abs(wsAttack - attack) < 0.01, `${label}: attack ${attack} vs world-state ${wsAttack}`);
}

/* 4. Onset curve */
const sv = scenarioById("sverdlovsk-anthrax-1979")!;
if (sv.model.kind !== "onset") throw new Error("Sverdlovsk must use the onset model");
const onsetIn = { medianDays: sv.model.medianDays.value, dispersion: sv.model.dispersion.value, cases: sv.model.cases.value };
const shown = onsetCurve(onsetIn);
const long = onsetCurve(onsetIn, 5000);
const longSum = long.share.reduce((a, b) => a + b, 0);
check(Math.abs(longSum - 1) < 1e-4, `onset shares sum to ${longSum}, expected 1`);
check(Math.abs(lognormalCdf(11, 11, 2.04) - 0.5) < 1e-6, "median of the onset distribution is not 11 days");
const mean = 11 * Math.exp(Math.log(2.04) ** 2 / 2);
check(Math.abs(mean - 14.2) < 0.15, `implied mean ${mean.toFixed(2)} d disagrees with Brookmeyer's 14.2 d`);
check(Math.abs(shown.onsets.reduce((a, b) => a + b, 0) - 77 * shown.covered) < 1e-9, "onsets do not scale with cases");
check(shown.covered >= 0.99, `chart covers ${shown.covered}`);

/* 5. Console scenarios built from the registry */
const svPlay = playableScenario(sv);
const svEnd = snapshotAt(svPlay, 120 * DAY);
const svEver = svEnd.regions[0]!.E + svEnd.regions[0]!.I + svEnd.regions[0]!.R + svEnd.totals.deaths;
check(svPlay.beta === 0, "Sverdlovsk console scenario spreads onward");
check(Math.abs(svEver - 77 * seedMultiplier) < 1e-6, `Sverdlovsk ever-exposed ${svEver}`);
const playErrors: string[] = [];
for (const s of SCENARIOS) {
  try {
    const p = playableScenario(s);
    if (!p.regions.length || !Number.isFinite(p.beta) || !p.briefing && s.kind !== "drill") playErrors.push(s.id);
    if (s.kind === "authored" && s.model.kind === "seir") {
      const r0 = p.beta / p.gamma;
      if (Math.abs(r0 - s.model.r0.value) > 1e-9) playErrors.push(`${s.id} r0 ${r0}`);
      if (s.id !== "singapore-importation-2027" && p.regions[0]!.population !== MODEL_POPULATION) playErrors.push(`${s.id} population`);
    }
  } catch (e) {
    playErrors.push(`${s.id}: ${String(e)}`);
  }
}
check(playErrors.length === 0, `playable scenarios: ${playErrors.join(", ")}`);

const report = {
  ok: failures.length === 0,
  failures,
  spec: { peakDay: sgp.peakDay, peakPct: pct(sgp.peakShare), attackPct: pct(sgp.attackRate), finalSizePct: pct(z32), seedShare: SEED_SHARE },
  finalSize: finalSizeRows,
  worldState: { seedMultiplierObserved: seedMultiplier, rows: worldRows },
  onset: { peakDay: shown.peakDay, peakOnsetsPerDay: Math.round(shown.peakOnsets * 10) / 10, horizonDays: shown.horizonDays, covered: shown.covered, sumTo5000Days: longSum, impliedMeanDays: Math.round(mean * 100) / 100 },
  playable: SCENARIOS.length,
};
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
