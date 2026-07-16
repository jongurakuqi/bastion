"use client";

import { memo } from "react";
import type { SatellitePosition } from "@/lib/satellites";
import type { MapViewMode, NexusState } from "@/components/NexusPanel.types";
import { CONSOLE_LAYER_IDS, CONSOLE_LAYER_LABELS, type ConsoleLayerId, type OsirisLayerState } from "@/lib/osiris-layers";
import StellarLogo from "@/components/StellarLogo";

export type { NexusState, MapViewMode } from "@/components/NexusPanel.types";

type Props = {
  state: NexusState;
  onChange: (patch: Partial<NexusState>) => void;
  satelliteCount: number;
  loading: boolean;
  earthquakeCount: number;
  earthquakesLoading?: boolean;
  selectedSatellite: SatellitePosition | null;
  onClearSatellite: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mapLayers?: OsirisLayerState;
  onMapLayerToggle?: (id: ConsoleLayerId) => void;
  layerCounts?: Partial<Record<ConsoleLayerId, number>>;
  /** Sidebar on desktop; drawer body on mobile bottom nav. */
  presentation?: "sidebar" | "drawer";
  /** Limit visible sections (drawer tabs). */
  sections?: Array<"orbital" | "map" | "layers" | "hazard" | "satellite">;
};

