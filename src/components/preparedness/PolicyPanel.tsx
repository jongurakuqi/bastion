"use client";

import type { PolicyLevers, Scenario } from "@/lib/preparedness/types";

type Props = {
  scenario: Scenario;
  onPolicyChange: (p: Partial<PolicyLevers>) => void;
};

export default function PolicyPanel({ scenario, onPolicyChange }: Props) {
  const p = scenario.policy;
  return (
    <div className="osiris-map-panel" role="region" aria-label="Policy levers">
      <p className="font-mono text-[10px] leading-relaxed text-[var(--accent-dim)]">
        Non-pharmaceutical interventions and medical countermeasure campaign rate for this civilian
        drill.
      </p>
      <div className="osiris-map-panel-section">
        <label className="osiris-map-panel-label">
          Distancing ({Math.round(p.distancing * 100)}%)
        </label>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(p.distancing * 100)}
          onChange={(e) => onPolicyChange({ distancing: Number(e.target.value) / 100 })}
          className="w-full accent-[var(--accent)]"
        />
      </div>
      <div className="osiris-map-panel-section">
        <label className="osiris-map-panel-label">
          Travel reduction ({Math.round(p.travelReduction * 100)}%)
        </label>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(p.travelReduction * 100)}
          onChange={(e) => onPolicyChange({ travelReduction: Number(e.target.value) / 100 })}
          className="w-full accent-[var(--accent)]"
        />
      </div>
      <div className="osiris-map-panel-section">
        <label className="osiris-map-panel-label">
          MCM campaign / day ({(p.campaignRate * 100).toFixed(2)}%)
        </label>
        <input
          type="range"
          min={0}
          max={20}
          value={Math.round(p.campaignRate * 1000)}
          onChange={(e) => onPolicyChange({ campaignRate: Number(e.target.value) / 1000 })}
          className="w-full accent-[var(--accent)]"
        />
      </div>
      <button
        type="button"
        role="switch"
        className="ix-switch"
        aria-checked={p.schoolClosed}
        onClick={() => onPolicyChange({ schoolClosed: !p.schoolClosed })}
      >
        <span className="ix-switch-track">
          <span className="ix-switch-thumb" />
        </span>
        School closures active
      </button>
    </div>
  );
}
