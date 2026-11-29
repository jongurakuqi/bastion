/**
 * The briefing a player reads after choosing a scenario on the command dashboard.
 * Every figure is the dashboard's own tile, curve or source. Nothing is added
 * from the older exercise sheet (allowance, teams, invented objectives).
 */

import type { PolicyLevers } from "../preparedness/types";
import { formatPlayTime, LABELS, type ScenarioMeta } from "./meta";
import { previewCurve, previewSources, type PreviewCurve } from "./preview";
import { shortCitation, sourceLocator } from "./sources";

export type CommandBriefingDoc = {
  id: string;
  title: string;
  yearPlace: string;
  verification: string;
  confirmed: boolean;
  badges: string[];
  summary: string;
  note: string;
  places: string;
  routes: string;
  tiles: { key: string; label: string; display: string; detail: string }[];
  curve: PreviewCurve;
  sources: { id: string; citation: string; title: string; href: string }[];
  levers: { label: string; value: string }[];
  leverHeading: string;
  dayLabel: string;
  playLabel: string;
};

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export function commandLevers(policy: PolicyLevers): { label: string; value: string }[] {
  return [
    { label: "Distancing", value: pct(policy.distancing) },
    { label: "Schools", value: policy.schoolClosed ? "closed" : "open" },
    { label: "Travel cut", value: pct(policy.travelReduction) },
    { label: "Campaign / day", value: `${(policy.campaignRate * 100).toFixed(2)}%` },
  ];
}

export function commandBriefingDoc(meta: ScenarioMeta, policy: PolicyLevers, day: number, reviewing: boolean): CommandBriefingDoc {
  const curve = previewCurve(meta);
  const routes =
    meta.routes.length === 0
      ? "No importation routes"
      : `${meta.routes.length} importation route${meta.routes.length > 1 ? "s" : ""}`;
  return {
    id: meta.id,
    title: meta.title,
    yearPlace: `${meta.year.display} - ${meta.placeLabel.display}`,
    verification: LABELS.verification[meta.verification],
    confirmed: meta.verification === "confirmed",
    badges: [
      LABELS.category[meta.category],
      LABELS.transmission[meta.transmission],
      LABELS.difficulty[meta.difficulty],
      formatPlayTime(meta.playMinutes),
      meta.pathogen.name,
    ],
    summary: meta.summary,
    note: meta.briefingNote,
    places: meta.places.map((p) => p.name).join(", "),
    routes,
    tiles: meta.tiles.slice(0, 4).map((t) => ({
      key: t.key,
      label: t.label,
      display: t.value.display,
      detail: t.value.quote ?? t.value.derivation ?? "",
    })),
    curve,
    sources: previewSources(meta).map((src) => ({
      id: src.id,
      citation: shortCitation(src),
      title: src.title,
      href: sourceLocator(src),
    })),
    levers: commandLevers(policy),
    leverHeading: reviewing ? "Levers now" : "Levers at start",
    dayLabel: `Day ${Math.max(0, Math.floor(day))} of ${meta.durationDays}`,
    playLabel: `${formatPlayTime(meta.playMinutes)} - ${meta.durationDays} sim days`,
  };
}

