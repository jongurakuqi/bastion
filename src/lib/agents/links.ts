/**
 * One table of cause and effect for the shared world.
 * "applied" links run in stepWorld. "declared" links are booked here so they
 * can be reviewed, and they do not change numbers until a later step owns them.
 * Strength and delay are drill defaults, not fitted epidemic coefficients.
 */

import {
  DERIVED_BASE,
  delayedValue,
  isDerivedKey,
  isInputKey,
  type DerivedKey,
  type SharedWorld,
  type WorldKey,
} from "./world";

export type LinkStatus = "applied" | "declared";
export type LinkMode = "add" | "integrate";

export type WorldLink = {
  id: string;
  status: LinkStatus;
  mode: LinkMode;
  /** What this rule reads. */
  reads: WorldKey[];
  /** The one field this rule changes when it is applied. */
  writes: DerivedKey[];
  cause: WorldKey;
  effect: DerivedKey;
  /** Added to the effect, times the delayed cause. Negative means the cause pulls the effect down. */
  strength: number;
  /** Days before the cause is allowed to move the effect. */
  delayDays: number;
  /** Per day, subtracted inside an integrate link so the effect can fall again. */
  decay?: number;
  /** Where the number comes from. */
  source: string;
  /** One sentence, for the audit list. */
  note: string;
};

function link(
  id: string,
  status: LinkStatus,
  cause: WorldKey,
  effect: DerivedKey,
  strength: number,
  delayDays: number,
  source: string,
  note: string,
  mode: LinkMode = "add",
  decay?: number,
): WorldLink {
  return {
    id,
    status,
    mode,
    reads: [cause],
    writes: [effect],
    cause,
    effect,
    strength,
    delayDays,
    decay,
    source,
    note,
  };
}

export const LINK_TABLE: WorldLink[] = [
  link("heat-mobility", "applied", "heat", "mobility", -0.25, 0, "Drill default. Hot days cut time spent outside.", "Heat lowers how much people move."),
  link("rain-mobility", "applied", "rain", "mobility", -0.2, 0, "Drill default. Rain cuts walking and waiting outside.", "Rain lowers how much people move."),
  link("winter-indoor", "applied", "winter", "indoorCrowding", 0.3, 0, "Drill default. Cold weather moves contact indoors.", "Winter raises indoor crowding."),
  link("infection-fear", "applied", "infection", "fear", 0.55, 2, "Drill default. Fear follows infection two days late, not the true count today.", "Infection raises fear after two days."),
  link("hospital-fear", "applied", "hospitalLoad", "fear", 0.35, 1, "Drill default. Visible hospital pressure raises fear a day later.", "Hospital load raises fear after one day."),
  link("fear-compliance", "applied", "fear", "compliance", 0.4, 0.5, "Drill default. People comply with what they have started to fear.", "Fear raises compliance half a day later."),
  link("distancing-compliance", "applied", "distancing", "compliance", 0.25, 0, "The lever the player set. Full compliance is not assumed.", "A distancing order raises compliance, not to 1."),
  link("compliance-mobility", "applied", "compliance", "mobility", -0.35, 0, "Drill default. People who comply travel less.", "Compliance lowers mobility."),
  link("travel-mobility", "applied", "travelLimit", "mobility", -0.3, 0, "Drill default. Travel limits cut trips.", "Travel limits lower mobility."),
  link("school-indoor", "applied", "schoolClosed", "indoorCrowding", -0.2, 0, "Drill default. Closed schools remove one indoor crowd.", "Closing schools lowers indoor crowding."),
  link("distancing-economy", "applied", "distancing", "economy", -0.3, 1, "Drill default. Closures cut paid activity after a day.", "Distancing lowers the economy after one day."),
  link("economy-stress", "applied", "economy", "incomeStress", -0.55, 0, "Drill default. A weaker economy leaves more people short of wages.", "A strong economy lowers income stress."),
  link("stress-compliance", "applied", "incomeStress", "compliance", -0.35, 0, "Drill default. People who must earn comply less with staying home.", "Income stress lowers compliance."),
  link("news-vax", "applied", "news", "vaccineUptake", 0.35, 1, "Drill default. Official messages. Per-person trust is not applied yet.", "Official news raises vaccine uptake after one day."),
  link("rumour-vax", "applied", "rumour", "vaccineUptake", -0.4, 1, "Drill default. Rumours cut uptake. Distortion along a network is not simulated yet.", "Rumours lower vaccine uptake after one day."),
  link("supply-shop", "applied", "supply", "shoppingPressure", -0.45, 0, "Drill default. Thin stocks pull more people into shops.", "Full supply lowers shopping pressure."),
  link("fear-transit", "applied", "fear", "transitRidership", -0.4, 0, "Drill default. Fear empties shared transport.", "Fear lowers transit use."),
  link(
    "distancing-fatigue",
    "applied",
    "distancing",
    "fatigue",
    0.08,
    0,
    "Drill default. Long restrictions tire people. About 0.08 per full day of distancing, minus a slow fade.",
    "Distancing builds fatigue a little each day.",
    "integrate",
    0.03,
  ),
  link("fatigue-compliance", "applied", "fatigue", "compliance", -0.3, 0, "Drill default. Tired people follow restrictions less.", "Fatigue lowers compliance."),
  link("infection-known", "applied", "infection", "knownInfection", 1, 3, "Information delay. Behaviour must read this, not the true infection, once agents exist.", "What people know about infection is three days late."),
  link("hospital-known", "applied", "hospitalLoad", "knownHospital", 1, 2, "Information delay for hospital pressure.", "What people know about hospitals is two days late."),
  link("infection-household", "applied", "infection", "householdSpread", 0.25, 0, "Drill default. Households are the first hop. The hop itself waits for the agent model.", "Higher infection raises the household share of spread."),

  link("age-severity", "declared", "infection", "fear", 0, 0, "Not applied. Age bands do not exist yet, so severity by age cannot change a number.", "Age will raise severity once agents carry an age band."),
  link("rumour-distort", "declared", "rumour", "vaccineUptake", 0, 0, "Not applied. Messages do not travel a social network yet, so delay and distortion are not computed.", "Rumours will distort as they pass between people."),
  link("border-air", "declared", "travelLimit", "mobility", 0, 0, "Not applied. Air-route flows stay in the population worker. This row reserves the link.", "Border and flight rules will change air-route flow."),
  link("trust-break", "declared", "compliance", "mobility", 0, 0, "Not applied. Trust and risk tolerance are per agent, not a world field yet.", "Rule-breaking will follow trust, need and risk tolerance."),
  link("care-cost", "declared", "hospitalLoad", "fear", 0, 0, "Not applied. Seeking care depends on cost and trust, which agents do not carry yet.", "Sick people will delay care when it costs too much."),
  link("opening-hours", "declared", "curfew", "mobility", 0, 0, "Not applied. Places do not have opening hours in this step.", "Movement will follow streets, transit and opening hours."),
];

