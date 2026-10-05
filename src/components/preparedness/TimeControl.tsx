"use client";

import { formatSimTime } from "@/lib/preparedness/sim-clock";
import type { TimeScale } from "@/lib/preparedness/types";

const SCALES: { value: TimeScale; label: string }[] = [
  { value: 60, label: "1m/s" },
  { value: 900, label: "15m/s" },
  { value: 3600, label: "1h/s" },
  { value: 21600, label: "Fast" },
  { value: 86400, label: "Very Fast" },
];

type Props = {
  playing: boolean;
  onPlayToggle: () => void;
  scale: TimeScale;
  onScaleChange: (s: TimeScale) => void;
  simTimeSec: number;
  onReset: () => void;
  onStressDrill?: () => void;
};

/** Sim clock controls for Map slideout — maritime button grammar. */
export default function TimeControl({
  playing,
  onPlayToggle,
  scale,
  onScaleChange,
  simTimeSec,
  onReset,
  onStressDrill,
}: Props) {
  return (
    <div className="osiris-map-panel-section">
      <div className="osiris-map-panel-label">Simulation time</div>
      <div className="flex items-center gap-2 font-mono text-xs text-[var(--foreground)]">
        <span className="text-[var(--accent-dim)]">T+</span>
        <span className="tabular-nums tracking-wide">{formatSimTime(simTimeSec)}</span>
      </div>
      <div className="map-mode-switch grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`map-mode-btn ${playing ? "map-mode-btn-active" : ""}`}
          onClick={onPlayToggle}
          aria-pressed={playing}
        >
          <span className="map-mode-label">{playing ? "Pause" : "Play"}</span>
        </button>
        <button type="button" className="map-mode-btn" onClick={onReset} aria-label="Reset">
          <span className="map-mode-label">Reset</span>
        </button>
      </div>
      {onStressDrill && (
        <button
          type="button"
          className="map-mode-btn map-mode-btn-active bastion-stress-drill-btn"
          onClick={onStressDrill}
        >
          <span className="map-mode-label">Run stress drill</span>
        </button>
      )}
      <div className="osiris-map-panel-label">Time scale</div>
      <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Time scale">
        {SCALES.map((s) => (
          <button
            key={s.value}
            type="button"
            className={`map-mode-btn ${scale === s.value ? "map-mode-btn-active" : ""}`}
            aria-pressed={scale === s.value}
            onClick={() => onScaleChange(s.value)}
          >
            <span className="map-mode-label">{s.label}</span>
          </button>
        ))}
      </div>
      <p className="bastion-focus-cities-hint" style={{ marginTop: 6 }}>
        Fast = 6h/s · Very Fast = 1 day/s — heat &amp; hospital stress should shift within seconds.
      </p>
    </div>
  );
}
