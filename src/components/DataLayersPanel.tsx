"use client";

import type { ImageryMode, VisualPreset } from "@/lib/google-earth";
import { IMAGERY_LABELS, PRESET_LABELS } from "@/lib/google-earth";

export type LayerState = {
  showFlights: boolean;
  showSatellites: boolean;
  showNasaEvents: boolean;
  showOrbits: boolean;
  showHeatmap: boolean;
  imageryMode: ImageryMode;
  visualPreset: VisualPreset;
};

type Props = {
  layers: LayerState;
  onChange: (patch: Partial<LayerState>) => void;
  stats: {
    flights: string;
    satellites: string;
  };
  variant?: "docked" | "embedded";
};

export default function DataLayersPanel({ layers, onChange, stats, variant = "docked" }: Props) {
  const shell =
    variant === "docked"
      ? "panel layers-panel absolute left-3 top-3 z-30 hidden w-[min(220px,calc(100vw-24px))] rounded-lg md:block md:left-4"
      : "w-full";

  return (
    <div className={shell}>
      <div className="border-b border-[var(--border)] px-3 py-2.5">
        <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[var(--foreground)]">
          DATA LAYERS
        </div>
      </div>

      <div className="flex flex-col gap-0.5 p-2">
        <LayerRow
          label="Live Flights"
          sub="adsb.lol"
          active={layers.showFlights}
          stat={stats.flights}
          onToggle={() => onChange({ showFlights: !layers.showFlights })}
        />
        <LayerRow
          label="Satellites"
          sub="CelesTrak"
          active={layers.showSatellites}
          stat={stats.satellites}
          onToggle={() => onChange({ showSatellites: !layers.showSatellites })}
        />
        <LayerRow
          label="Orbit Trails"
          sub="live paths"
          active={layers.showOrbits}
          onToggle={() => onChange({ showOrbits: !layers.showOrbits })}
          disabled={!layers.showSatellites}
        />
        <LayerRow
          label="Natural Events"
          sub="NASA EONET"
          active={layers.showNasaEvents}
          onToggle={() => onChange({ showNasaEvents: !layers.showNasaEvents })}
        />
        <LayerRow
          label="GDP Heatmap"
          sub="World Bank"
          active={layers.showHeatmap}
          onToggle={() => onChange({ showHeatmap: !layers.showHeatmap })}
        />
      </div>

      <div className="border-t border-[var(--border)] px-3 py-2">
        <div className="hud-label mb-1.5">Imagery</div>
        <select
          value={layers.imageryMode}
          onChange={(e) => onChange({ imageryMode: e.target.value as ImageryMode })}
          className="w-full rounded border border-[var(--border)] bg-[var(--panel-solid)] px-2 py-1.5 font-mono text-[10px] text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
        >
          {(Object.keys(IMAGERY_LABELS) as ImageryMode[]).map((k) => (
            <option key={k} value={k}>
              {IMAGERY_LABELS[k]}
            </option>
          ))}
        </select>
      </div>

      <div className="border-t border-[var(--border)] px-3 py-2">
        <div className="hud-label mb-1.5">Style</div>
        <div className="flex gap-1">
          {(Object.keys(PRESET_LABELS) as VisualPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onChange({ visualPreset: p })}
              className={`flex-1 rounded border px-1 py-1 font-mono text-[9px] transition-colors ${
                layers.visualPreset === p
                  ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--accent-dim)]"
              }`}
            >
              {PRESET_LABELS[p]}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function LayerRow({
  label,
  sub,
  active,
  stat,
  onToggle,
  disabled,
}: {
  label: string;
  sub: string;
  active: boolean;
  stat?: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onToggle}
      className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left ${
        disabled ? "opacity-40" : "hover:bg-white/[0.03]"
      }`}
    >
      <span className="flex items-center gap-2">
        <span className="font-mono text-[9px] tabular-nums text-[var(--accent-dim)]">
          {active ? "ON" : "OFF"}
        </span>
        <span>
          <span className="block font-mono text-[10px] text-[var(--foreground)]">{label}</span>
          <span className="hud-label">{sub}</span>
        </span>
      </span>
      {stat && <span className="font-mono text-[9px] text-[var(--accent)]">{stat}</span>}
    </button>
  );
}
