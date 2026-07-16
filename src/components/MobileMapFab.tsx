"use client";

import { memo } from "react";

type Props = {
  hidden?: boolean;
  showSatellites: boolean;
  onToggleSatellites: () => void;
  onResetView: () => void;
  mapMode: "2d" | "3d";
  showRadiusMeasure: boolean;
  onToggleRadiusMeasure: () => void;
};

function MobileMapFab({
  hidden,
  showSatellites,
  onToggleSatellites,
  onResetView,
  mapMode,
  showRadiusMeasure,
  onToggleRadiusMeasure,
}: Props) {
  return (
    <div
      className={`mobile-map-fab pointer-events-auto ${hidden ? "mobile-map-fab-hidden" : ""}`}
      aria-label="Map quick controls"
      aria-hidden={hidden}
    >
      <button
        type="button"
        className="mobile-map-fab-btn"
        title="Reset view"
        aria-label="Reset map view"
        onClick={onResetView}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"
            stroke="currentColor"
            strokeWidth="1.4"
          />
          <circle cx="12" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      <button
        type="button"
        className={`mobile-map-fab-btn ${showSatellites ? "mobile-map-fab-btn-active" : ""}`}
        title={showSatellites ? "Hide satellites" : "Show satellites"}
        aria-label={showSatellites ? "Hide satellites" : "Show satellites"}
        aria-pressed={showSatellites}
        onClick={onToggleSatellites}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <path
            d="M4 12h16M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="1.2"
            opacity="0.35"
          />
          <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" />
          <ellipse cx="12" cy="12" rx="9" ry="4" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <button
        type="button"
        className={`mobile-map-fab-btn ${showRadiusMeasure ? "mobile-map-fab-btn-active" : ""}`}
        title={showRadiusMeasure ? "Hide radius measurement (RD)" : "Show radius measurement (RD)"}
        aria-label={showRadiusMeasure ? "Hide radius measurement" : "Show radius measurement"}
        aria-pressed={showRadiusMeasure}
        onClick={onToggleRadiusMeasure}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.4" opacity="0.85" />
          <path d="M12 4v4M20 12h-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
          <path d="M12 20v-4M4 12h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.55" />
        </svg>
        <span className="sr-only">RD</span>
      </button>
      <span className="mobile-map-fab-mode" aria-hidden>
        {mapMode === "3d" ? "3D" : "2D"}
      </span>
    </div>
  );
}

export default memo(MobileMapFab);