/** Every string the briefing prints, for the check that it matches the dashboard. */
export function commandBriefingPlain(doc: CommandBriefingDoc): string {
  return [
    doc.title,
    doc.yearPlace,
    doc.verification,
    ...doc.badges,
    doc.summary,
    doc.note,
    doc.places,
    doc.routes,
    ...doc.tiles.flatMap((t) => [t.label, t.display]),
    doc.curve.title,
    doc.curve.footnote,
    doc.curve.axisEnd,
    ...doc.curve.stats.flatMap((s) => [s.label, s.value]),
    ...doc.sources.flatMap((s) => [s.citation, s.title]),
    doc.leverHeading,
    ...doc.levers.flatMap((l) => [l.label, l.value]),
    doc.dayLabel,
    doc.playLabel,
  ].join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function chartSvg(values: number[], peakDay: number): string {
  const W = 640;
  const H = 160;
  const max = Math.max(...values, 1e-12);
  const n = Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${((i / n) * W).toFixed(1)},${(H - (v / max) * (H - 16)).toFixed(1)}`);
  const peakX = ((peakDay / n) * W).toFixed(1);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="140" role="img" aria-label="Baseline curve">
    <polygon points="0,${H} ${pts.join(" ")} ${W},${H}" fill="#0e7c6b" opacity="0.12"/>
    <polyline points="${pts.join(" ")}" fill="none" stroke="#0e7c6b" stroke-width="1.6"/>
    <line x1="${peakX}" x2="${peakX}" y1="0" y2="${H}" stroke="#0e7c6b" stroke-dasharray="3 3" opacity="0.7"/>
  </svg>`;
}

export function commandBriefingHtml(doc: CommandBriefingDoc): string {
  const tiles = doc.tiles.map((t) => `<div class="tile"><div class="k">${esc(t.label)}</div><div class="v">${esc(t.display)}</div></div>`).join("");
  const stats = doc.curve.stats.map((x) => `<div class="tile"><div class="k">${esc(x.label)}</div><div class="v">${esc(x.value)}</div></div>`).join("");
  const levers = doc.levers.map((l) => `<div class="tile"><div class="k">${esc(l.label)}</div><div class="v">${esc(l.value)}</div></div>`).join("");
  const sources = doc.sources.length
    ? `<ol>${doc.sources
        .map((src) => `<li>${esc(src.citation)}. ${src.href.startsWith("http") ? `<a href="${esc(src.href)}">${esc(src.title)}</a>` : esc(src.title)}</li>`)
        .join("")}</ol>`
    : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Bastion briefing - ${esc(doc.title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font: 10.5pt/1.4 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #171a20; margin: 0; }
  .brand { font: 700 9pt/1 ui-monospace, Menlo, monospace; letter-spacing: .22em; color: #0e7c6b; }
  h1 { font-size: 22pt; margin: 4px 0 2px; }
  .sub, .k { font: 9pt/1.3 ui-monospace, Menlo, monospace; color: #5a6468; }
  .note { border-left: 3px solid #0e7c6b; padding: 4px 0 4px 10px; margin: 10px 0; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 8px 0; }
  .tile { border: 1px solid #e3e8e8; border-radius: 4px; padding: 6px 8px; }
  .v { font: 600 12pt/1.2 ui-monospace, Menlo, monospace; margin-top: 3px; }
  h2 { font: 700 9pt/1 ui-monospace, Menlo, monospace; letter-spacing: .14em; text-transform: uppercase; color: #0e7c6b; margin: 14px 0 4px; }
  ol { margin: 4px 0; padding-left: 18px; }
  footer { margin-top: 12px; border-top: 1px solid #c9d1d1; padding-top: 6px; color: #5a6468; font-size: 8.5pt; }
</style></head>
<body>
  <div class="brand">BASTION - SCENARIO BRIEFING</div>
  <div class="sub">${esc(doc.yearPlace)} - ${esc(doc.verification)} - ${esc(doc.dayLabel)}</div>
  <h1>${esc(doc.title)}</h1>
  <p>${esc(doc.summary)}</p>
  <p class="note">${esc(doc.note)}</p>
  <p class="sub">${esc(doc.places)}. ${esc(doc.routes)}. ${esc(doc.playLabel)}.</p>
  <h2>Parameters</h2>
  <div class="grid">${tiles}</div>
  <h2>${esc(doc.curve.title)}</h2>
  ${chartSvg(doc.curve.values, doc.curve.peakDay)}
  <div class="sub">Day 0 - ${esc(doc.curve.axisEnd)}</div>
  <div class="grid">${stats}</div>
  <p>${esc(doc.curve.footnote)}</p>
  <h2>${esc(doc.leverHeading)}</h2>
  <div class="grid">${levers}</div>
  <p>Four levers only. The console opens with these settings.</p>
  ${sources ? `<h2>Sources</h2>${sources}` : ""}
  <footer>${esc(doc.note)}</footer>
</body></html>`;
}
