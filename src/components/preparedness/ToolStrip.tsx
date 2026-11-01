"use client";

import { memo } from "react";

/** Right tool strip — same places as Maritime OsirisToolStrip; pandemic tools. */

export type DesktopPanel = "layers" | "map" | "regions" | "hospitals" | "policy" | "scenarios" | null;

type Props = {
  active: DesktopPanel;
  onSelect: (panel: DesktopPanel) => void;
  layersVisible: boolean;
  onToggleLayersRail: () => void;
};

const BTNS: { id: DesktopPanel; label: string; glyph: string }[] = [
  { id: "layers", label: "Layers", glyph: "▣" },
  { id: "map", label: "Map", glyph: "◎" },
  { id: "regions", label: "Regions", glyph: "◇" },
  { id: "hospitals", label: "Hospitals", glyph: "⬡" },
  { id: "policy", label: "Policy", glyph: "⚙" },
  { id: "scenarios", label: "Scenarios", glyph: "▤" },
];

function ToolStrip({
  active,
  onSelect,
  layersVisible,
  onToggleLayersRail,
}: Props) {
  return (
    <aside className="osiris-tool-strip pointer-events-auto" aria-label="Console tools">
      <button
        type="button"
        title={layersVisible ? "Hide layer rail" : "Show layer rail"}
        aria-pressed={layersVisible}
        onClick={onToggleLayersRail}
        className={`osiris-tool-btn ${layersVisible ? "osiris-tool-btn-active" : ""}`}
      >
        <span className="osiris-tool-glyph" aria-hidden>
          ▣
        </span>
      </button>
      {BTNS.filter((b) => b.id !== "layers").map((btn) => {
        const isActive = active === btn.id;
        return (
          <button
            key={btn.label}
            type="button"
            title={btn.label}
            aria-pressed={isActive}
            onClick={() => onSelect(isActive ? null : btn.id)}
            className={`osiris-tool-btn ${isActive ? "osiris-tool-btn-active" : ""}`}
          >
            <span className="osiris-tool-glyph" aria-hidden>
              {btn.glyph}
            </span>
          </button>
        );
      })}
    </aside>
  );
}

export default memo(ToolStrip);
