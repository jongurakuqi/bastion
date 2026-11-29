"use client";

import { memo } from "react";

/** Left layer rail — Maritime osiris-layer-rail pattern; pandemic layers. */

export type LayerId = "incidence" | "hospitals" | "supplies" | "cities" | "mobility";

type Props = {
  layers: Record<LayerId, boolean>;
  onToggle: (id: LayerId) => void;
  visible: boolean;
};

const ROWS: { id: LayerId; label: string; hint: string; color: string }[] = [
  { id: "incidence", label: "Incidence heat", hint: "Regional case incidence", color: "#eab308" },
  { id: "hospitals", label: "Hospitals", hint: "Global facilities + surge stress", color: "#5eead4" },
  { id: "supplies", label: "MCM logistics", hint: "Countermeasure stock nodes", color: "#60a5fa" },
  { id: "cities", label: "Major cities", hint: "Capitals & megacity hotspots", color: "#14b8a6" },
  { id: "mobility", label: "City mobility", hint: "District corridors at city zoom", color: "#99f6e4" },
];

function LayerRail({ layers, onToggle, visible }: Props) {
  if (!visible) return null;
  return (
    <aside className="osiris-layer-rail pointer-events-auto" aria-label="Map layers">
      <div className="osiris-layer-panel osiris-layer-panel-embedded glass-panel">
        <div className="osiris-layer-panel-head">
          <span className="osiris-layer-panel-title">Map layers</span>
        </div>
        <div className="osiris-layer-panel-scroll styled-scrollbar">
          <ul className="osiris-layer-list">
            {ROWS.map((layer) => {
              const on = layers[layer.id];
              return (
                <li key={layer.id}>
                  <button
                    type="button"
                    className={`osiris-layer-row ${on ? "osiris-layer-row-on" : ""}`}
                    onClick={() => onToggle(layer.id)}
                    aria-pressed={on}
                    title={layer.hint}
                  >
                    <span className="osiris-layer-glyph" style={{ color: layer.color }}>
                      ●
                    </span>
                    <span className="osiris-layer-copy">
                      <span className="osiris-layer-name">{layer.label}</span>
                      <span className="osiris-layer-hint">{layer.hint}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </aside>
  );
}

export default memo(LayerRail);
