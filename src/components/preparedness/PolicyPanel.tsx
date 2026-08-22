"use client";

import type { PolicyLevers, Scenario } from "@/lib/preparedness/types";

type Props = {
  scenario: Scenario;
  onPolicyChange: (p: Partial<PolicyLevers>) => void;
};

export default function PolicyPanel({ scenario, onPolicyChange }: Props) {
  const p = scenario.policy;
  return (
    <div className="wg-panel" role="region" aria-label="Policy levers">
      <div className="wg-panel-brief-kicker">Policy levers</div>
      <p className="wg-panel-brief-body" style={{ marginBottom: 12 }}>
        Non-pharmaceutical interventions and medical countermeasure campaign rate for this civilian drill.
      </p>
      <label className="wg-panel-label">Distancing ({Math.round(p.distancing * 100)}%)</label>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(p.distancing * 100)}
        onChange={(e) => onPolicyChange({ distancing: Number(e.target.value) / 100 })}
        style={{ width: "100%", marginBottom: 12 }}
      />
      <label className="wg-panel-label">Travel reduction ({Math.round(p.travelReduction * 100)}%)</label>
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(p.travelReduction * 100)}
        onChange={(e) => onPolicyChange({ travelReduction: Number(e.target.value) / 100 })}
        style={{ width: "100%", marginBottom: 12 }}
      />
      <label className="wg-panel-label">MCM campaign / day ({(p.campaignRate * 100).toFixed(2)}%)</label>
      <input
        type="range"
        min={0}
        max={20}
        value={Math.round(p.campaignRate * 1000)}
        onChange={(e) => onPolicyChange({ campaignRate: Number(e.target.value) / 1000 })}
        style={{ width: "100%", marginBottom: 12 }}
      />
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
        <input
          type="checkbox"
          checked={p.schoolClosed}
          onChange={(e) => onPolicyChange({ schoolClosed: e.target.checked })}
        />
        School closures active
      </label>
    </div>
  );
}
