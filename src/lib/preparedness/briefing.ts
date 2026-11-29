/**
 * Pre-scenario briefing, generated from the scenario's own data (scenarios.ts) plus the
 * disease profile in force. Nothing about a scenario is written here: this file only knows
 * how to read a Scenario and say it in plain words.
 *
 * Also: the same document as printable HTML (for "save as PDF"), and a scorecard that checks
 * the briefing's objectives against the running simulation.
 */

import type { PathogenProfile } from "./pathogens";
import type { BriefingCondition, BriefingMetric, Scenario } from "./types";
import { snapshotAt } from "./world-state";

/** Sim seconds per wall-clock second at the console's default "Fast" speed. */
export const BRIEFING_DEFAULT_SCALE = 21600;

const SEC_PER_DAY = 86400;
/** Hospital bed stress above which the map turns amber / red (same bands as the Hospitals panel). */
const STRESS_AMBER = 0.6;
const STRESS_RED = 0.85;
const READ_WPM = 220;

// ---------------------------------------------------------------------------------------------
// Metrics

type MetricInfo = {
  label: string;
  format: (v: number) => string;
  /** How the number can move over a run. Decides when an objective can no longer be saved. */
  kind: "rises" | "falls" | "moves";
};

const pct = (v: number) => `${Math.round(v * 100)}%`;
const num = (v: number) => Math.round(v).toLocaleString("en-US");

export const METRICS: Record<BriefingMetric, MetricInfo> = {
  peak_hospital_stress: { label: "Peak hospital bed stress (any drill hospital)", format: pct, kind: "rises" },
  peak_hospitalized: { label: "Peak people in hospital at once", format: num, kind: "rises" },
  deaths: { label: "Cumulative deaths", format: num, kind: "rises" },
  infectious: { label: "People infectious", format: num, kind: "moves" },
  supply_remaining_pct: { label: "Countermeasure stock remaining", format: (v) => `${Math.round(v)}%`, kind: "falls" },
  distancing_lever: { label: "Physical-distancing setting", format: pct, kind: "moves" },
};

export function describeCondition(c: BriefingCondition): string {
  const m = METRICS[c.metric];
  const op = c.comparator === "<=" ? "≤" : "≥";
  const when = c.byDay === undefined ? "" : ` by day ${c.byDay}`;
  return `${m.label} ${op} ${m.format(c.target)}${when}`;
}

// ---------------------------------------------------------------------------------------------
// Controls (the same for every scenario)

export type ControlGroup = { title: string; rows: { keys: string; does: string }[] };

export const MAP_CONTROLS: ControlGroup[] = [
  {
    title: "Mouse",
    rows: [
      { keys: "Scroll", does: "Zoom toward the cursor" },
      { keys: "Drag", does: "Rotate; it glides after release" },
      { keys: "Right- or Ctrl-drag", does: "Tilt and turn" },
      { keys: "Double-click", does: "Fly in one level (Shift: out)" },
      { keys: "Shift-drag", does: "Draw a box and zoom to it" },
    ],
  },
  {
    title: "Touch and trackpad",
    rows: [
      { keys: "Pinch", does: "Zoom" },
      { keys: "Two-finger drag", does: "Pan (trackpad) or tilt (touch)" },
      { keys: "One-finger drag", does: "Rotate" },
    ],
  },
  {
    title: "Keyboard",
    rows: [
      { keys: "Arrows", does: "Rotate (Shift: turn and tilt)" },
      { keys: "+  /  −", does: "Zoom" },
      { keys: "N  /  H", does: "North-up  /  Home view" },
      { keys: "F", does: "Next hotspot (top five)" },
      { keys: "/  ·  Esc", does: "Search  ·  Deselect" },
    ],
  },
  {
    title: "Right-hand widget",
    rows: [
      { keys: "Compass", does: "Drag to turn, click for north-up" },
      { keys: "Slider  + −", does: "Zoom live" },
      { keys: "Hotspot", does: "Fastest-growing outbreak, then next" },
      { keys: "3D / 2D", does: "Globe or flat map" },
    ],
  },
];

// ---------------------------------------------------------------------------------------------
// The document

