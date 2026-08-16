"use client";

import { formatSimTime } from "@/lib/wargame/sim-clock";
import type { TimeScale } from "@/lib/wargame/types";
import { TIME_SCALE_LABELS, TIME_SCALES } from "@/lib/wargame/types";

type Props = {
  playing: boolean;
  onPlayToggle: () => void;
  scale: TimeScale;
  onScaleChange: (scale: TimeScale) => void;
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
      <button
        type="button"
        className="wg-btn wg-btn-primary"
        onClick={onPlayToggle}
        aria-label={playing ? "Pause simulation" : "Play simulation"}
      >
        {playing ? "PAUSE" : "PLAY"}
      </button>
      <button
        type="button"
        className="wg-btn wg-btn-ghost"
        onClick={onReset}
        aria-label="Reset simulation to t=0"
      >
        RESET
      </button>
      <div className="wg-timectl-clock" aria-live="polite">
        <span className="wg-timectl-clock-label">T+</span>
        <span className="wg-timectl-clock-value">{formatSimTime(simTimeSec)}</span>
      </div>
      <div className="wg-timectl-scale" role="group" aria-label="Time scale">
        {TIME_SCALES.map((s) => (
          <button
            key={s}
            type="button"
            className={`wg-timectl-scale-btn ${scale === s ? "is-active" : ""}`}
            onClick={() => onScaleChange(s)}
            aria-pressed={scale === s}
          >
            {TIME_SCALE_LABELS[s]}
          </button>
        ))}
      </div>
    </div>
  );
}
