"use client";

import { memo } from "react";

import { MODE_SAT_NAME, MODE_SIM_NAME } from "@/copy/brand";
import type { ConsoleMode } from "@/lib/modes/console-mode";

type Props = {
  mode: ConsoleMode;
  onChange: (mode: ConsoleMode) => void;
};

function PlanetIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="12" cy="12" rx="9" ry="3.4" fill="none" stroke="currentColor" strokeWidth="1.4" transform="rotate(-24 12 12)" />
    </svg>
  );
}

function DotGridIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor">
      {[6, 12, 18].flatMap((y) => [6, 12, 18].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />))}
    </svg>
  );
}

function ModeSwitch({ mode, onChange }: Props) {
  return (
    <div className="bastion-mode-switch pointer-events-auto" role="group" aria-label="Console mode">
      <button
        type="button"
        aria-pressed={mode === "satellite"}
        aria-label={MODE_SAT_NAME}
        title={MODE_SAT_NAME}
        className={mode === "satellite" ? "is-on" : ""}
        onClick={() => onChange("satellite")}
      >
        <PlanetIcon />
      </button>
      <button
        type="button"
        aria-pressed={mode === "simulation"}
        aria-label={MODE_SIM_NAME}
        title={MODE_SIM_NAME}
        className={mode === "simulation" ? "is-on" : ""}
        onClick={() => onChange("simulation")}
      >
        <DotGridIcon />
      </button>
    </div>
  );
}

export default memo(ModeSwitch);