export type BriefingDoc = {
  scenarioId: string;
  codename: string;
  scenarioName: string;
  situation: {
    what: string;
    simDate: string;
    endDate: string | null;
    seededNow: { region: string; country: string; exposed: number }[];
    later: { count: number; firstDay: number; lastDay: number } | null;
    disease: {
      name: string;
      note: string;
      r0: number;
      incubationDays: number;
      infectiousDays: number;
      ifrPct: number;
    };
    regions: number;
    population: number;
  };
  role: { title: string; reportsTo: string; authority: string[]; limits: string[] };
  objectives: { id: string; text: string; points: number }[];
  practice: { id: string; text: string }[];
  expect: {
    phases: { name: string; days: string; focus: string }[];
    decisions: string[];
    events: string[];
    playMinutes: [number, number] | null;
    durationDays: number;
  };
  resources: {
    budgetMusd: number;
    teams: { name: string; count: number }[];
    hospitals: number;
    beds: number;
    icuBeds: number;
    supplyUnits: number;
    supplyNodes: { name: string; stock: number }[];
    policy: { label: string; value: string }[];
  };
  scoring: { total: number; passMark: number; failure: string[] };
  /** Words on the page, and the reading time that implies. */
  words: number;
  readMinutes: number;
};

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

function cleanName(s: string): string {
  return s.replace(/\s*\(illustrative\)\s*/i, "").trim();
}

export function buildBriefing(scenario: Scenario, pathogen?: PathogenProfile): BriefingDoc | null {
  const b = scenario.briefing;
  if (!b) return null;

  const byRegion = new Map(scenario.regions.map((r) => [r.id, r]));
  const seededNow = scenario.seeds
    .filter((s) => s.day < 1)
    .map((s) => {
      const r = byRegion.get(s.regionId);
      return { region: r?.name ?? s.regionId, country: r?.country ?? "", exposed: s.initialExposed };
    });
  const laterSeeds = scenario.seeds.filter((s) => s.day >= 1);
  const later =
    laterSeeds.length > 0
      ? {
          count: laterSeeds.length,
          firstDay: Math.min(...laterSeeds.map((s) => s.day)),
          lastDay: Math.max(...laterSeeds.map((s) => s.day)),
        }
      : null;

  const r0 = scenario.gamma > 0 ? scenario.beta / scenario.gamma : 0;
  const disease = {
    name: pathogen?.name ?? "Illustrative respiratory pathogen",
    note: pathogen ? pathogen.eraNote : "Educational SEIR defaults",
    r0,
    incubationDays: scenario.sigma > 0 ? 1 / scenario.sigma : 0,
    infectiousDays: scenario.gamma > 0 ? 1 / scenario.gamma : 0,
    ifrPct: scenario.ifr * 100,
  };

  const events: string[] = [];
  if (later) {
    const days = later.firstDay === later.lastDay ? `day ${later.firstDay}` : `days ${later.firstDay}–${later.lastDay}`;
    events.push(
      `${later.count} further natural importation${later.count > 1 ? "s" : ""} will land unannounced on ${days}`,
    );
  }
  if (scenario.seeds.length > 0) {
    events.push(
      `Hospitals turn amber at ${pct(STRESS_AMBER)} bed stress and red at ${pct(STRESS_RED)}`,
    );
  }

  const daysPerMinute = (BRIEFING_DEFAULT_SCALE * 60) / SEC_PER_DAY;
  const base = b.durationDays / daysPerMinute;
  const playMinutes: [number, number] | null =
    b.durationDays > 0 ? [Math.max(2, Math.round(base * 1.5)), Math.max(3, Math.round(base * 3))] : null;

  const t0 = new Date(scenario.t0Utc).getTime();
  const endDate =
    b.durationDays > 0 && Number.isFinite(t0)
      ? fmtDate(new Date(t0 + b.durationDays * SEC_PER_DAY * 1000).toISOString())
      : null;

  const beds = scenario.hospitals.reduce((a, h) => a + h.beds, 0);
  const icu = scenario.hospitals.reduce((a, h) => a + h.icuBeds, 0);
  const supplyUnits = scenario.supplies.reduce((a, s) => a + s.stock, 0);
  const p = scenario.policy;

  const doc: BriefingDoc = {
    scenarioId: scenario.id,
    codename: b.codename,
    scenarioName: scenario.name,
    situation: {
      what: scenario.description,
      simDate: fmtDate(scenario.t0Utc),
      endDate,
      seededNow,
      later,
      disease,
      regions: scenario.regions.length,
      population: scenario.regions.reduce((a, r) => a + r.population, 0),
    },
    role: b.role,
    objectives: b.objectives.map((o) => ({ id: o.id, text: describeCondition(o), points: o.points })),
    practice: b.practice ?? [],
    expect: {
      phases: b.phases.map((ph) => ({
        name: ph.name,
        days: ph.fromDay === ph.toDay ? `Day ${ph.fromDay}` : `Days ${ph.fromDay}–${ph.toDay}`,
        focus: ph.focus,
      })),
      decisions: b.decisions,
      events,
      playMinutes,
      durationDays: b.durationDays,
    },
    resources: {
      budgetMusd: b.allowance.budgetMusd,
      teams: b.allowance.teams,
      hospitals: scenario.hospitals.length,
      beds,
      icuBeds: icu,
      supplyUnits,
      supplyNodes: scenario.supplies.map((s) => ({ name: cleanName(s.name), stock: s.stock })),
      policy: [
        { label: "Distancing", value: pct(p.distancing) },
        { label: "Schools", value: p.schoolClosed ? "closed" : "open" },
        { label: "Travel cut", value: pct(p.travelReduction) },
        { label: "Campaign / day", value: `${(p.campaignRate * 100).toFixed(2)}%` },
      ],
    },
    scoring: {
      total: b.objectives.reduce((a, o) => a + o.points, 0),
      passMark: b.scoring.passMark,
      failure: b.failure.map(describeCondition),
    },
    words: 0,
    readMinutes: 0,
  };
  doc.words = countWords(doc);
  doc.readMinutes = doc.words / READ_WPM;
  return doc;
}

