"use client";

/**
 * City detail inspector — local preparedness metrics when a major city is focused.
 * Glass panel consistent with Maritime / Bastion chrome.
 */

import { memo } from "react";

import type { Place } from "@/data/places";
import type { CityLocalMetrics } from "@/lib/preparedness/map-features";
import { crowdHeadcount, residentsPerPerson } from "@/lib/preparedness/street-crowd";

type Props = {
  metrics: CityLocalMetrics;
  onClose: () => void;
  onRefocus: () => void;
  /** Nudge left when Map/Regions slideout is open. */
  shifted?: boolean;
  nearbyPort?: Place | null;
  onOpenHyperion?: (port: Place) => void;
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

function CityDetailPanel({ metrics, onClose, onRefocus, shifted, nearbyPort = null, onOpenHyperion }: Props) {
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
          {crowdNote(metrics.name, metrics.population)} Green is well. Red has the pathogen, and only
          as many people as that share of the city. Metrics from the SEIR drill when the city is
          linked; otherwise a population-weighted proxy. Not a tracker of real people.
        </p>

        <button type="button" className="bastion-city-refocus" onClick={onRefocus}>
          Re-fly to city
        </button>
        {nearbyPort && onOpenHyperion && (
          <div className="bastion-city-block">
            <div className="osiris-map-panel-label">Port</div>
            <p className="bastion-city-pathogen-name">{nearbyPort.name}</p>
            <dl className="bastion-city-stats">
              <div>
                <dt>People in the city</dt>
                <dd>{fmt(metrics.population)}</dd>
              </div>
              <div>
                <dt>Ships in port now</dt>
                <dd>0</dd>
              </div>
              <div>
                <dt>Waiting at anchor</dt>
                <dd>—</dd>
              </div>
            </dl>
            <p className="bastion-city-footnote">AIS is not loaded, so no ship count is invented.</p>
            <button type="button" className="bastion-city-refocus" onClick={() => onOpenHyperion(nearbyPort)}>
              Open in Hyperion
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

function crowdNote(name: string, population: number): string {
  const shown = crowdHeadcount(population);
  const each = residentsPerPerson(population, shown);
  const people = population.toLocaleString("en-US");
  const drawn = shown.toLocaleString("en-US");
  const scale = each === 1 ? "one resident" : `${each.toLocaleString("en-US")} residents`;
  return `${name} is ${people} people. ${drawn} are on the map, split across its neighborhoods by size, so each person stands for ${scale}. They walk one of 1,000 day patterns: meet, linger, go home, and stay.`;
}

export default memo(CityDetailPanel);
