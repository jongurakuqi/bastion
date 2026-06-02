"use client";

import {
  CELESTRAK_GROUP_LABELS,
  CELESTRAK_GROUPS,
  type CelesTrakGroup,
  type SatellitePosition,
} from "@/lib/satellites";
import {
  DEFAULT_UI_API_COUNT,
  INSTALLED_API_COUNT,
  KEYLESS_API_COUNT,
} from "@/lib/installed-apis";

export type NexusState = {
  showSatellites: boolean;
  showOrbits: boolean;
  group: CelesTrakGroup;
};

type Props = {
  state: NexusState;
  onChange: (patch: Partial<NexusState>) => void;
  satelliteCount: number;
  loading: boolean;
  selectedSatellite: SatellitePosition | null;
  onClearSatellite: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
};

export default function NexusPanel({
  state,
  onChange,
  satelliteCount,
  loading,
  selectedSatellite,
  onClearSatellite,
  collapsed,
  onToggleCollapse,
}: Props) {
  if (collapsed) {
    return (
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-label="Open Nexus filter console"
        className="nexus-tab panel fixed left-0 top-[calc(160px+12px)] z-30 flex flex-col items-center gap-2 rounded-r-lg border-l-0 px-2 py-3 md:hidden"
      >
        <span className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[var(--accent)] [writing-mode:vertical-rl]">
          NEXUS
        </span>
        {state.showSatellites && (
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#a78bfa]" />
        )}
      </button>
    );
  }

  return (
    <aside className="nexus-panel panel fixed z-30 flex w-[min(280px,calc(100vw-24px))] flex-col border-[var(--border)] md:left-4 md:top-[calc(160px+12px)] md:max-h-[calc(100dvh-184px)] md:rounded-lg max-md:inset-x-3 max-md:top-[calc(160px+8px)] max-md:rounded-xl">
      <header className="nexus-header flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="nexus-mark flex h-7 w-7 items-center justify-center rounded-md border border-[rgba(167,139,250,0.45)] bg-[rgba(167,139,250,0.08)]">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
              <circle cx="7" cy="7" r="2.5" stroke="#a78bfa" strokeWidth="1.2" />
              <ellipse cx="7" cy="7" rx="6" ry="2.5" stroke="#a78bfa" strokeWidth="0.8" opacity="0.7" />
            </svg>
          </div>
          <div>
            <div className="font-mono text-[11px] font-semibold tracking-[0.22em] text-[var(--foreground)]">
              NEXUS
            </div>
            <div className="hud-label text-[9px]">Filter Console</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--panel-solid)] px-2.5 py-1">
            <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <span className="hud-label text-[9px]">Live</span>
          </div>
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

      <div className="flex flex-col gap-1 p-3">
        <NexusToggle
          label="Satellites"
          sub="CelesTrak · SGP4 live propagation"
          active={state.showSatellites}
          stat={loading ? "…" : String(satelliteCount)}
          accent="#a78bfa"
          onToggle={() => onChange({ showSatellites: !state.showSatellites })}
        />
        <NexusToggle
          label="Orbit Trails"
          sub="Trajectory overlay on click / all"
          active={state.showOrbits}
          disabled={!state.showSatellites}
          accent="#c4b5fd"
          onToggle={() => onChange({ showOrbits: !state.showOrbits })}
        />
      </div>

      <div className="border-t border-[var(--border)] px-3 py-3">
        <div className="hud-label mb-2">CelesTrak Group</div>
        <div className="flex flex-col gap-1">
          {CELESTRAK_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              disabled={!state.showSatellites}
              onClick={() => onChange({ group: g })}
              className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                !state.showSatellites ? "opacity-40" : ""
              } ${
                state.group === g
                  ? "border-[rgba(167,139,250,0.55)] bg-[rgba(167,139,250,0.1)]"
                  : "border-[var(--border)] hover:border-[var(--border-strong)]"
              }`}
            >
              <span className="block font-mono text-[10px] text-[var(--foreground)]">
                {CELESTRAK_GROUP_LABELS[g]}
              </span>
              <span className="hud-label text-[8px]">{g}</span>
            </button>
          ))}
        </div>
      </div>

      {selectedSatellite && (
        <div className="border-t border-[var(--border)] p-3">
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
            <div className="mt-2 hud-label text-[8px] opacity-70">
              Live telemetry · updates every 1s · click globe object
            </div>
          </div>
        </div>
      )}

      <footer className="mt-auto border-t border-[var(--border)] px-3 py-2">
        <div className="hud-label text-center text-[8px] opacity-70">
          {INSTALLED_API_COUNT} APIs installed · {DEFAULT_UI_API_COUNT} active in default UI ·{" "}
          {KEYLESS_API_COUNT} keyless
        </div>
        <div className="hud-label mt-1 text-center text-[8px] opacity-50">
          celestrak.org · SGP4 · catalog refresh 30m
        </div>
      </footer>
    </aside>
  );
}

function NexusToggle({
  label,
  sub,
  active,
  stat,
  accent,
  disabled,
  onToggle,
}: {
  label: string;
  sub: string;
  active: boolean;
  stat?: string;
  accent: string;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={`flex items-center justify-between rounded-lg border px-3 py-2.5 transition-colors ${
        active
          ? "border-[rgba(167,139,250,0.35)] bg-[rgba(167,139,250,0.05)]"
          : "border-[var(--border)]"
      } ${disabled ? "opacity-40" : ""}`}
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
        disabled={disabled}
        onClick={onToggle}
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