function NexusPanel({
  state,
  onChange,
  satelliteCount,
  loading,
  earthquakeCount,
  earthquakesLoading = false,
  selectedSatellite,
  onClearSatellite,
  collapsed,
  onToggleCollapse,
  mapLayers,
  onMapLayerToggle,
  layerCounts,
  presentation = "sidebar",
  sections,
}: Props) {
  if (presentation === "sidebar" && collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label="Open layer console"
        className="nexus-tab panel console-offset-top fixed left-0 z-30 flex flex-col items-center gap-2 rounded-r-lg border-l-0 px-2 py-3 md:hidden"
      >
        <span className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[var(--accent)] [writing-mode:vertical-rl]">
          LAYERS
        </span>
        {(state.showSatellites || state.showEarthquakes || state.mapMode === "2d") && (
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#f97316]" />
        )}
      </button>
    );
  }

  const layerIds = CONSOLE_LAYER_IDS;

  const show = (key: NonNullable<Props["sections"]>[number]) =>
    !sections || sections.includes(key);

  const body = (
    <>
      <div className={`flex flex-col gap-3 ${presentation === "drawer" ? "p-1 pb-2" : "p-3"}`}>
        {show("orbital") && (
        <div>
          <div className="hud-label mb-2 px-0.5">Orbital</div>
          <NexusToggle
            label="Satellites"
            sub="Live orbital positions"
            active={state.showSatellites}
            stat={loading ? "…" : String(satelliteCount)}
            accent="#00E5FF"
            onToggle={() => onChange({ showSatellites: !state.showSatellites })}
          />
        </div>
        )}

        {show("map") && (
        <div>
          <div className="hud-label mb-2 px-0.5">Map view</div>
          <div className="map-mode-switch grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`map-mode-btn ${state.mapMode === "3d" ? "map-mode-btn-active" : ""}`}
              onClick={() => onChange({ mapMode: "3d" })}
              aria-pressed={state.mapMode === "3d"}
            >
              <span className="map-mode-icon" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M4 12h16M12 4c3 3 4 8 4 8s-1 5-4 8M12 4c-3 3-4 8-4 8s1 5 4 8" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </span>
              <span className="map-mode-label">3D Globe</span>
            </button>
            <button
              type="button"
              className={`map-mode-btn ${state.mapMode === "2d" ? "map-mode-btn-active" : ""}`}
              onClick={() => onChange({ mapMode: "2d" })}
              aria-pressed={state.mapMode === "2d"}
            >
              <span className="map-mode-icon map-mode-icon-accent" aria-hidden>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <rect x="3" y="5" width="18" height="14" rx="1" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M3 10h18" stroke="currentColor" strokeWidth="1" opacity="0.5" />
                </svg>
              </span>
              <span className="map-mode-label">2D Map</span>
            </button>
          </div>
          <p className="hud-label mt-2 px-0.5 text-[8px] leading-relaxed">
            {state.mapMode === "3d"
              ? "Select a country to explore streets and places · double-click country for quick entry"
              : "Zoom in for street detail (CARTO vector) · conflicts always on"}
          </p>
        </div>
        )}

        {show("map") && state.mapMode === "2d" && (
          <div>
            <div className="hud-label mb-2 px-0.5">Basemap</div>
            <div className="map-mode-switch grid grid-cols-2 gap-2">
              <button
                type="button"
                className={`map-mode-btn ${state.basemap === "dark" ? "map-mode-btn-active" : ""}`}
                onClick={() => onChange({ basemap: "dark" })}
                aria-pressed={state.basemap === "dark"}
              >
                <span className="map-mode-label">Map</span>
              </button>
              <button
                type="button"
                className={`map-mode-btn ${state.basemap === "satellite" ? "map-mode-btn-active" : ""}`}
                onClick={() => onChange({ basemap: "satellite" })}
                aria-pressed={state.basemap === "satellite"}
              >
                <span className="map-mode-label">Satellite</span>
              </button>
            </div>
          </div>
        )}

        {show("layers") && mapLayers && onMapLayerToggle && (
          <div>
            <div className="hud-label mb-2 px-0.5">Globe layers</div>
            <div className="flex flex-col gap-1.5">
              {layerIds.map((id) => {
                const meta = CONSOLE_LAYER_LABELS[id];
                const count = layerCounts?.[id];
                return (
                  <NexusToggle
                    key={id}
                    label={meta.label}
                    sub={meta.hint ?? meta.group}
                    active={mapLayers[id]}
                    stat={count != null && count > 0 ? String(count) : undefined}
                    accent={meta.accent}
                    onToggle={() => onMapLayerToggle(id)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {show("hazard") && (
        <div>
          <div className="hud-label mb-2 px-0.5">Hazard</div>
          <NexusToggle
            label="Earthquakes"
            sub="USGS · M2.5+ last 24h · click for USGS detail"
            active={state.showEarthquakes}
            stat={earthquakesLoading ? "…" : String(earthquakeCount)}
            accent="#f97316"
            onToggle={() => onChange({ showEarthquakes: !state.showEarthquakes })}
          />
        </div>
        )}
      </div>

      {show("satellite") && selectedSatellite && (
        <div className={`border-t border-[var(--border)] ${presentation === "drawer" ? "px-1 pt-3" : "p-3"}`}>
          <div className="mb-2 flex items-center justify-between">
            <div className="hud-label">Selected Object</div>
            <button
              type="button"
              onClick={onClearSatellite}
              className="hud-label rounded border border-[var(--border)] px-1.5 py-0.5 text-[9px] hover:text-[var(--accent)]"
            >
              Clear
            </button>
          </div>
          <div className="nexus-sat-card rounded-lg border border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.06)] p-3">
            <div className="mb-1 font-mono text-xs font-semibold leading-snug text-[#c4b5fd]">
              {selectedSatellite.name}
            </div>
            <div className="space-y-1 font-mono text-[10px] text-[var(--accent-dim)]">
              <Row k="NORAD" v={String(selectedSatellite.noradId)} />
              <Row k="Altitude" v={`${Math.round(selectedSatellite.altKm)} km`} />
              <Row
                k="Velocity"
                v={
                  selectedSatellite.velocityKmS != null
                    ? `${selectedSatellite.velocityKmS.toFixed(2)} km/s`
                    : "—"
                }
              />
              <Row
                k="Position"
                v={`${selectedSatellite.lat.toFixed(2)}°, ${selectedSatellite.lng.toFixed(2)}°`}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );

  if (presentation === "drawer") return body;

  return (
    <aside className="nexus-panel panel console-offset-top fixed z-30 flex w-[min(280px,calc(100vw-24px))] flex-col border-[var(--border)] md:left-4 md:max-h-[calc(100dvh-var(--console-chrome-h,140px)-32px)] md:rounded-lg max-md:inset-x-3 max-md:rounded-xl">
      <header className="nexus-header flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <StellarLogo size={14} className="text-[var(--accent)]" />
          <div>
            <div className="font-mono text-[11px] font-semibold tracking-[0.22em] text-[var(--foreground)]">
              CONSOLE
            </div>
            <div className="hud-label text-[9px]">Map layers</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Collapse Nexus"
              className="rounded border border-[var(--border)] px-1.5 py-0.5 text-[var(--accent-dim)] md:hidden"
            >
              ×
            </button>
          )}
        </div>
      </header>
      {body}
    </aside>
  );
}

function NexusToggle({
  label,
  sub,
  active,
  stat,
  accent,
  onToggle,
  disabled,
}: {
  label: string;
  sub: string;
  active: boolean;
  stat?: string;
  accent: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors ${
        active
          ? "border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.05)]"
          : "border-[var(--border)]"
      } ${disabled ? "opacity-45" : ""}`}
    >
      <div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] text-[var(--foreground)]">{label}</span>
          {stat != null && (
            <span className="rounded bg-[var(--panel-solid)] px-1.5 py-0.5 font-mono text-[9px] text-[var(--accent)]">
              {stat}
            </span>
          )}
        </div>
        <div className="hud-label mt-0.5 text-[8px]">{sub}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={active}
        aria-label={`${label} ${active ? "on" : "off"}`}
        onClick={onToggle}
        disabled={disabled}
        className="nexus-switch shrink-0"
        style={{ "--switch-accent": accent } as React.CSSProperties}
        data-active={active ? "true" : "false"}
      >
        <span className="nexus-switch-thumb" />
      </button>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-2">
      <span>{k}</span>
      <span className="text-[var(--foreground)]">{v}</span>
    </div>
  );
}

export default memo(NexusPanel);
