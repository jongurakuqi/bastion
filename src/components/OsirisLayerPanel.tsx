"use client";

import { memo, useMemo, useState } from "react";
import type { ConsoleLayerId, OsirisLayerState } from "@/lib/osiris-layers";
import { CONSOLE_LAYER_GROUPS } from "@/lib/osiris-layer-groups";

type Props = {
  layers: OsirisLayerState;
  onToggle: (id: ConsoleLayerId) => void;
  layerCounts?: Partial<Record<ConsoleLayerId, number>>;
  collapsible?: boolean;
  /** Hide duplicate header when inside mobile sheet. */
  embedded?: boolean;
};

function ConsoleLayerPanel({ layers, onToggle, layerCounts, collapsible = true, embedded = false }: Props) {
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(CONSOLE_LAYER_GROUPS.map((g) => [g.label, true]))
  );

  const activeTotal = useMemo(
    () =>
      CONSOLE_LAYER_GROUPS.reduce(
        (n, g) => n + g.layers.filter((l) => layers[l.id]).length,
        0
      ),
    [layers]
  );

  return (
    <div className={`osiris-layer-panel ${embedded ? "osiris-layer-panel-embedded" : ""}`}>
      {!embedded && (
        <div className="osiris-layer-panel-head">
          <span className="osiris-layer-panel-title">Map layers</span>
          {/* Removed "active" badge — reduces UI clutter */}
        </div>
      )}

      <div className="osiris-layer-panel-scroll styled-scrollbar">
        {CONSOLE_LAYER_GROUPS.map((group) => {
          const open = openGroups[group.label] ?? true;
          const groupActive = group.layers.some((l) => layers[l.id]);
          return (
            <section key={group.label} className="osiris-layer-group">
              <button
                type="button"
                className="osiris-layer-group-head"
                onClick={() =>
                  collapsible &&
                  setOpenGroups((prev) => ({ ...prev, [group.label]: !open }))
                }
                aria-expanded={open}
              >
                <span className="osiris-layer-group-dot" style={{ background: group.color }} />
                <span className="osiris-layer-group-label">{group.fullLabel}</span>
                {collapsible && (
                  <span className="osiris-layer-group-chevron">{open ? "▾" : "▸"}</span>
                )}
                {groupActive && <span className="osiris-layer-group-live" />}
              </button>

              {open && (
                <ul className="osiris-layer-list">
                  {group.layers.map((layer) => {
                    const count = layerCounts?.[layer.id];
                    const on = layers[layer.id];
                    return (
                      <li key={layer.id}>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          onClick={() => onToggle(layer.id)}
                          className={`osiris-layer-row ${on ? "osiris-layer-row-on" : ""}`}
                        >
                          <span className="osiris-layer-glyph" style={{ color: layer.color }}>
                            {layer.glyph}
                          </span>
                          <span className="osiris-layer-copy">
                            <span className="osiris-layer-name">{layer.label}</span>
                            {layer.hint && (
                              <span className="osiris-layer-hint">{layer.hint}</span>
                            )}
                          </span>
                          {count != null && count > 0 && (
                            <span className="osiris-layer-count">{count}</span>
                          )}
                          <span className={`osiris-mini-switch ${on ? "osiris-mini-switch-on" : ""}`}>
                            <span className="osiris-mini-switch-thumb" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default memo(ConsoleLayerPanel);
