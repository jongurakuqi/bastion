"use client";

import { memo, useEffect, useMemo, useState } from "react";

import { dailyAgeBadge, staticAgeBadge } from "@/lib/gibs/age";
import { shiftDate, utcToday } from "@/lib/gibs/dates";
import { ROLE_LABEL, type GibsRole } from "@/lib/gibs/roles";
import { linkedDayLabel } from "@/lib/modes/shared-view";

export type SatelliteTool = "scenes" | "layers" | "measure" | "aoi" | "compare";

export type GibsCatalogLayer = {
  role: GibsRole;
  id: string;
  title: string;
  maxZoom: number;
  date: string;
  windowMissed: boolean;
};

export type GibsCatalog = {
  layers: GibsCatalogLayer[];
  attribution: string;
  sourceUrl: string;
  note: string;
};

const TOOLS: { id: SatelliteTool; label: string; hint: string }[] = [
  { id: "scenes", label: "Scenes", hint: "Scene catalogue" },
  { id: "layers", label: "Layers", hint: "Imagery layers" },
  { id: "measure", label: "Measure", hint: "Distance and area" },
  { id: "aoi", label: "AOI", hint: "Area of interest" },
  { id: "compare", label: "Compare", hint: "Swipe compare" },
];

type Props = {
  day: number;
  regionLabel: string;
  phone: boolean;
  globe: boolean;
  catalog: GibsCatalog | null;
  catalogError: string | null;
  role: GibsRole;
  date: string;
  compareDate: string | null;
  compareSplit: number;
  zoom: number;
  flat: boolean;
  warning: string | null;
  cached: boolean;
  onRole: (role: GibsRole) => void;
  onDate: (date: string) => void;
  onLatest: () => void;
  onCompareDate: (date: string | null) => void;
  onCompareSplit: (split: number) => void;
};

