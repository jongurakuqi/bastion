"use client";

import { memo, useState } from "react";

import { linkedDayLabel } from "@/lib/modes/shared-view";

export type SatelliteTool = "scenes" | "layers" | "measure" | "aoi" | "compare";

const TOOLS: { id: SatelliteTool; label: string; hint: string }[] = [
  { id: "scenes", label: "Scenes", hint: "Scene catalogue" },
  { id: "layers", label: "Layers", hint: "Water layers" },
  { id: "measure", label: "Measure", hint: "Distance and area" },
  { id: "aoi", label: "AOI", hint: "Area of interest" },
  { id: "compare", label: "Compare", hint: "Swipe compare" },
];

const CHIPS = ["True colour", "SAR VV", "Water index", "Water focus"] as const;

const WATER_LAYERS = [
  "Permanent water",
  "Water now",
  "Flood extent",
  "Standing water persistence",
  "Water points",
  "Exposure boxes",
  "Population exposure",
] as const;

type Props = {
  day: number;
  regionLabel: string;
  phone: boolean;
  globe: boolean;
};

function SatelliteShell({ day, regionLabel, phone, globe }: Props) {
  const [tool, setTool] = useState<SatelliteTool>("scenes");
  const [chip, setChip] = useState<(typeof CHIPS)[number]>("Water focus");
  const [sheet, setSheet] = useState<"left" | "inspector" | null>(null);

  const leftTitle = tool === "layers" ? "Layers" : tool === "scenes" ? "Scenes" : TOOLS.find((item) => item.id === tool)?.hint;

  return (
    <div className={`sat-shell ${phone ? "is-phone" : ""} ${globe ? "is-globe" : ""} ${phone && sheet ? "is-sheet" : ""}`} data-satellite-shell="">
      <div className="sat-rail" role="toolbar" aria-label="Satellite tools">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.hint}
            aria-pressed={tool === item.id}
            className={tool === item.id ? "is-on" : ""}
            onClick={() => {
              setTool(item.id);
              setSheet("left");
            }}
          >
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="sat-chips" role="toolbar" aria-label="Imagery look">
        {CHIPS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={chip === name}
            className={chip === name ? "is-on" : ""}
            onClick={() => setChip(name)}
          >
            {name}
          </button>
        ))}
      </div>

      {(!phone || sheet === "left") && !(phone && globe && sheet !== "left") && (
        <aside className="sat-panel sat-panel-left glass-panel" aria-label={leftTitle ?? "Scenes"}>
          <header className="sat-panel-head">
            <h2>{leftTitle}</h2>
            {phone && (
              <button type="button" className="sat-panel-close" onClick={() => setSheet(null)} aria-label="Close panel">
                Close
              </button>
            )}
          </header>
          <div className="sat-panel-body">
            {tool === "scenes" && (
              <p className="sat-empty">
                No scenes loaded. The catalogue is empty in this phase. Nothing here is a real acquisition.
              </p>
            )}
            {tool === "layers" && (
              <ul className="sat-layer-list">
                {WATER_LAYERS.map((name) => (
                  <li key={name}>
                    <span>{name}</span>
                    <em>Not loaded</em>
                  </li>
                ))}
              </ul>
            )}
            {tool !== "scenes" && tool !== "layers" && (
              <p className="sat-empty">
                {TOOLS.find((item) => item.id === tool)?.hint} is not available until a scene is loaded.
              </p>
            )}
          </div>
        </aside>
      )}

      {(!phone || sheet === "inspector") && !(phone && globe && sheet !== "inspector") && (
        <aside className="sat-panel sat-panel-right glass-panel" aria-label="Inspector">
          <header className="sat-panel-head">
            <h2>Inspector</h2>
            {phone && (
              <button type="button" className="sat-panel-close" onClick={() => setSheet(null)} aria-label="Close inspector">
                Close
              </button>
            )}
          </header>
          <div className="sat-panel-body">
            <p className="sat-empty">No scene selected. Sensor, product, date, resolution, and cloud stay blank until a scene is loaded.</p>
            <dl className="sat-facts">
              <div>
                <dt>Sensor</dt>
                <dd>Not available</dd>
              </div>
              <div>
                <dt>Acquired</dt>
                <dd>Not available</dd>
              </div>
              <div>
                <dt>Resolution</dt>
                <dd>Not available</dd>
              </div>
              <div>
                <dt>Cloud</dt>
                <dd>Not available</dd>
              </div>
            </dl>
            <p className="sat-derived">Derived, not ground truth</p>
          </div>
        </aside>
      )}

      {phone && (
        <button type="button" className="sat-inspector-open" onClick={() => setSheet("inspector")}>
          Inspector
        </button>
      )}

      <div className="sat-timeline" aria-label="Acquisition timeline">
        <div className="sat-timeline-empty">No acquisitions in the loaded catalogue.</div>
        <p>{linkedDayLabel(day)}</p>
      </div>

      <div className="sat-furniture" aria-hidden={false}>
        <span className="sat-scale">Scale waits for a scene</span>
        <span className="sat-north">N</span>
        <span className="sat-region">{regionLabel}</span>
        <span className="sat-attrib">No imagery source loaded</span>
      </div>
    </div>
  );
}

export default memo(SatelliteShell);
