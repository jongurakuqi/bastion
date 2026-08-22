"use client";

export type MapViewMode = "2d" | "3d";

type Props = {
  mode: MapViewMode;
  onChange: (mode: MapViewMode) => void;
};

/** Maritime map-mode-btn pattern — 2D / 3D projection. */
export default function ViewModeToggle({ mode, onChange }: Props) {
  return (
    <div className="map-mode-switch grid grid-cols-2 gap-2" role="group" aria-label="Map projection">
      <button
        type="button"
        className={`map-mode-btn ${mode === "3d" ? "map-mode-btn-active" : ""}`}
        aria-pressed={mode === "3d"}
        onClick={() => onChange("3d")}
      >
        <span className="map-mode-label">3D Globe</span>
      </button>
      <button
        type="button"
        className={`map-mode-btn ${mode === "2d" ? "map-mode-btn-active" : ""}`}
        aria-pressed={mode === "2d"}
        onClick={() => onChange("2d")}
      >
        <span className="map-mode-label">2D Map</span>
      </button>
    </div>
  );
}