/** Every word a player has to read on the briefing page, not counting the controls sheet's keys. */
function countWords(d: BriefingDoc): number {
  const parts: string[] = [
    d.codename,
    d.scenarioName,
    d.situation.what,
    d.situation.disease.name,
    ...d.situation.seededNow.map((s) => `${s.region} ${s.exposed} exposed`),
    d.role.title,
    d.role.reportsTo,
    ...d.role.authority,
    ...d.role.limits,
    ...d.objectives.map((o) => o.text),
    ...d.practice.map((o) => o.text),
    ...d.expect.phases.map((p) => `${p.name} ${p.days} ${p.focus}`),
    ...d.expect.decisions,
    ...d.expect.events,
    ...d.resources.teams.map((t) => `${t.name} ${t.count}`),
    ...d.resources.supplyNodes.map((n) => n.name),
    ...d.scoring.failure,
    ...MAP_CONTROLS.flatMap((g) => g.rows.map((r) => `${r.keys} ${r.does}`)),
  ];
  return parts.join(" ").split(/\s+/).filter(Boolean).length + 60; // headings and labels
}

// ---------------------------------------------------------------------------------------------
// Scorecard: the briefing's own objectives, checked against the running simulation

export type ObjectiveStatus = "met" | "failed" | "on_track" | "at_risk";

export type Scorecard = {
  day: number;
  values: Record<BriefingMetric, number>;
  objectives: { id: string; text: string; value: string; status: ObjectiveStatus; points: number }[];
  score: number;
  passMark: number;
  /** A failure rule has fired. */
  failed: string | null;
  finished: boolean;
};

export function measure(scenario: Scenario, simSec: number): Record<BriefingMetric, number> {
  let peakStress = 0;
  let peakHosp = 0;
  const lastDay = Math.floor(simSec / SEC_PER_DAY);
  for (let d = 0; d <= lastDay; d++) {
    const s = snapshotAt(scenario, Math.min(simSec, d * SEC_PER_DAY));
    for (const h of s.hospitals) peakStress = Math.max(peakStress, h.stress);
    peakHosp = Math.max(peakHosp, s.totals.hospitalized);
  }
  const now = snapshotAt(scenario, simSec);
  peakStress = Math.max(peakStress, ...now.hospitals.map((h) => h.stress), 0);
  peakHosp = Math.max(peakHosp, now.totals.hospitalized);
  const start = scenario.supplies.reduce((a, s) => a + s.stock, 0);
  return {
    peak_hospital_stress: peakStress,
    peak_hospitalized: peakHosp,
    deaths: now.totals.deaths,
    infectious: now.totals.infectious,
    supply_remaining_pct: start > 0 ? (100 * now.totals.supplyUnits) / start : 100,
    distancing_lever: scenario.policy.distancing,
  };
}

function holds(c: BriefingCondition, v: number): boolean {
  return c.comparator === "<=" ? v <= c.target : v >= c.target;
}

