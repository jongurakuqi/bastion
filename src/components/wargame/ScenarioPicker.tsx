"use client";

import type { Scenario } from "@/lib/wargame/types";
import {
  blankScenario,
  combinatorialWave,
  demoCrossPolarShowcase,
  demoNorthPacificShot,
  demoRegionalAsia,
  demoTriadSurge,
  estimatedSandboxCombinations,
  launchComboCount,
} from "@/lib/wargame/scenarios";

type Choice = { id: string; label: string; description: string; build: () => Scenario };

const CHOICES: Choice[] = [
  {
    id: "blank",
    label: "Sandbox",
    description: "Empty world. Click a launcher, click an aim point, fire.",
    build: () => blankScenario(),
  },
  {
    id: "demo_np",
    label: "North Pacific single-shot",
    description:
      "Illustrates boost/coast/terminal phases with one Minuteman III over empty ocean.",
    build: () => demoNorthPacificShot(),
  },
  {
    id: "demo_showcase",
    label: "Cross-polar showcase",
    description:
      "Multiple ICBMs and SLBMs over the pole. Demonstrates MIRV separation and time compression.",
    build: () => demoCrossPolarShowcase(),
  },
  {
    id: "demo_triad",
    label: "Triad surge",
    description: "Illustrative US / RU / allied triad tracks with offshore aim points.",
    build: () => demoTriadSurge(),
  },
  {
    id: "demo_asia",
    label: "Regional Asia",
    description: "Illustrative South / East Asian ballistic and cruise tracks over ocean.",
    build: () => demoRegionalAsia(),
  },
  {
    id: "wave_1",
    label: "Combinatorial wave #1",
    description: "Deterministic multi-track sample from the launcher × missile × ocean matrix.",
    build: () => combinatorialWave(1, 28),
  },
  {
    id: "wave_2",
    label: "Combinatorial wave #2",
    description: "Alternate seed — different mix of nations and delivery systems.",
    build: () => combinatorialWave(2, 28),
  },
  {
    id: "wave_7",
    label: "Combinatorial wave #7",
    description: "High-density sample for stress-testing the operational picture.",
    build: () => combinatorialWave(7, 40),
  },
];

type Props = {
  open: boolean;
  onClose: () => void;
  onPick: (scenario: Scenario) => void;
};

export default function ScenarioPicker({ open, onClose, onPick }: Props) {
  if (!open) return null;
  const pairs = launchComboCount();
  const combos = estimatedSandboxCombinations();
  return (
    <div className="wg-modal-backdrop" onClick={onClose}>
      <div className="wg-modal" onClick={(e) => e.stopPropagation()}>
        <div className="wg-modal-header">
          <h2 className="wg-modal-title">Load scenario</h2>
          <button type="button" className="wg-panel-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="wg-modal-meta">
          {pairs} launcher×missile pairs · ~{combos.toLocaleString()} in-range ocean aim
          combinations in sandbox
        </p>
        <div className="wg-modal-list">
          {CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              className="wg-scen-card"
              onClick={() => {
                onPick(c.build());
                onClose();
              }}
            >
              <div className="wg-scen-label">{c.label}</div>
              <div className="wg-scen-desc">{c.description}</div>
            </button>
          ))}
        </div>
        <div className="wg-modal-footnote">
          All scenarios use publicly published open-source data. Aim points are chosen
          over unpopulated ocean where possible. This platform is a strategic-stability
          modelling tool, not a war-planning or targeting product.
        </div>
      </div>
    </div>
  );
}
