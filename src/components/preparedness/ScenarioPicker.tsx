"use client";

import {
  blankPreparedness,
  demoHospitalSurge,
  demoImportationWave,
  demoPolicyDrill,
} from "@/lib/preparedness/scenarios";
import type { Scenario } from "@/lib/preparedness/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onPick: (s: Scenario) => void;
};

const CHOICES: { label: string; desc: string; build: () => Scenario }[] = [
  {
    label: "Importation wave — multi-city",
    desc: "Sequential natural importations into high-connectivity metros.",
    build: demoImportationWave,
  },
  {
    label: "Hospital surge stress test",
    desc: "Concentrated metro cluster to stress beds, ICU, and supply burn.",
    build: demoHospitalSurge,
  },
  {
    label: "Policy drill — strong NPIs + campaign",
    desc: "Stronger distancing, travel cuts, and faster MCM campaign.",
    build: demoPolicyDrill,
  },
  {
    label: "Sandbox",
    desc: "No active seeds — adjust policy levers only.",
    build: blankPreparedness,
  },
];

export default function ScenarioPicker({ open, onClose, onPick }: Props) {
  if (!open) return null;
  return (
    <div className="wg-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="wg-modal"
        role="dialog"
        aria-label="Load preparedness scenario"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wg-modal-header">
          <h2 className="wg-modal-title">Preparedness scenarios</h2>
          <button type="button" className="wg-panel-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <div className="wg-modal-list">
          {CHOICES.map((c) => (
            <button
              key={c.label}
              type="button"
              className="wg-scen-card"
              onClick={() => {
                onPick(c.build());
                onClose();
              }}
            >
              <div className="wg-scen-label">{c.label}</div>
              <div className="wg-scen-desc">{c.desc}</div>
            </button>
          ))}
        </div>
        <p className="wg-modal-footnote">
          Civilian pandemic-preparedness drills only. Models use illustrative SEIR parameters for
          education and policy rehearsal — not clinical or operational targeting of any kind.
        </p>
      </div>
    </div>
  );
}
