"use client";

import { memo } from "react";

import { MODE_SAT_NAME, MODE_SIM_NAME } from "@/copy/brand";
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
        {MODE_SAT_NAME}
      </button>
      <button
        type="button"
        aria-pressed={mode === "simulation"}
        className={mode === "simulation" ? "is-on" : ""}
        onClick={() => onChange("simulation")}
      >
        {MODE_SIM_NAME}
      </button>
    </div>
  );
}

export default memo(ModeSwitch);