export function scorecard(scenario: Scenario, simSec: number): Scorecard | null {
  const b = scenario.briefing;
  if (!b || b.objectives.length === 0) return null;
  const day = simSec / SEC_PER_DAY;
  const values = measure(scenario, simSec);
  const finished = day >= b.durationDays;

  const objectives = b.objectives.map((o) => {
    const m = METRICS[o.metric];
    const v = values[o.metric];
    const ok = holds(o, v);
    const due = o.byDay === undefined ? b.durationDays : o.byDay;
    let status: ObjectiveStatus;
    if (!ok) {
      // Peaks and totals never come back down; a falling stock never refills.
      const lost = m.kind !== "moves" || day >= due;
      status = lost ? "failed" : "at_risk";
    } else {
      status = day >= due ? "met" : "on_track";
    }
    return { id: o.id, text: describeCondition(o), value: m.format(v), status, points: o.points };
  });

  const score = objectives.reduce((a, o, i) => a + (o.status === "met" ? b.objectives[i]!.points : 0), 0);
  const fired = b.failure.find((f) => {
    const v = values[f.metric];
    return f.comparator === ">=" ? v >= f.target : v <= f.target;
  });
  return {
    day,
    values,
    objectives,
    score,
    passMark: b.scoring.passMark,
    failed: fired ? describeCondition(fired) : null,
    finished,
  };
}

// ---------------------------------------------------------------------------------------------
// Printable version (browser "Save as PDF")

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

