"use client";

import { memo } from "react";

import { MODE_SAT_NAME, MODE_SIM_NAME } from "@/copy/brand";
import type { ConsoleMode } from "@/lib/modes/console-mode";

type Props = {
  mode: ConsoleMode;
  onChange: (mode: ConsoleMode) => void;
};

function TargetIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <path d="M12 2.8v3.2M12 18v3.2M2.8 12h3.2M18 12h3.2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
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
        <TargetIcon />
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
