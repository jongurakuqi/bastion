"use client";

import { memo } from "react";

import type { ConsoleMode } from "@/lib/modes/console-mode";

type Props = {
  mode: ConsoleMode;
  onChange: (mode: ConsoleMode) => void;
};

function ModeSwitch({ mode, onChange }: Props) {
  return (
    <div className="bastion-mode-switch pointer-events-auto" role="group" aria-label="Console mode">
      <button
        type="button"
        aria-pressed={mode === "satellite"}
        className={mode === "satellite" ? "is-on" : ""}
        onClick={() => onChange("satellite")}
      >
        Satellite
      </button>
      <button
        type="button"
        aria-pressed={mode === "simulation"}
        className={mode === "simulation" ? "is-on" : ""}
        onClick={() => onChange("simulation")}
      >
        Simulation
      </button>
    </div>
  );
}

export default memo(ModeSwitch);