export function briefingToHtml(d: BriefingDoc): string {
  const s = d.situation;
  const where =
    s.seededNow.length > 0
      ? s.seededNow.map((x) => `${esc(x.region)}${x.country ? ` (${esc(x.country)})` : ""}: ${fmt(x.exposed)} exposed`).join("; ")
      : "No outbreak is seeded.";
  const list = (items: string[]) => (items.length ? `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>` : "");
  const objectives =
    d.objectives.length > 0
      ? `<ol>${d.objectives.map((o) => `<li>${esc(o.text)} <span class="pts">${o.points} pts</span></li>`).join("")}</ol>`
      : list(d.practice.map((p) => p.text));
  const phases = d.expect.phases.length
    ? `<ul>${d.expect.phases
        .map((p) => `<li><b>${esc(p.name)}</b> <span class="d">${esc(p.days)}</span> ${esc(p.focus)}</li>`)
        .join("")}</ul>`
    : "";
  const controls = MAP_CONTROLS.map(
    (g) =>
      `<div class="grp"><h4>${esc(g.title)}</h4>${g.rows
        .map((r) => `<div class="row"><b>${esc(r.keys)}</b><span>${esc(r.does)}</span></div>`)
        .join("")}</div>`,
  ).join("");
  const teams = d.resources.teams.map((t) => `${esc(t.name)} ${t.count}`).join(" · ");
  const play = d.expect.playMinutes
    ? `About ${d.expect.playMinutes[0]}–${d.expect.playMinutes[1]} minutes at the default speed (${d.expect.durationDays} sim days).`
    : "Open-ended.";
  const scoreLine =
    d.objectives.length > 0
      ? `Each objective met earns its points (${d.scoring.total} in all). ${d.scoring.passMark} to pass.`
      : "Not scored.";
  const fail = d.scoring.failure.length
    ? `The run fails if any of these happen: ${d.scoring.failure.map(esc).join("; ")}.`
    : "There is no failure state.";

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Bastion briefing - ${esc(d.codename)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  * { box-sizing: border-box; }
  body { font: 9.6pt/1.34 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #111; margin: 0; }
  header { border-bottom: 2px solid #0f766e; padding-bottom: 6px; margin-bottom: 10px; }
  .brand { font: 700 9pt/1 ui-monospace, Menlo, monospace; letter-spacing: .24em; color: #0f766e; }
  h1 { font-size: 20pt; margin: 4px 0 0; letter-spacing: .02em; }
  .sub { color: #444; font-size: 10pt; margin-top: 2px; }
  h2 { font: 700 9pt/1 ui-monospace, Menlo, monospace; letter-spacing: .18em; text-transform: uppercase; color: #0f766e; margin: 9px 0 3px; }
  h4 { font: 700 8.5pt/1 ui-monospace, Menlo, monospace; margin: 0 0 3px; color: #333; }
  p { margin: 2px 0; }
  ul, ol { margin: 2px 0; padding-left: 18px; }
  li { margin: 1px 0; }
  .pts { color: #0f766e; font: 600 8.5pt ui-monospace, Menlo, monospace; margin-left: 4px; }
  .d { color: #555; font: 8.5pt ui-monospace, Menlo, monospace; }
  .cols { display: grid; grid-template-columns: 1fr 1fr; gap: 0 22px; }
  .controls { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 26px; }
  .grp { display: grid; grid-template-columns: max-content 1fr; column-gap: 6px; row-gap: 2px; align-content: start; font-size: 8.6pt; }
  .grp h4 { grid-column: 1 / -1; }
  .row { display: contents; }
  .row b { font-family: ui-monospace, Menlo, monospace; font-size: 8.2pt; white-space: nowrap; }
  footer { margin-top: 8px; border-top: 1px solid #bbb; padding-top: 5px; color: #666; font-size: 8pt; }
  section { break-inside: avoid; }
  .cols { break-inside: avoid; }
</style></head>
<body>
<header>
  <div class="brand">BASTION · SCENARIO BRIEFING</div>
  <h1>${esc(d.codename)}</h1>
  <div class="sub">${esc(d.scenarioName)} · Sim start ${esc(s.simDate)}${s.endDate ? ` · ends ${esc(s.endDate)}` : ""}</div>
</header>
<div class="cols">
  <div>
    <section><h2>01 Situation</h2>
      <p>${esc(s.what)}</p>
      <p><b>Seeded at day 0:</b> ${where}</p>
      <p><b>Disease:</b> ${esc(s.disease.name)}. R₀ about ${s.disease.r0.toFixed(1)}, incubation about ${s.disease.incubationDays.toFixed(1)} days, infectious about ${s.disease.infectiousDays.toFixed(1)} days, infection fatality ${s.disease.ifrPct.toFixed(1)}%.</p>
      <p><b>Map:</b> ${s.regions} drill regions, ${fmt(s.population)} people.</p>
    </section>
    <section><h2>02 Your role</h2>
      <p><b>${esc(d.role.title)}</b>${d.role.reportsTo ? `, reporting to ${esc(d.role.reportsTo)}` : ""}.</p>
      <p><b>You can:</b></p>${list(d.role.authority)}
      <p><b>You cannot:</b></p>${list(d.role.limits)}
    </section>
    <section><h2>03 ${d.objectives.length ? "Objectives" : "Practice tasks"}</h2>${objectives}</section>
  </div>
  <div>
    <section><h2>04 Scoring and failure</h2><p>${esc(scoreLine)}</p><p>${fail}</p></section>
    <section><h2>05 What to expect</h2>
      ${phases}
      <p><b>Calls you will make:</b></p>${list(d.expect.decisions)}
      ${d.expect.events.length ? `<p><b>Events:</b></p>${list(d.expect.events)}` : ""}
      <p><b>Play time:</b> ${esc(play)}</p>
    </section>
    <section><h2>06 Resources at start</h2>
      ${d.resources.budgetMusd > 0 ? `<p>Exercise allowance: $${fmt(d.resources.budgetMusd)}M${teams ? ` · ${teams}` : ""}</p>` : ""}
      <p>${d.resources.hospitals} hospitals, ${fmt(d.resources.beds)} beds (${fmt(d.resources.icuBeds)} ICU).</p>
      <p>Countermeasure stock: ${fmt(d.resources.supplyUnits)} units across ${d.resources.supplyNodes.length} nodes.</p>
      <p>Levers: ${d.resources.policy.map((p) => `${esc(p.label)} ${esc(p.value)}`).join(" · ")}</p>
    </section>
  </div>
</div>
<section><h2>07 Map controls</h2><div class="controls">${controls}</div></section>
<footer>Civilian pandemic-preparedness exercise. Educational natural-disease profiles; illustrative parameters. Not for weaponization or attack planning.</footer>
</body></html>`;
}

/**
 * Opens the browser's print dialog on a clean copy of the briefing, so "Save as PDF" gives a
 * document rather than a screenshot of the console. The iframe is removed afterwards.
 */
export function printBriefing(d: BriefingDoc): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none";
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const doc = frame.contentDocument;
  if (!win || !doc) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(briefingToHtml(d));
  doc.close();
  const clean = () => window.setTimeout(() => frame.remove(), 400);
  win.addEventListener("afterprint", clean, { once: true });
  // Layout has to settle before print() reads it.
  window.setTimeout(() => {
    win.focus();
    win.print();
    // Safari never fires afterprint for iframes: remove after a generous delay either way.
    window.setTimeout(() => frame.isConnected && frame.remove(), 60_000);
  }, 120);
}
