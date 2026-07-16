"use client";

import { memo } from "react";
import type { NexusState } from "@/components/NexusPanel.types";

type Props = {
  state: NexusState;
  onChange: (patch: Partial<NexusState>) => void;
  satelliteCount: number;
  satelliteLoading: boolean;
  earthquakeCount: number;
  earthquakesLoading: boolean;
};

function MapModePanel({
  state,
  onChange,
  satelliteCount,
  satelliteLoading,
  earthquakeCount,
  earthquakesLoading,
}: Props) {
  return (
    <div className="osiris-map-panel">
      <div className="osiris-map-panel-section">
        <div className="osiris-map-panel-label">Projection</div>
        <div className="map-mode-switch grid grid-cols-2 gap-2">
          <button
            type="button"
            className={`map-mode-btn ${state.mapMode === "3d" ? "map-mode-btn-active" : ""}`}
            onClick={() => onChange({ mapMode: "3d" })}
            aria-pressed={state.mapMode === "3d"}
          >
            <span className="map-mode-label">3D Globe</span>
          </button>
          <button
            type="button"
            className={`map-mode-btn ${state.mapMode === "2d" ? "map-mode-btn-active" : ""}`}
            onClick={() => onChange({ mapMode: "2d" })}
            aria-pressed={state.mapMode === "2d"}
          >
            <span className="map-mode-label">2D Map</span>
          </button>
        </div>
      </div>

      {state.mapMode === "2d" && (
        <div className="osiris-map-panel-section">
          <div className="osiris-map-panel-label">Basemap</div>
          <div className="map-mode-switch grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`map-mode-btn ${state.basemap === "dark" ? "map-mode-btn-active" : ""}`}
              onClick={() => onChange({ basemap: "dark" })}
            >
              <span className="map-mode-label">Map</span>
            </button>
            <button
              type="button"
              className={`map-mode-btn ${state.basemap === "satellite" ? "map-mode-btn-active" : ""}`}
              onClick={() => onChange({ basemap: "satellite" })}
            >
              <span className="map-mode-label">Sat</span>
            </button>
          </div>
        </div>
      )}

      <div className="osiris-map-panel-section space-y-2">
        <ToggleRow
          label="Satellites"
          sub="Live orbital positions"
          stat={satelliteLoading ? "…" : String(satelliteCount)}
          active={state.showSatellites}
          onToggle={() => onChange({ showSatellites: !state.showSatellites })}
          accent="#00E5FF"
        />
        <ToggleRow
          label="Earthquakes"
          sub="USGS M2.5+ · 24h"
          stat={earthquakesLoading ? "…" : String(earthquakeCount)}
          active={state.showEarthquakes}
          onToggle={() => onChange({ showEarthquakes: !state.showEarthquakes })}
          accent="#f97316"
        />
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  sub,
  stat,
  active,
  onToggle,
  accent,
}: {
  label: string;
  sub: string;
  stat?: string;
  active: boolean;
  onToggle: () => void;
  accent: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={onToggle}
      className={`osiris-layer-row w-full ${active ? "osiris-layer-row-on" : ""}`}
    >
      <span className="osiris-layer-glyph" style={{ color: accent }}>
        ◈
      </span>
      <span className="osiris-layer-copy text-left">
        <span className="osiris-layer-name">{label}</span>
        <span className="osiris-layer-hint">{sub}</span>
      </span>
      {stat != null && <span className="osiris-layer-count">{stat}</span>}
      <span className={`osiris-mini-switch ${active ? "osiris-mini-switch-on" : ""}`}>
        <span className="osiris-mini-switch-thumb" />
      </span>
    </button>
  );
}

export default memo(MapModePanel);
