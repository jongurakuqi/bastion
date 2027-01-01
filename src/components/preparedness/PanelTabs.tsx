"use client";

import { memo } from "react";

/**
 * Panel launchers. These used to be an unlabeled icon rail on the right edge; the
 * navigation widget took that spot, so they now live in the top bar with words on them.
 */

export type DesktopPanel = "layers" | "map" | "regions" | "hospitals" | "policy" | "scenarios" | null;

type Props = {
  active: DesktopPanel;
  onSelect: (panel: DesktopPanel) => void;
  layersVisible: boolean;
  onToggleLayersRail: () => void;
  onBriefing: () => void;
  briefingOpen: boolean;
  onSettings: () => void;
  settingsOpen: boolean;
  onHelp: () => void;
  helpOpen: boolean;
  satellite?: boolean;
};

const TABS: { id: Exclude<DesktopPanel, "layers" | "scenarios" | null>; label: string; tip: string; key: string }[] = [
  { id: "map", label: "View", tip: "Focus city and WHO context", key: "V" },
  { id: "regions", label: "Regions", tip: "Regions ranked by infectious people", key: "R" },
  { id: "hospitals", label: "Hospitals", tip: "Drill hospitals ranked by bed stress", key: "K" },
  { id: "policy", label: "Policy", tip: "Distancing, travel and campaign levers", key: "P" },
];

const SAT_TABS: { id: Exclude<DesktopPanel, "layers" | "scenarios" | null>; label: string; tip: string; key: string }[] = [
  { id: "map", label: "View", tip: "Fly to a port or chokepoint", key: "V" },
  { id: "regions", label: "Chokepoints", tip: "Straits and canals", key: "R" },
  { id: "hospitals", label: "Ports", tip: "Major harbours", key: "K" },
  { id: "policy", label: "Vessels", tip: "Reported ships by class", key: "P" },
];

function PanelTabs({
  active,
  onSelect,
  layersVisible,
  onToggleLayersRail,
  onBriefing,
  briefingOpen,
  onSettings,
  settingsOpen,
  onHelp,
  helpOpen,
  satellite = false,
}: Props) {
  const tabs = satellite ? SAT_TABS : TABS;
  return (
    <nav className="bastion-tabs pointer-events-auto" aria-label="Console panels">
      <button
        type="button"
        title={`${layersVisible ? "Hide" : "Show"} the layer and pathogen panels (L)`}
        aria-pressed={layersVisible}
        onClick={onToggleLayersRail}
        className={`bastion-tab ${layersVisible ? "bastion-tab-on" : ""}`}
      >
        Layers
      </button>
      {tabs.map((tab) => {
        const on = active === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            title={`${tab.tip} (${tab.key})`}
            aria-pressed={on}
            onClick={() => onSelect(on ? null : tab.id)}
            className={`bastion-tab ${on ? "bastion-tab-on" : ""}`}
          >
            {tab.label}
          </button>
        );
      })}
      {!satellite && (
        <>
          <span className="bastion-tab-sep" aria-hidden="true" />
          <button
            type="button"
            title="Reopen the scenario briefing (B)"
            aria-pressed={briefingOpen}
            onClick={onBriefing}
            className={`bastion-tab bastion-tab-briefing ${briefingOpen ? "bastion-tab-on" : ""}`}
          >
            Briefing
          </button>
          <button
            type="button"
            title="Choose another scenario (S)"
            aria-pressed={active === "scenarios"}
            onClick={() => onSelect(active === "scenarios" ? null : "scenarios")}
            className={`bastion-tab bastion-tab-briefing ${active === "scenarios" ? "bastion-tab-on" : ""}`}
          >
            Scenarios
          </button>
        </>
      )}
      <button
        type="button"
        title="Palette, city view and interface settings (,)"
        aria-pressed={settingsOpen}
        onClick={onSettings}
        className={`bastion-tab ${settingsOpen ? "bastion-tab-on" : ""}`}
      >
        Settings
      </button>
      <button
        type="button"
        title="Keyboard shortcuts (?)"
        aria-pressed={helpOpen}
        onClick={onHelp}
        className={`bastion-tab ${helpOpen ? "bastion-tab-on" : ""}`}
      >
        Keys ?
      </button>
    </nav>
  );
}

export default memo(PanelTabs);
