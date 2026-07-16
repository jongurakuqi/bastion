"use client";

import { NEWS_PRODUCT } from "@/lib/brand";

type DesktopPanel = "layers" | "map" | "straits" | "ports" | "ofac" | "mda" | null;

type Props = {
  active: DesktopPanel;
  onSelect: (panel: DesktopPanel) => void;
  onOpenNews: () => void;
  intelOpen?: boolean;
  layersVisible: boolean;
  onToggleLayersRail: () => void;
};

const BTNS: { id: DesktopPanel | "news"; label: string; glyph: string }[] = [
  { id: "layers", label: "Layers", glyph: "▣" },
  { id: "map", label: "Map", glyph: "◎" },
  { id: "straits", label: "Straits", glyph: "◇" },
  { id: "ports", label: "Ports", glyph: "⬡" },
  { id: "ofac", label: "OFAC", glyph: "⊘" },
  { id: "mda", label: "MDA", glyph: "◈" },
  { id: "news", label: NEWS_PRODUCT.mobileLabel, glyph: "▤" },
];

export default function OsirisToolStrip({
  active,
  onSelect,
  onOpenNews,
  intelOpen,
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
        const isNews = btn.id === "news";
        const isActive = isNews ? Boolean(intelOpen) : active === btn.id;
        return (
          <button
            key={btn.label}
            type="button"
            title={btn.label}
            aria-pressed={isActive}
            onClick={() => {
              if (isNews) {
                onOpenNews();
                onSelect(null);
                return;
              }
              onSelect(isActive ? null : (btn.id as DesktopPanel));
            }}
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

export type { DesktopPanel };
