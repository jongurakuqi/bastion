"use client";

import { memo, useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { ChokepointBoardPayload } from "@/components/ChokepointBoard";
import type { PortBoardPayload } from "@/components/PortBoard";
import type { NexusState } from "@/components/NexusPanel.types";
import type { ConsolePanelTab } from "@/components/ConsolePanelContent";
import type { MobilePanelTab } from "@/components/MobileBottomNav";
import type { ConsoleLayerId, OsirisLayerState } from "@/lib/osiris-layers";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";
import type { MaritimeSelectOpts } from "@/lib/maritime-select";
import type { SatellitePosition } from "@/lib/satellites";
import type { DailyBrief } from "@/lib/markets";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import OsirisLayerPanel from "@/components/OsirisLayerPanel";
import OsirisToolStrip, { type DesktopPanel } from "@/components/OsirisToolStrip";
import ConsoleStatusBar from "@/components/ConsoleStatusBar";
import ConsolePanelContent from "@/components/ConsolePanelContent";

const MobileBottomNav = dynamic(() => import("@/components/MobileBottomNav"), { ssr: false });
const MobileDrawer = dynamic(() => import("@/components/MobileDrawer"), { ssr: false });
const MobileMapFab = dynamic(() => import("@/components/MobileMapFab"), { ssr: false });
const OraculumDailySheet = dynamic(() => import("@/components/OraculumDailySheet"), {
  ssr: false,
});

const PANEL_TITLES: Record<ConsolePanelTab, string> = {
  layers: "LAYERS & STATS",
  markets: "MARKETS DAILY",
  maritime: "MARITIME CORRIDORS",
  map: "VIEW & ORBIT",
  straits: "STRAIT CORRIDORS",
  ports: "MAJOR PORTS",
  ofac: "OFAC SANCTIONS SEARCH",
  mda: "MARITIME DOMAIN AWARENESS",
};

const MOBILE_DRAWER_SUBTITLES: Partial<Record<MobilePanelTab, string>> = {
  layers: "Toggle map intelligence layers",
  markets: "Commodities & macro brief",
  maritime: "Corridors · OFAC · MDA",
};

type Props = {
  isMobile: boolean;
  hidden?: boolean;
  mobilePanel: MobilePanelTab | null;
  onMobilePanelChange: (tab: MobilePanelTab | null) => void;
  onOpenNews: () => void;
  onCloseNews: () => void;
  onDismissMapDetail?: () => void;
  intelOpen?: boolean;
  /** Hide map FAB when assessment or other external overlay is open. */
  mapFabHidden?: boolean;
  activeLayerCount: number;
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
  navalIntel?: OsirisMaritimePayload | null;
  maritimeLoading: boolean;
  marketBrief: DailyBrief | null;
  selectedChokepointId: ChokepointId | null;
  selectedPortId: PortId | null;
  onChokepointSelect: (id: ChokepointId | null, opts?: MaritimeSelectOpts) => void;
  onPortSelect: (id: PortId | null, opts?: MaritimeSelectOpts) => void;
  onResetView?: () => void;
  statusCoords?: { lat: number; lng: number } | null;
  statusZoom?: string;
  entityCount?: number;
  /** Close desktop slideout when vessel intel panel is open. */
  vesselPanelOpen?: boolean;
};

function ConsoleShell({
  isMobile,
  hidden,
  mobilePanel,
  onMobilePanelChange,
  onOpenNews,
  onCloseNews,
  onDismissMapDetail,
  intelOpen,
  mapFabHidden,
  activeLayerCount,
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
  navalIntel,
  maritimeLoading,
  marketBrief,
  selectedChokepointId,
  selectedPortId,
  onChokepointSelect,
  onPortSelect,
  onResetView,
  statusCoords,
  statusZoom,
  entityCount,
  vesselPanelOpen,
}: Props) {
  const [layersRailOpen, setLayersRailOpen] = useState(true);
  const [desktopSlideout, setDesktopSlideout] = useState<DesktopPanel>(null);
  const [lastMobilePanel, setLastMobilePanel] = useState<MobilePanelTab>("layers");

  useEffect(() => {
    if (vesselPanelOpen) setDesktopSlideout(null);
  }, [vesselPanelOpen]);

  useEffect(() => {
    if (mobilePanel) setLastMobilePanel(mobilePanel);
  }, [mobilePanel]);

  const dismissCompanionPanels = useCallback(() => {
    onCloseNews();
    onDismissMapDetail?.();
  }, [onCloseNews, onDismissMapDetail]);

  const toggleMobilePanel = useCallback(
    (tab: MobilePanelTab) => {
      if (tab === "map") {
        dismissCompanionPanels();
        onMobilePanelChange(null);
        return;
      }
      if (mobilePanel === tab) {
        onMobilePanelChange(null);
        return;
      }
      dismissCompanionPanels();
      onMobilePanelChange(tab);
    },
    [mobilePanel, onMobilePanelChange, dismissCompanionPanels]
  );

  const mobileSheetOpen = mobilePanel !== null || Boolean(intelOpen);
  const mapFocused = mobilePanel === null && !intelOpen && !mapFabHidden;

  const openIntel = useCallback(() => {
    if (intelOpen) {
      onCloseNews();
      return;
    }
    onDismissMapDetail?.();
    onOpenNews();
    onMobilePanelChange(null);
    setDesktopSlideout(null);
  }, [
    intelOpen,
    onCloseNews,
    onDismissMapDetail,
    onOpenNews,
    onMobilePanelChange,
  ]);

  const handleDesktopSelect = useCallback(
    (panel: DesktopPanel) => {
      if (!panel) {
        setDesktopSlideout(null);
        return;
      }
      onCloseNews();
      onDismissMapDetail?.();
      setDesktopSlideout(panel);
    },
    [onCloseNews, onDismissMapDetail]
  );

  const handleDesktopNews = useCallback(() => {
    if (intelOpen) {
      onCloseNews();
      return;
    }
    onDismissMapDetail?.();
    setDesktopSlideout(null);
    onOpenNews();
  }, [intelOpen, onCloseNews, onDismissMapDetail, onOpenNews]);

  const toggleSatellites = useCallback(() => {
    onNexusChange({ showSatellites: !nexus.showSatellites });
  }, [nexus.showSatellites, onNexusChange]);

  const handleChokeFromShell = useCallback(
    (id: ChokepointId | null) => {
      onChokepointSelect(id, id ? { openCorridor: true } : undefined);
      if (id) {
        onMobilePanelChange(null);
        setDesktopSlideout(null);
      }
    },
    [onChokepointSelect, onMobilePanelChange]
  );

  const handlePortFromShell = useCallback(
    (id: PortId | null) => {
      onPortSelect(id, id ? { openCorridor: true } : undefined);
      if (id) {
        onMobilePanelChange(null);
        setDesktopSlideout(null);
      }
    },
    [onPortSelect, onMobilePanelChange]
  );

  const panelContentProps = {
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
    navalIntel,
    maritimeLoading,
    marketBrief,
    selectedChokepointId,
    selectedPortId,
    onChokepointSelect: handleChokeFromShell,
    onPortSelect: handlePortFromShell,
  };

  if (hidden) return null;

  return (
    <>
      {!isMobile && layersRailOpen && (
        <aside className="osiris-layer-rail glass-panel pointer-events-auto" aria-label="Layer controls">
          <OsirisLayerPanel
            layers={osirisLayers}
            onToggle={onToggleLayer}
            layerCounts={layerCounts}
          />
        </aside>
      )}

      {!isMobile && (
        <>
          <OsirisToolStrip
            active={desktopSlideout}
            layersVisible={layersRailOpen}
            onToggleLayersRail={() => setLayersRailOpen((v) => !v)}
            onSelect={handleDesktopSelect}
            onOpenNews={handleDesktopNews}
            intelOpen={intelOpen}
          />
          {desktopSlideout && (
            <aside
              className="osiris-slideout glass-panel pointer-events-auto"
              role="dialog"
              aria-label={PANEL_TITLES[desktopSlideout]}
            >
              <header className="osiris-slideout-head">
                <h2>{PANEL_TITLES[desktopSlideout]}</h2>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setDesktopSlideout(null)}
                  className="osiris-slideout-close"
                >
                  ×
                </button>
              </header>
              <div className="osiris-slideout-body styled-scrollbar">
                <ConsolePanelContent
                  tab={desktopSlideout as ConsolePanelTab}
                  {...panelContentProps}
                />
              </div>
            </aside>
          )}
        </>
      )}

      {isMobile && (
        <>
          <MobileMapFab
            hidden={mobileSheetOpen || Boolean(mapFabHidden)}
            showSatellites={nexus.showSatellites}
            onToggleSatellites={toggleSatellites}
            onResetView={onResetView ?? (() => {})}
            mapMode={nexus.mapMode}
            showRadiusMeasure={nexus.showRadiusMeasure}
            onToggleRadiusMeasure={() =>
              onNexusChange({ showRadiusMeasure: !nexus.showRadiusMeasure })
            }
          />
          <MobileDrawer
            open={mobilePanel !== null}
            title={mobilePanel ? PANEL_TITLES[mobilePanel] : ""}
            subtitle={mobilePanel ? MOBILE_DRAWER_SUBTITLES[mobilePanel] : undefined}
            onClose={() => onMobilePanelChange(null)}
            keepAlive
          >
            <ConsolePanelContent tab={mobilePanel ?? lastMobilePanel} mobileMode {...panelContentProps} />
          </MobileDrawer>
          <MobileBottomNav
            active={mobilePanel}
            mapFocused={mapFocused}
            onSelect={toggleMobilePanel}
            onOpenIntel={openIntel}
            intelOpen={intelOpen}
            activeLayerCount={activeLayerCount}
          />
        </>
      )}

      <OraculumDailySheet open={Boolean(intelOpen)} onClose={onCloseNews} isMobile={isMobile} />

      <ConsoleStatusBar
        coords={statusCoords}
        zoomLabel={statusZoom}
        entityCount={entityCount}
        className={isMobile ? "hidden" : undefined}
      />
    </>
  );
}

export default memo(ConsoleShell);
