"use client";

/**
 * ViewModeToggle — 2D (flat mercator) / 3D (globe) switch.
 * Mirrors the maritime console map-mode control pattern, restyled for C2.
 */

export type MapViewMode = "2d" | "3d";

type Props = {
  mode: MapViewMode;
  onChange: (mode: MapViewMode) => void;
};

export default function ViewModeToggle({ mode, onChange }: Props) {
  return (
    <div className="wg-view-toggle" role="group" aria-label="Map projection">
      <button
        type="button"
        className={`wg-view-btn${mode === "2d" ? " is-active" : ""}`}
        aria-pressed={mode === "2d"}
        onClick={() => onChange("2d")}
      >
        2D
      </button>
      <button
        type="button"
        className={`wg-view-btn${mode === "3d" ? " is-active" : ""}`}
        aria-pressed={mode === "3d"}
        onClick={() => onChange("3d")}
      >
        3D
      </button>
    </div>
  );
}