function SatelliteShell({
  day,
  regionLabel,
  phone,
  globe,
  catalog,
  catalogError,
  role,
  date,
  compareDate,
  compareSplit,
  zoom,
  flat,
  warning,
  cached,
  onRole,
  onDate,
  onLatest,
  onCompareDate,
  onCompareSplit,
}: Props) {
  const [tool, setTool] = useState<SatelliteTool>("layers");
  const [sheet, setSheet] = useState<"left" | "inspector" | null>(null);
  const layer = catalog?.layers.find((item) => item.role === role) ?? null;
  const leftTitle = tool === "layers" ? "Layers" : tool === "scenes" ? "Scenes" : TOOLS.find((item) => item.id === tool)?.hint;
  const badge = useMemo(() => {
    if (!layer) return null;
    if (layer.role === "blue-marble") return staticAgeBadge(cached, Boolean(warning));
    return dailyAgeBadge(date, new Date(), cached, Boolean(warning));
  }, [layer, date, cached, warning]);
  const overzoom = Boolean(layer && flat && zoom > layer.maxZoom + 0.05);

  useEffect(() => {
    if (tool === "compare" && layer && layer.role !== "blue-marble" && !compareDate) {
      onCompareDate(shiftDate(date, -1));
    }
    if (tool !== "compare" && compareDate) onCompareDate(null);
  }, [tool, layer, date, compareDate, onCompareDate]);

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

      <div className="sat-chips" role="toolbar" aria-label="Imagery layer">
        <span className="sat-near">Near-live</span>
        {(catalog?.layers ?? []).map((item) => (
          <button
            key={item.role}
            type="button"
            aria-pressed={role === item.role}
            className={role === item.role ? "is-on" : ""}
            onClick={() => onRole(item.role)}
          >
            {ROLE_LABEL[item.role]}
          </button>
        ))}
      </div>

      {layer && layer.role !== "blue-marble" && (
        <div className="sat-dates" role="group" aria-label="Composite date">
          <button type="button" onClick={() => onDate(shiftDate(date, -1))} aria-label="Previous day">
            Prev
          </button>
          <input
            type="date"
            value={date}
            max={utcToday()}
            min="2000-01-01"
            aria-label="Composite date"
            onChange={(event) => {
              if (event.target.value) onDate(event.target.value);
            }}
          />
          <button type="button" onClick={() => onDate(shiftDate(date, 1))} aria-label="Next day" disabled={date >= utcToday()}>
            Next
          </button>
          <button type="button" onClick={onLatest}>
            Latest
          </button>
        </div>
      )}

      {(!phone || sheet === "left") && !(phone && globe && sheet !== "left") && (
        <aside className="sat-panel sat-panel-left glass-panel" aria-label={leftTitle ?? "Layers"}>
          <header className="sat-panel-head">
            <h2>{leftTitle}</h2>
            {phone && (
              <button type="button" className="sat-panel-close" onClick={() => setSheet(null)} aria-label="Close panel">
                Close
              </button>
            )}
          </header>
          <div className="sat-panel-body">
            {catalogError && <p className="sat-empty">{catalogError}</p>}
            {!catalog && !catalogError && <p className="sat-empty">Loading the near-live catalogue.</p>}
            {tool === "layers" && catalog && (
              <ul className="sat-layer-list">
                {catalog.layers.map((item) => (
                  <li key={item.id}>
                    <span>{ROLE_LABEL[item.role]}</span>
                    <em>{item.role === "blue-marble" ? "static" : item.date}</em>
                  </li>
                ))}
              </ul>
            )}
            {tool === "scenes" && (
              <p className="sat-empty">Scene search is a later phase. This view shows daily GIBS composites only.</p>
            )}
            {tool === "compare" && layer && layer.role !== "blue-marble" && (
              <label className="sat-compare-pick">
                Compare date
                <input
                  type="date"
                  value={compareDate ?? shiftDate(date, -1)}
                  max={utcToday()}
                  onChange={(event) => onCompareDate(event.target.value || null)}
                />
              </label>
            )}
            {tool !== "scenes" && tool !== "layers" && tool !== "compare" && (
              <p className="sat-empty">{TOOLS.find((item) => item.id === tool)?.hint} is not available in this phase.</p>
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
            <p className="sat-empty">
              {layer ? layer.title : "No imagery layer selected."} Near-live daily composite. Not ground truth, not a prediction, and not medical guidance.
            </p>
            <dl className="sat-facts">
              <div>
                <dt>Source</dt>
                <dd>NASA GIBS / EOSDIS</dd>
              </div>
              <div>
                <dt>Layer</dt>
                <dd>{layer?.id ?? "Not available"}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{layer?.role === "blue-marble" ? "Static base" : date}</dd>
              </div>
              <div>
                <dt>Native zoom</dt>
                <dd>{layer ? `to ${layer.maxZoom}` : "Not available"}</dd>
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
        <div className="sat-timeline-empty">
          {layer ? `${ROLE_LABEL[layer.role]} daily composite` : "No imagery catalogue loaded."}
        </div>
        <p>{linkedDayLabel(day)}</p>
      </div>

      {badge && (
        <p className={`sat-age is-${badge.tone}`} data-age-badge="">
          {badge.text}
        </p>
      )}
      {overzoom && (
        <p className="sat-limit">
          {role === "blue-marble"
            ? `Source detail limit: native zoom ${layer?.maxZoom}. The picture is stretched, not sharper.`
            : "Source detail limit: about 250 m"}
        </p>
      )}
      {!flat && <p className="sat-limit">Imagery is on the 2D map in this phase. Switch to 2D to see it.</p>}
      {warning && (
        <p className="sat-warn" role="status">
          {warning}
        </p>
      )}
      {compareDate && layer && (
        <label className="sat-split">
          Compare split
          <input
            type="range"
            min={10}
            max={90}
            value={Math.round(compareSplit * 100)}
            onChange={(event) => onCompareSplit(Number(event.target.value) / 100)}
          />
        </label>
      )}

      <div className="sat-furniture" aria-hidden={false}>
        <span className="sat-scale">Scale follows the map zoom</span>
        <span className="sat-north">N</span>
        <span className="sat-region">{regionLabel}</span>
        <a className="sat-attrib" href={catalog?.sourceUrl ?? "https://nasa-gibs.github.io/gibs-api-docs/"} target="_blank" rel="noopener noreferrer">
          Imagery: NASA GIBS / EOSDIS
        </a>
        <span className="sat-derived-note">Derived, not ground truth</span>
      </div>
    </div>
  );
}

export default memo(SatelliteShell);
