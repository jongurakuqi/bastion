"use client";

import { formatSimTime } from "@/lib/preparedness/sim-clock";
import type { TimeScale } from "@/lib/preparedness/types";

const SCALES: { value: TimeScale; label: string }[] = [
  { value: 1, label: "1×" },
  { value: 15, label: "15×" },
  { value: 60, label: "1 min/s" },
  { value: 300, label: "5 min/s" },
  { value: 900, label: "15 min/s" },
  { value: 3600, label: "1 hr/s" },
];

type Props = {
  playing: boolean;
  onPlayToggle: () => void;
  scale: TimeScale;
  onScaleChange: (s: TimeScale) => void;
  simTimeSec: number;
  onReset: () => void;
};

export default function TimeControl({
  playing,
  onPlayToggle,
  scale,
  onScaleChange,
  simTimeSec,
  onReset,
}: Props) {
  return (
    <div className="wg-timectl">
      <button type="button" className="wg-btn wg-btn-primary" onClick={onPlayToggle} aria-label={playing ? "Pause" : "Play"}>
        {playing ? "Pause" : "Play"}
      </button>
      <button type="button" className="wg-btn" onClick={onReset} aria-label="Reset">
        Reset
      </button>
      <div className="wg-timectl-clock">
        <span className="wg-timectl-clock-label">T+</span>
        <span className="wg-timectl-clock-value">{formatSimTime(simTimeSec)}</span>
      </div>
      <div className="wg-timectl-scale" role="group" aria-label="Time scale">
        {SCALES.map((s) => (
          <button
            key={s.value}
            type="button"
            className={`wg-timectl-scale-btn${scale === s.value ? " is-active" : ""}`}
            aria-pressed={scale === s.value}
            onClick={() => onScaleChange(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>
    </div>
  );
}
