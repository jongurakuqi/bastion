"use client";

import { memo } from "react";

import { formatSimTime } from "@/lib/preparedness/sim-clock";
import type { TimeScale } from "@/lib/preparedness/types";

export const SPEEDS: { value: TimeScale; label: string }[] = [
  { value: 60, label: "1 min/s" },
  { value: 900, label: "15 min/s" },
  { value: 3600, label: "1 h/s" },
  { value: 21600, label: "6 h/s" },
  { value: 86400, label: "1 day/s" },
];

type Props = {
  scenarioName: string;
  simTimeSec: number;
  playing: boolean;
  scale: TimeScale;
  onPlayToggle: () => void;
  onScaleChange: (s: TimeScale) => void;
};

/** Left side of the persistent top bar: scenario name, sim clock, pause and speed. */
function MissionBar({ scenarioName, simTimeSec, playing, scale, onPlayToggle, onScaleChange }: Props) {
  return (
    <div className="mission-bar pointer-events-auto">
      <span className="mission-name" title={scenarioName}>
        <span className="mission-kicker">Scenario</span>
        <span className="mission-name-text">{scenarioName}</span>
      </span>
      <span className="mission-clock" title="Simulation clock: days, hours, minutes, seconds since detection">
        <span className="mission-clock-t">T+</span>
        <span className="mission-clock-v">{formatSimTime(simTimeSec)}</span>
      </span>
      <button
        type="button"
        className={`mission-btn ${playing ? "is-live" : ""}`}
        onClick={onPlayToggle}
        aria-pressed={playing}
        title={playing ? "Pause the clock (Space)" : "Resume the clock (Space)"}
      >
        {playing ? "Pause" : "Play"}
      </button>
      <label className="mission-speed" title="Simulation speed (keys 1 to 5, [ and ])">
        <span className="mission-speed-label">Speed</span>
        <select
          value={scale}
          onChange={(e) => onScaleChange(Number(e.target.value) as TimeScale)}
          aria-label="Simulation speed"
        >
          {SPEEDS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export default memo(MissionBar);
