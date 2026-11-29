"use client";

import HoloPanel from "./HoloPanel";
import {
  INFECTION_LABEL,
  PALETTES,
  resetPanels,
  setPref,
  usePrefs,
  type InfectionStateId,
  type PaletteId,
} from "@/lib/ui/prefs";

type Props = { onClose: () => void };

const PALETTE_OPTIONS: { id: PaletteId; label: string; tip: string }[] = [
  { id: "standard", label: "Standard", tip: "Green for light, red for serious" },
  { id: "cb", label: "Colour-blind safe", tip: "Blue and orange, distinct under every common type of colour blindness" },
];

const SWATCH: InfectionStateId[] = ["neutral", "light", "serious", "recovered", "dead"];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string; tip: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="set-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          className={value === o.id ? "is-on" : ""}
          aria-pressed={value === o.id}
          title={o.tip}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  label,
  hint,
  on,
  onChange,
}: {
  label: string;
  hint: string;
  on: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      className={`set-toggle ${on ? "is-on" : ""}`}
      role="switch"
      aria-checked={on}
      title={hint}
      onClick={() => onChange(!on)}
    >
      <span className="set-toggle-copy">
        <span className="set-toggle-name">{label}</span>
        <span className="set-toggle-hint">{hint}</span>
      </span>
      <span className="set-toggle-state">{on ? "On" : "Off"}</span>
    </button>
  );
}

export default function SettingsPanel({ onClose }: Props) {
  const prefs = usePrefs();
  const pal = PALETTES[prefs.palette];
  return (
    <HoloPanel
      id="settings"
      title="Settings"
      kind="work"
      summonKey="settings"
      width={310}
      onClose={onClose}
      closeLabel="Close settings"
      defaultPos={(vw) => ({ x: vw - 310 - 92, y: 84 })}
    >
      <div className="set-body">
        <section className="set-sec">
          <h3>Infection colours</h3>
          <Segmented label="Infection palette" value={prefs.palette} options={PALETTE_OPTIONS} onChange={(v) => setPref("palette", v)} />
          <ul className="set-swatches">
            {SWATCH.map((id) => (
              <li key={id} title={INFECTION_LABEL[id].detail}>
                <span style={{ background: pal[id] }} />
                {INFECTION_LABEL[id].name}
              </li>
            ))}
          </ul>
        </section>
        <section className="set-sec">
          <h3>Hologram</h3>
          <Toggle
            label="Scanlines and flicker"
            hint="Flicker is off until this is on. Scanlines stay faint."
            on={prefs.flicker}
            onChange={(v) => setPref("flicker", v)}
          />
          <Toggle
            label="Reduce motion"
            hint="Removes scanlines and flicker"
            on={prefs.reduceMotion}
            onChange={(v) => setPref("reduceMotion", v)}
          />
        </section>
        <section className="set-sec">
          <h3>Interface</h3>
          <Toggle
            label="Telemetry strip"
            hint="Altitude, attitude and hospital stress at the bottom"
            on={prefs.telemetry}
            onChange={(v) => setPref("telemetry", v)}
          />
          <button type="button" className="set-action" onClick={resetPanels} title="Put every panel back where it started">
            Reset panel layout
          </button>
        </section>
      </div>
    </HoloPanel>
  );
}
