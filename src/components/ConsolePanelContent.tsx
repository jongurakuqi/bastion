"use client";

import { memo, useState } from "react";
import type { ChokepointBoardPayload } from "@/components/ChokepointBoard";
import type { PortBoardPayload } from "@/components/PortBoard";
import ChokepointBoard from "@/components/ChokepointBoard";
import PortBoard from "@/components/PortBoard";
import type { NexusState } from "@/components/NexusPanel.types";
import type { MobilePanelTab } from "@/components/MobileBottomNav";
import type { ConsoleLayerId, OsirisLayerState } from "@/lib/osiris-layers";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";
import type { SatellitePosition } from "@/lib/satellites";
import type { DailyBrief } from "@/lib/markets";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import OsirisLayerPanel from "@/components/OsirisLayerPanel";
import MapModePanel from "@/components/MapModePanel";
import MaritimePanel from "@/components/MaritimePanel";
import MobileMaritimeHub from "@/components/MobileMaritimeHub";
import MarketsPanel from "@/components/MarketsPanel";
import OfacSearchPanel from "@/components/OfacSearchPanel";
import MaritimeMdaPanel from "@/components/MaritimeMdaPanel";
import MaritimeSearchInput from "@/components/MaritimeSearchInput";
import MobileLayerStats from "@/components/MobileLayerStats";

export type ConsolePanelTab = MobilePanelTab | "straits" | "ports" | "ofac" | "mda";

type Props = {
  tab: ConsolePanelTab;
  osirisLayers: OsirisLayerState;
  onToggleLayer: (id: ConsoleLayerId) => void;
  layerCounts?: Partial<Record<ConsoleLayerId, number>>;
  nexus: NexusState;
  onNexusChange: (patch: Partial<NexusState>) => void;
  satelliteCount: number;
  satelliteLoading: boolean;
  earthquakeCount: number;
  earthquakesLoading: boolean;
  selectedSatellite: SatellitePosition | null;
  onClearSatellite: () => void;
  chokePayload: ChokepointBoardPayload | null;
  portPayload: PortBoardPayload | null;
  maritimeLoading: boolean;
  marketBrief: DailyBrief | null;
  selectedChokepointId: ChokepointId | null;
  selectedPortId: PortId | null;
  onChokepointSelect: (id: ChokepointId | null) => void;
  onPortSelect: (id: PortId | null) => void;
  navalIntel?: OsirisMaritimePayload | null;
  /** Mobile drawer — extended maritime hub (OFAC + MDA). Desktop unchanged. */
  mobileMode?: boolean;
};

function ConsolePanelContent({
  tab,
  osirisLayers,
  onToggleLayer,
  layerCounts,
  nexus,
  onNexusChange,
  satelliteCount,
  satelliteLoading,
  earthquakeCount,
  earthquakesLoading,
  selectedSatellite,
  onClearSatellite,
  chokePayload,
  portPayload,
  maritimeLoading,
  marketBrief,
  selectedChokepointId,
  selectedPortId,
  onChokepointSelect,
  onPortSelect,
  navalIntel,
  mobileMode,
}: Props) {
  const [maritimeQuery, setMaritimeQuery] = useState("");

  if (tab === "layers") {
    return (
      <div className="flex flex-col gap-3">
        <MobileLayerStats
          satelliteCount={satelliteCount}
          satelliteLoading={satelliteLoading}
          earthquakeCount={earthquakeCount}
          maritimeCount={layerCounts?.ships ?? 0}
          incidentCount={layerCounts?.global_incidents ?? 0}
          activeLayerCount={
            Object.values(osirisLayers).filter(Boolean).length +
            (nexus.showSatellites ? 1 : 0) +
            (nexus.showEarthquakes ? 1 : 0)
          }
        />
        <OsirisLayerPanel
          embedded
          layers={osirisLayers}
          onToggle={onToggleLayer}
          layerCounts={layerCounts}
        />
      </div>
    );
  }

  if (tab === "markets") {
    return <MarketsPanel brief={marketBrief} loading={!marketBrief} />;
  }

  if (tab === "map") {
    return (
      <div className="flex flex-col gap-3">
        <MapModePanel
          state={nexus}
          onChange={onNexusChange}
          satelliteCount={satelliteCount}
          satelliteLoading={satelliteLoading}
          earthquakeCount={earthquakeCount}
          earthquakesLoading={earthquakesLoading}
        />
        {selectedSatellite && (
          <SatelliteCard satellite={selectedSatellite} onClear={onClearSatellite} />
        )}
      </div>
    );
  }

  if (tab === "straits") {
    return (
      <div className="flex flex-col gap-3">
        <MaritimeSearchInput
          value={maritimeQuery}
          onChange={setMaritimeQuery}
          placeholder="Search straits…"
        />
        <ChokepointBoard
          layout="list"
          selectedId={selectedChokepointId}
          onSelect={onChokepointSelect}
          payload={chokePayload}
          loading={maritimeLoading}
          nameFilter={maritimeQuery}
        />
      </div>
    );
  }

  if (tab === "ports") {
    return (
      <div className="flex flex-col gap-3">
        <MaritimeSearchInput
          value={maritimeQuery}
          onChange={setMaritimeQuery}
          placeholder="Search ports…"
        />
        <PortBoard
          layout="list"
          selectedId={selectedPortId}
          onSelect={onPortSelect}
          payload={portPayload}
          loading={maritimeLoading}
          nameFilter={maritimeQuery}
        />
      </div>
    );
  }

  if (tab === "ofac") {
    return <OfacSearchPanel />;
  }

  if (tab === "mda") {
    return <MaritimeMdaPanel navalIntel={navalIntel ?? null} loading={maritimeLoading} />;
  }

  return mobileMode ? (
    <MobileMaritimeHub
      chokePayload={chokePayload}
      portPayload={portPayload}
      maritimeLoading={maritimeLoading}
      selectedChokepointId={selectedChokepointId}
      selectedPortId={selectedPortId}
      onChokepointSelect={onChokepointSelect}
      onPortSelect={onPortSelect}
      navalIntel={navalIntel}
    />
  ) : (
    <MaritimePanel
      chokePayload={chokePayload}
      portPayload={portPayload}
      maritimeLoading={maritimeLoading}
      selectedChokepointId={selectedChokepointId}
      selectedPortId={selectedPortId}
      onChokepointSelect={onChokepointSelect}
      onPortSelect={onPortSelect}
    />
  );
}

function SatelliteCard({
  satellite,
  onClear,
}: {
  satellite: SatellitePosition;
  onClear: () => void;
}) {
  return (
    <div className="border-t border-[var(--border)] pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="osiris-map-panel-label">Selected object</span>
        <button
          type="button"
          onClick={onClear}
          className="font-mono text-[9px] text-[var(--accent-dim)] hover:text-[var(--accent)]"
        >
          Clear
        </button>
      </div>
      <div className="glass-panel rounded-lg p-3">
        <div className="mb-1 font-mono text-xs font-semibold text-[#c4b5fd]">{satellite.name}</div>
        <dl className="space-y-1 font-mono text-[10px] text-[var(--accent-dim)]">
          <div className="flex justify-between gap-2">
            <dt>NORAD</dt>
            <dd className="text-[var(--foreground)]">{satellite.noradId}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Altitude</dt>
            <dd className="text-[var(--foreground)]">{Math.round(satellite.altKm)} km</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt>Position</dt>
            <dd className="text-[var(--foreground)]">
              {satellite.lat.toFixed(2)}°, {satellite.lng.toFixed(2)}°
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}

export default memo(ConsolePanelContent);
