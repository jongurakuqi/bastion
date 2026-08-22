"use client";

import {
  blankPreparedness,
  demoHospitalSurge,
  demoImportationWave,
  demoPolicyDrill,
} from "@/lib/preparedness/scenarios";
import type { Scenario } from "@/lib/preparedness/types";

type Props = {
  /** When true, render list only (slideout). When false, full modal. */
  embedded?: boolean;
  open?: boolean;
  onClose?: () => void;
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

function ScenarioList({ onPick }: { onPick: (s: Scenario) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {CHOICES.map((c) => (
        <li key={c.label}>
          <button
            type="button"
            className="osiris-layer-row w-full text-left"
            onClick={() => onPick(c.build())}
          >
            <span className="osiris-layer-copy">
              <span className="osiris-layer-name">{c.label}</span>
              <span className="osiris-layer-hint">{c.desc}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function ScenarioPicker({ embedded, open = true, onClose, onPick }: Props) {
  const handlePick = (s: Scenario) => {
    onPick(s);
    onClose?.();
  };

  if (embedded) {
    return (
      <div className="osiris-map-panel">
        <ScenarioList onPick={handlePick} />
        <p className="font-mono text-[9px] leading-relaxed text-[var(--accent-dim)]">
          Civilian pandemic-preparedness drills only. Illustrative SEIR parameters for education and
          policy rehearsal.
        </p>
      </div>
    );
  }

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
          <ScenarioList onPick={handlePick} />
        </div>
      </div>
    </div>
  );
}
