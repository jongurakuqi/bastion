"use client";

/**
 * City detail inspector — local preparedness metrics when a major city is focused.
 * Glass panel consistent with Maritime / Bastion chrome.
 */

import { memo } from "react";

import type { CityLocalMetrics } from "@/lib/preparedness/map-features";

type Props = {
  metrics: CityLocalMetrics;
  onClose: () => void;
  onRefocus: () => void;
  /** Nudge left when Map/Regions slideout is open. */
  shifted?: boolean;
};

function fmt(n: number): string {
  if (!Number.isFinite(n)) return "—";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}k`;
  return Math.round(n).toLocaleString();
}

function stressLabel(s: number): { text: string; color: string } {
  if (s >= 0.85) return { text: "Critical surge", color: "#f87171" };
  if (s >= 0.6) return { text: "Elevated", color: "#fbbf24" };
  if (s >= 0.35) return { text: "Moderate", color: "#5eead4" };
  return { text: "Stable", color: "#14b8a6" };
}

function CityDetailPanel({ metrics, onClose, onRefocus, shifted }: Props) {
  const stress = stressLabel(metrics.hospitalStress);
  const bedPct =
    metrics.hospitalBeds > 0
      ? Math.round((metrics.hospitalOccupied / metrics.hospitalBeds) * 100)
      : Math.round(metrics.hospitalStress * 100);

  return (
    <aside
      className={`bastion-city-panel glass-panel pointer-events-auto${shifted ? " bastion-city-panel-shifted" : ""}`}
      role="dialog"
      aria-label={`${metrics.name} city preparedness`}
    >
      <header className="bastion-city-panel-head">
        <div>
          <div className="bastion-city-kicker">City focus</div>
          <h2 className="bastion-city-title">{metrics.name}</h2>
          <div className="bastion-city-sub">
            {metrics.country}
            {metrics.linkedToScenario ? " · drill region linked" : " · illustrative proxy"}
          </div>
        </div>
        <button type="button" aria-label="Close city panel" onClick={onClose} className="osiris-slideout-close">
          ×
        </button>
      </header>

      <div className="bastion-city-panel-body styled-scrollbar">
        <dl className="bastion-city-stats">
          <div>
            <dt>Population</dt>
            <dd>{fmt(metrics.population)}</dd>
          </div>
          <div>
            <dt>Mobility index</dt>
            <dd>{Math.round(metrics.mobilityIndex * 100)}%</dd>
          </div>
          <div>
            <dt>Incidence est.</dt>
            <dd>{metrics.incidence.toFixed(1)} / 100k</dd>
          </div>
          <div>
            <dt>Infectious</dt>
            <dd>{fmt(metrics.infectious)}</dd>
          </div>
          <div>
            <dt>Hospitalized</dt>
            <dd>{fmt(metrics.hospitalized)}</dd>
          </div>
          <div>
            <dt>Deaths (cum.)</dt>
            <dd>{fmt(metrics.deaths)}</dd>
          </div>
        </dl>

        <div className="bastion-city-block">
          <div className="osiris-map-panel-label">Hospital stress nearby</div>
          <div className="bastion-city-stress-row">
            <span className="bastion-city-stress-dot" style={{ background: stress.color }} />
            <strong style={{ color: stress.color }}>{stress.text}</strong>
            <span className="bastion-city-stress-meta">
              {bedPct}% beds · {metrics.hospitalCount || "est."} campuses
            </span>
          </div>
          <div className="bastion-city-bar" aria-hidden>
            <div
              className="bastion-city-bar-fill"
              style={{ width: `${Math.min(100, Math.round(metrics.hospitalStress * 100))}%`, background: stress.color }}
            />
          </div>
        </div>

        <div className="bastion-city-block">
          <div className="osiris-map-panel-label">Pathogen context</div>
          <p className="bastion-city-pathogen-name">{metrics.pathogenName}</p>
          <p className="bastion-city-pathogen-blurb">{metrics.pathogenBlurb}</p>
        </div>

        <p className="bastion-city-footnote">
          Corridors show educational district mobility / spread-risk metaphor — not tracking of real
          people. Metrics from SEIR drill when linked; else population-weighted illustrative proxy.
        </p>

        <button type="button" className="bastion-city-refocus" onClick={onRefocus}>
          Re-fly to city
        </button>
      </div>
    </aside>
  );
}

export default memo(CityDetailPanel);
