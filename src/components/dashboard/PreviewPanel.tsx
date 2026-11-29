"use client";

import { useMemo } from "react";

import type { LatLng } from "@/lib/dashboard/globe";
import { LABELS, type ScenarioMeta } from "@/lib/scenarios/meta";
import { previewCurve, previewSources, type PreviewCurve } from "@/lib/scenarios/preview";
import { shortCitation, sourceLocator } from "@/lib/scenarios/sources";

import s from "./dashboard.module.css";
import PreviewGlobe, { type GlobeMarker } from "./PreviewGlobe";

type Props = {
  scenario: ScenarioMeta;
  markers: readonly GlobeMarker[];
  focus: readonly LatLng[];
  onOpenBriefing: () => void;
};


function Chart({ values, peakDay }: { values: PreviewCurve["values"]; peakDay: number }) {
  const W = 320;
  const H = 120;
  const max = Math.max(...values, 1e-12);
  const n = Math.max(1, values.length - 1);
  const pts = values.map((v, i) => `${((i / n) * W).toFixed(1)},${(H - (v / max) * (H - 12)).toFixed(1)}`);
  const peakX = (peakDay / n) * W;
  return (
    <svg className={s.chart} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${H} ${pts.join(" ")} ${W},${H}`} fill="var(--bx-accent)" opacity="0.14" />
      <polyline points={pts.join(" ")} fill="none" stroke="var(--bx-accent)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      <line x1={peakX} x2={peakX} y1={0} y2={H} stroke="var(--bx-accent)" strokeDasharray="3 3" opacity="0.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export default function PreviewPanel({ scenario, markers, focus, onOpenBriefing }: Props) {
  const curve = useMemo(() => previewCurve(scenario), [scenario]);
  const sources = useMemo(() => previewSources(scenario), [scenario]);
  const confirmed = scenario.verification === "confirmed";
  const label = `Globe showing ${scenario.title} at ${scenario.places.map((p) => p.name).join(", ")}${
    scenario.routes.length ? `, with ${scenario.routes.length} importation route${scenario.routes.length > 1 ? "s" : ""}` : ", no routes"
  }. Drag to rotate, double-click to recenter.`;

  return (
    <aside className={s.panel} aria-label="Spatial preview">
      <div className={s.panelBar}>
        <div className={s.panelHead}>
          <span className={`${s.mono} ${s.muted}`}>00 Spatial preview</span>
          <span className={`${s.mono} ${s.locked}`}>Locked on</span>
        </div>
        <button type="button" className={s.btnPrimary} onClick={onOpenBriefing}>
          Run scenario
        </button>
      </div>

      <PreviewGlobe
        markers={markers}
        selectedId={scenario.id}
        selectedPlaces={scenario.places}
        routes={scenario.routes}
        focus={focus}
        label={label}
      />

      <div className={s.legend}>
        <span>
          <i className={s.dot} style={{ background: "var(--bx-accent)" }} /> Scenario
        </span>
        <span>
          <i className={s.dot} style={{ background: "#f0aa3c" }} /> Selected
        </span>
        <span>
          <i className={s.dash} /> Importation route
        </span>
      </div>
      <p className={s.footnote}>Drag to rotate - double-click to recenter</p>

      <div>
        <div className={`${s.mono} ${s.muted}`}>
          {scenario.year.display} - {scenario.placeLabel.display}
        </div>
        <div className={s.panelHead}>
          <h2 className={s.selTitle}>{scenario.title}</h2>
          <span className={`${s.badge} ${confirmed ? s.badgeConfirmed : ""}`}>{LABELS.verification[scenario.verification]}</span>
        </div>
      </div>

      <div className={s.tiles}>
        {scenario.tiles.slice(0, 4).map((t) => (
          <div key={t.key} className={s.tileBox} title={t.value.quote ?? t.value.derivation ?? ""}>
            <div className={`${s.mono} ${s.muted}`}>{t.label}</div>
            <div className={s.tileValue}>{t.value.display}</div>
          </div>
        ))}
      </div>

      <div className={s.chartBox}>
        <div className={`${s.mono} ${s.muted}`}>{curve.title}</div>
        <Chart values={curve.values} peakDay={curve.peakDay} />
        <div className={s.chartAxis}>
          <span>Day 0</span>
          <span>{curve.axisEnd}</span>
        </div>
        <div className={s.stats}>
          {curve.stats.map((x) => (
            <div key={x.label}>
              <div className={`${s.mono} ${s.muted}`}>{x.label}</div>
              <div className={s.statValue}>{x.value}</div>
            </div>
          ))}
        </div>
      </div>

      <p className={s.footnote}>{curve.footnote}</p>
      <p className={s.footnote}>{scenario.briefingNote}</p>

      {sources.length > 0 && (
        <details className={s.sources}>
          <summary>
            {sources.length} source{sources.length > 1 ? "s" : ""}
          </summary>
          <ol>
            {sources.map((src) => {
              const href = sourceLocator(src);
              return (
                <li key={src.id}>
                  {shortCitation(src)}.{" "}
                  {href.startsWith("http") ? (
                    <a href={href} target="_blank" rel="noreferrer noopener">
                      {src.title}
                    </a>
                  ) : (
                    src.title
                  )}
                </li>
              );
            })}
          </ol>
        </details>
      )}
    </aside>
  );
}