const APPLIED = LINK_TABLE.filter((row) => row.status === "applied");

function clamp01(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.min(1, Math.max(0, x));
}

/**
 * One step. Inputs stay as setInput left them. Each applied link adds
 * strength times the delayed cause onto its effect, starting from DERIVED_BASE.
 * Integrate links keep the previous value and move it by a small daily amount.
 * Declared links are skipped.
 */
export function stepWorld(world: SharedWorld, dtDays: number, rows: readonly WorldLink[] = APPLIED): void {
  if (!Number.isFinite(dtDays) || dtDays < 0) throw new Error("dtDays must be >= 0");
  const startDay = world.day;
  const prev = world.values;
  const next = { ...prev };
  for (const key of Object.keys(DERIVED_BASE) as DerivedKey[]) {
    next[key] = key === "fatigue" ? prev.fatigue : DERIVED_BASE[key];
  }

  for (const row of rows) {
    if (row.status !== "applied") continue;
    const cause = delayedValue(world, row.cause, row.delayDays);
    if (cause === null) continue;
    if (row.mode === "integrate") {
      const decay = row.decay ?? 0;
      next[row.effect] = clamp01(next[row.effect] + (row.strength * cause - decay) * dtDays);
    } else {
      next[row.effect] = clamp01(next[row.effect] + row.strength * cause);
    }
  }

  for (const key of Object.keys(prev) as WorldKey[]) {
    if (isInputKey(key)) next[key] = prev[key];
  }

  world.past.push({ day: startDay, values: { ...prev } });
  const cutoff = startDay + dtDays - 40;
  while (world.past.length > 2 && world.past[0]!.day < cutoff) world.past.shift();
  world.values = next;
  world.day = startDay + dtDays;
}

export function assertLinkTable(): string[] {
  const failures: string[] = [];
  const ids = new Set<string>();
  for (const row of LINK_TABLE) {
    if (ids.has(row.id)) failures.push(`duplicate ${row.id}`);
    ids.add(row.id);
    if (!isInputKey(row.cause) && !isDerivedKey(row.cause)) failures.push(`${row.id} bad cause`);
    if (!isDerivedKey(row.effect)) failures.push(`${row.id} effect is not derived`);
    if (row.writes.length !== 1 || row.writes[0] !== row.effect) failures.push(`${row.id} writes must be the effect`);
    if (row.reads[0] !== row.cause) failures.push(`${row.id} reads must start with the cause`);
    if (!Number.isFinite(row.strength)) failures.push(`${row.id} strength`);
    if (!Number.isFinite(row.delayDays) || row.delayDays < 0) failures.push(`${row.id} delay`);
    if (!row.source.trim() || !row.note.trim()) failures.push(`${row.id} missing source`);
    if (row.status === "declared" && row.strength !== 0) failures.push(`${row.id} declared link must have strength 0`);
    if (isInputKey(row.effect)) failures.push(`${row.id} writes an input`);
  }
  return failures;
}
