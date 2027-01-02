"use client";

import { memo } from "react";

import { CHOKEPOINTS, PORTS, type Place } from "@/data/places";
import {
  HYPERION_LAYERS,
  SHIP_CATEGORIES,
  VESSEL_SOURCE_NOTE,
  type HyperionLayerId,
  type VesselRow,
} from "@/lib/hyperion/catalog";
import { hullPath } from "@/lib/hyperion/vessel-hull";
import HoloPanel from "./HoloPanel";

function HyperionShipsPanel({ vessels, phone = false }: { vessels: VesselRow[]; phone?: boolean }) {
  return (
    <HoloPanel
      id="hyperion-ships"
      title="Ships"
      kind="work"
      badge={`${vessels.length} reported`}
      width={320}
      pinned
      summonKey={phone ? "phone-ships" : undefined}
      maxBody={() => 280}
      defaultPos={() => ({ x: 16, y: 64 })}
    >
      <div className="cc-body">
        <p className="cc-note">{VESSEL_SOURCE_NOTE}</p>
        <dl className="cc-list">
          <div className="cc-row">
            <dt>Ships</dt>
            <dd>{vessels.length}</dd>
          </div>
          <div className="cc-row">
            <dt>Ports</dt>
            <dd>{PORTS.length}</dd>
          </div>
          <div className="cc-row">
            <dt>Chokepoints</dt>
            <dd>{CHOKEPOINTS.length}</dd>
          </div>
        </dl>
        {vessels.length === 0 ? (
          <p className="cc-note">The ship list stays empty until a position source reports a vessel.</p>
        ) : (
          <ul className="pp-list">
            {vessels.slice(0, 12).map((vessel) => (
              <li key={vessel.id}>
                <button type="button" className="pp-person">
                  <span>{vessel.name}</span>
                  <span>{vessel.mmsi}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </HoloPanel>
  );
}

type LayerProps = {
  layers: Record<HyperionLayerId, boolean>;
  onToggle: (id: HyperionLayerId) => void;
};

function HyperionLayerRail({ layers, onToggle }: LayerProps) {
  return (
    <aside className="osiris-layer-rail pointer-events-auto" aria-label="Map layers">
      <div className="osiris-layer-panel osiris-layer-panel-embedded glass-panel">
        <div className="osiris-layer-panel-head">
          <span className="osiris-layer-panel-title">Map layers</span>
        </div>
        <div className="osiris-layer-panel-scroll styled-scrollbar">
          <ul className="osiris-layer-list">
            {HYPERION_LAYERS.map((layer) => {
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

function HyperionVesselTable({ vessels }: { vessels: VesselRow[] }) {
  return (
    <aside className="bastion-pathogen-rail pointer-events-auto" aria-label="Vessel catalog">
      <div className="osiris-layer-panel glass-panel bastion-pathogen-panel">
        <div className="osiris-layer-panel-head">
          <span className="osiris-layer-panel-title">Vessels</span>
          <span className="osiris-layer-panel-badge">{vessels.length} ships</span>
        </div>
        <p className="bastion-pathogen-disclaimer">{VESSEL_SOURCE_NOTE}</p>
        <div className="osiris-layer-panel-scroll styled-scrollbar bastion-pathogen-scroll">
          {SHIP_CATEGORIES.map((category) => {
            const rows = vessels.filter((vessel) => vessel.category === category.id);
            return (
              <div key={category.id} className="bastion-pathogen-group">
                <div className="osiris-layer-group-head" style={{ cursor: "default" }}>
                  <span className="osiris-layer-group-dot" style={{ background: category.color }} />
                  <span className="osiris-layer-group-label">
                    {category.label} · {rows.length}
                  </span>
                </div>
                {rows.length === 0 ? (
                  <p className="cc-note">No reported ships in this class.</p>
                ) : (
                  <ul className="osiris-layer-list">
                    {rows.map((vessel) => (
                      <li key={vessel.id}>
                        <div className="osiris-layer-row">
                          <span className="osiris-layer-copy">
                            <span className="osiris-layer-name">{vessel.name}</span>
                            <span className="osiris-layer-hint">
                              MMSI {vessel.mmsi}
                              {vessel.speedKn != null ? ` · ${vessel.speedKn.toFixed(1)} kn` : ""}
                            </span>
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

function HyperionLegend({ phone = false }: { phone?: boolean }) {
  return (
    <HoloPanel
      id="hyperion-legend"
      title="Legend"
      kind="chrome"
      badge="Ships"
      width={286}
      pinned
      summonKey={phone ? "phone-legend" : undefined}
      defaultPos={(_vw, vh) => ({ x: 10, y: vh - 214 })}
    >
      <div className="legend-body">
        <ul className="legend-list">
          {SHIP_CATEGORIES.map((category) => (
            <li key={category.id}>
              <svg className="legend-hull" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path d={hullPath()} fill="none" stroke={category.color} strokeWidth="1.6" />
              </svg>
              <span className="legend-name">{category.label}</span>
            </li>
          ))}
          <li>
            <span className="legend-dot" style={{ background: "#7dcea0" }} aria-hidden="true" />
            <span className="legend-name">Port</span>
          </li>
          <li>
            <span className="legend-dot" style={{ background: "#e6c23a" }} aria-hidden="true" />
            <span className="legend-name">Chokepoint</span>
          </li>
        </ul>
        <p className="legend-note">Each reported ship is drawn as a hull, pointed at its heading. None are drawn until a source reports a vessel.</p>
      </div>
    </HoloPanel>
  );
}

function HyperionPlaceList({
  places,
  activeId,
  onPick,
}: {
  places: Place[];
  activeId: string | null;
  onPick: (place: Place) => void;
}) {
  return (
    <ul className="flex flex-col gap-1">
      {places.map((place) => {
        const on = place.id === activeId;
        return (
          <li key={place.id}>
            <button
              type="button"
              className={`osiris-layer-row w-full text-left ${on ? "osiris-layer-row-on" : ""}`}
              onClick={() => onPick(place)}
            >
              <span className="osiris-layer-glyph" style={{ color: place.kind === "port" ? "#7dcea0" : "#e6c23a" }}>
                ●
              </span>
              <span className="osiris-layer-copy">
                <span className="osiris-layer-name">{place.name}</span>
                <span className="osiris-layer-hint">{place.kind === "port" ? "Port" : "Chokepoint"}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export const HyperionShips = memo(HyperionShipsPanel);
export const HyperionLayers = memo(HyperionLayerRail);
export const HyperionVessels = memo(HyperionVesselTable);
export const HyperionLegendPanel = memo(HyperionLegend);
export const HyperionPlaces = memo(HyperionPlaceList);
