"use client";

import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";
import dynamic from "next/dynamic";
import type { ChokepointBoardPayload } from "@/components/ChokepointBoard";
import type { PortBoardPayload } from "@/components/PortBoard";
import type { NexusState } from "@/components/NexusPanel.types";
import { globeFlagsFromOsirisLayers } from "@/lib/globe-layer-flags";
import type { GdeltEvent } from "@/lib/gdelt-events";
import {
  DEFAULT_OSIRIS_LAYERS,
  parseOsirisLayersParam,
  syncOsirisLayersToUrl,
  type ConsoleLayerId,
  type OsirisLayerState,
} from "@/lib/osiris-layers";
import type { GlobeLayerFlags } from "@/lib/globe-layer-flags";
import { GLOBE_PERF } from "@/lib/globe-perf";
import type { VesselPosition, ZoneVesselSnapshot } from "@/lib/marinetraffic";
import { vesselsForGlobeDisplay, enforceZoneRadiusFleet } from "@/lib/fleet-utils";
import { fetchGlobalVessels, fetchZoneFleet } from "@/lib/maritime-fleet-client";
import { type MapNode } from "@/lib/countries";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import type { SatellitePosition } from "@/lib/satellites";
import type { DailyBrief } from "@/lib/markets";
import { useVisibleInterval } from "@/lib/use-visible-interval";
import {
  corridorPromptKey,
  type CorridorPrompt,
  type MaritimeSelectOpts,
} from "@/lib/maritime-select";
import type { Earthquake } from "@/lib/earthquakes";
import { eonetEventsWithoutEarthquakes } from "@/lib/eonet-events";
import type { NasaEarthSnapshot } from "@/lib/nasa-earth";
import {
  applyClimateImpacts,
  MOCK_DRAFT_RESTRICTION,
  type ClimatePack,
} from "@/lib/climate";
import type { GlobePov } from "@/lib/globe-navigation";
import {
  clearStreetViewUrl,
  readStreetViewFromUrl,
  syncStreetViewToUrl,
  type StreetViewState,
} from "@/lib/street-view-url";

import { deferUntilIdle, preloadMapLibre } from "@/lib/defer-until-idle";
import { useIsMobileConsole } from "@/lib/use-mobile-viewport";
import { CONSOLE_LAYER_IDS } from "@/lib/osiris-layers";
import type { MobilePanelTab } from "@/components/MobileBottomNav";

import SpaceBackdrop from "@/components/SpaceBackdrop";
import ConsoleAccessGate from "@/components/ConsoleAccessGate";

const ConsoleShell = dynamic(() => import("@/components/ConsoleShell"), { ssr: false });
const GlobeLoadingShell = dynamic(() => import("@/components/GlobeLoadingShell"), {
  ssr: false,
});

const GlobeNexusSlot = dynamic(() => import("@/components/GlobeNexusSlot"), {
  ssr: false,
  loading: () => <GlobeLoadingShell />,
});
const ConsoleChrome = dynamic(() => import("@/components/ConsoleChrome"), { ssr: false });
const CountryPanel = dynamic(() => import("@/components/CountryPanel"), { ssr: false });
const AssessmentDetailSheet = dynamic(() => import("@/components/AssessmentDetailSheet"), {
  ssr: false,
});
const ChokepointPanel = dynamic(() => import("@/components/ChokepointPanel"), { ssr: false });
const PortPanel = dynamic(() => import("@/components/PortPanel"), { ssr: false });
const ChokepointCorridorView = dynamic(() => import("@/components/ChokepointCorridorView"), { ssr: false });
const PortCorridorView = dynamic(() => import("@/components/PortCorridorView"), { ssr: false });
const ChokepointViewPrompt = dynamic(() => import("@/components/ChokepointViewPrompt"), {
  ssr: false,
});
const PortViewPrompt = dynamic(() => import("@/components/PortViewPrompt"), { ssr: false });
const VesselDetailSheet = dynamic(() => import("@/components/VesselDetailSheet"), { ssr: false });
const CountryStreetsView = dynamic(() => import("@/components/CountryStreetsView"), {
  ssr: false,
});

const DEFAULT_NEXUS: NexusState = {
  mapMode: "2d",
  basemap: "dark",
  showSatellites: false,
  showEarthquakes: true,
  showRadiusMeasure: false,
};

function readInitialOsirisLayers(): OsirisLayerState {
  if (typeof window === "undefined") return DEFAULT_OSIRIS_LAYERS;
  const layers = parseOsirisLayersParam(
    new URLSearchParams(window.location.search).get("layers")
  );
  return layers;
}

export default function Home() {
  const isMobile = useIsMobileConsole();
  const [mobilePanel, setMobilePanel] = useState<MobilePanelTab | null>(null);
  const [selected, setSelected] = useState<MapNode | null>(null);
  const [showNews, setShowNews] = useState(false);
  const [nexus, setNexus] = useState<NexusState>(() => {
    const layers =
      typeof window === "undefined"
        ? DEFAULT_OSIRIS_LAYERS
        : parseOsirisLayersParam(
            new URLSearchParams(window.location.search).get("layers")
          );
    return { ...DEFAULT_NEXUS, showEarthquakes: layers.earthquakes };
  });
  const [selectedSatellite, setSelectedSatellite] = useState<SatellitePosition | null>(null);
  const [chokePayload, setChokePayload] = useState<ChokepointBoardPayload | null>(null);
  const [portPayload, setPortPayload] = useState<PortBoardPayload | null>(null);
  const [navalIntel, setNavalIntel] = useState<OsirisMaritimePayload | null>(null);
  const [maritimeLoading, setMaritimeLoading] = useState(true);
  const [marketBrief, setMarketBrief] = useState<DailyBrief | null>(null);
  const [selectedChokepointId, setSelectedChokepointId] = useState<ChokepointId | null>(null);
  const [selectedPortId, setSelectedPortId] = useState<PortId | null>(null);
  const [corridorViewId, setCorridorViewId] = useState<ChokepointId | null>(null);
  const [portCorridorViewId, setPortCorridorViewId] = useState<PortId | null>(null);
  const [corridorPrompt, setCorridorPrompt] = useState<CorridorPrompt | null>(null);
  const dismissedCorridorRef = useRef<string | null>(null);
  const [fleetByZone, setFleetByZone] = useState<Record<string, ZoneVesselSnapshot>>({});
  const [fleetAvailable, setFleetAvailable] = useState(false);
  const [globalVessels, setGlobalVessels] = useState<VesselPosition[]>([]);
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);
  const [globeZoomOutToken, setGlobeZoomOutToken] = useState(0);
  const [proximityPaused, setProximityPaused] = useState(false);
  const [nasaEarth, setNasaEarth] = useState<NasaEarthSnapshot | null>(null);
  const [climatePack, setClimatePack] = useState<ClimatePack | null>(null);
  const [earthquakes, setEarthquakes] = useState<Earthquake[]>([]);
  const [earthquakesLoading, setEarthquakesLoading] = useState(true);
  const [osirisLayers, setOsirisLayers] = useState<OsirisLayerState>(readInitialOsirisLayers);
  const [gdeltEvents, setGdeltEvents] = useState<GdeltEvent[]>([]);
  const [streetTarget, setStreetTarget] = useState<StreetViewState | null>(() =>
    typeof window === "undefined" ? null : readStreetViewFromUrl()
  );
  const savedGlobePovRef = useRef<GlobePov | null>(null);
  const [restoreGlobePov, setRestoreGlobePov] = useState<GlobePov | null>(null);

  const loadMaritime = useCallback(() => {
    fetch("/api/maritime")
      .then((r) => r.json())
      .then(
        (data: {
          chokeBoard?: ChokepointBoardPayload;
          portBoard?: PortBoardPayload;
          chokeGlobalBrief?: { isDisrupted: boolean; summary: string };
          portGlobalBrief?: { isDisrupted: boolean; summary: string };
          marketBrief?: DailyBrief;
          nasaEarth?: NasaEarthSnapshot;
          climatePack?: ClimatePack;
          fleet?: {
            byZone?: Record<string, ZoneVesselSnapshot>;
            available?: boolean;
            provider?: string | null;
          };
          navalIntel?: OsirisMaritimePayload;
        }) => {
          startTransition(() => {
            if (data.chokeBoard) {
              setChokePayload({ ...data.chokeBoard, globalBrief: data.chokeGlobalBrief });
            }
            if (data.portBoard) {
              setPortPayload({ ...data.portBoard, globalBrief: data.portGlobalBrief });
            }
            if (data.navalIntel) setNavalIntel(data.navalIntel);
            if (data.marketBrief) setMarketBrief(data.marketBrief);
            if (data.nasaEarth) setNasaEarth(data.nasaEarth);
            if (data.climatePack) setClimatePack(data.climatePack);
            const byZone = enforceZoneRadiusFleet(data.fleet?.byZone ?? {});
            setFleetByZone(byZone);
            setFleetAvailable(Boolean(data.fleet?.available));
            setMaritimeLoading(false);
          });
        }
      )
      .catch(() => setMaritimeLoading(false));
  }, []);

  useEffect(() => {
    preloadMapLibre();
  }, []);

  useEffect(() => {
    deferUntilIdle(loadMaritime);
  }, [loadMaritime]);

  useVisibleInterval(loadMaritime, 15 * 60 * 1000);

  /** Axiom global overview — fire immediately so dots paint without idle delay. */
  const loadGlobalFleet = useCallback(() => {
    if (!osirisLayers.ships) return;
    fetchGlobalVessels()
      .then(({ vessels, available }) => {
        startTransition(() => {
          if (vessels.length > 0) setGlobalVessels(vessels);
          if (available) setFleetAvailable(true);
        });
      })
      .catch(() => {});
  }, [osirisLayers.ships]);

  /** Zone fleet for corridor / MDA counts (can trail the global paint). */
  const loadFleet = useCallback(() => {
    if (!osirisLayers.ships) return;
    fetchZoneFleet()
      .then(({ byZone, available }) => {
        startTransition(() => {
          setFleetByZone(byZone);
          if (available) setFleetAvailable(true);
        });
      })
      .catch(() => {});
  }, [osirisLayers.ships]);

  useEffect(() => {
    loadGlobalFleet();
  }, [loadGlobalFleet]);

  useEffect(() => {
    deferUntilIdle(loadFleet);
  }, [loadFleet]);

  useVisibleInterval(loadGlobalFleet, 3 * 60 * 1000);
  useVisibleInterval(loadFleet, 5 * 60 * 1000);

  const loadEarthquakes = useCallback(() => {
    setEarthquakesLoading(true);
    fetch("/api/earthquakes")
      .then((r) => r.json())
      .then((data: { earthquakes?: Earthquake[] }) => {
        startTransition(() => {
          setEarthquakes(data.earthquakes ?? []);
          setEarthquakesLoading(false);
        });
      })
      .catch(() => {
        startTransition(() => {
          setEarthquakes([]);
          setEarthquakesLoading(false);
        });
      });
  }, []);

  useEffect(() => {
    deferUntilIdle(loadEarthquakes);
  }, [loadEarthquakes]);

  useVisibleInterval(loadEarthquakes, 5 * 60 * 1000);

  const loadGdelt = useCallback(() => {
    if (!osirisLayers.global_incidents) return;
    fetch("/api/gdelt")
      .then((r) => r.json())
      .then((data: { events?: GdeltEvent[] }) => {
        startTransition(() => setGdeltEvents(data.events ?? []));
      })
      .catch(() => startTransition(() => setGdeltEvents([])));
  }, [osirisLayers.global_incidents]);

  useEffect(() => {
    loadGdelt();
  }, [loadGdelt]);

  useVisibleInterval(loadGdelt, 5 * 60 * 1000);

  const climateImpact = useMemo(() => {
    if (!chokePayload?.chokepoints || !portPayload?.ports) return null;
    return applyClimateImpacts(
      chokePayload.chokepoints,
      portPayload.ports,
      climatePack,
      {
        showWaterLevels: false,
        showIceFog: false,
        showCyclones: false,
      },
      MOCK_DRAFT_RESTRICTION
    );
  }, [chokePayload, portPayload, climatePack]);

  const chokeBoard = useMemo(() => {
    if (!chokePayload) return null;
    if (!climateImpact) return chokePayload;
    return { ...chokePayload, chokepoints: climateImpact.chokepoints };
  }, [chokePayload, climateImpact]);

  const portBoard = useMemo(() => {
    if (!portPayload) return null;
    if (!climateImpact) return portPayload;
    const globalBrief =
      climateImpact.cyclonePortAlerts.length > 0
        ? {
            isDisrupted: true,
            summary: `Cyclone threat: ${climateImpact.cyclonePortAlerts.join(" · ")}`,
          }
        : portPayload.globalBrief;
    return { ...portPayload, ports: climateImpact.ports, globalBrief };
  }, [portPayload, climateImpact]);

  const maritimeCorridorOpen = corridorViewId !== null || portCorridorViewId !== null;

  const [satelliteCount, setSatelliteCount] = useState(0);
  const [satelliteLoading, setSatelliteLoading] = useState(false);

  const maritimeVesselCount = useMemo(
    () => Object.values(fleetByZone).reduce((n, z) => n + (z.count ?? 0), 0),
    [fleetByZone]
  );

  const globeVessels = useMemo(() => {
    if (!osirisLayers.ships) return [];
    // Prefer dense Axiom global snapshot for the map; zone fleet is the fallback.
    if (globalVessels.length > 0) return globalVessels;
    return vesselsForGlobeDisplay(fleetByZone, {
      showShips: true,
      fleetAvailable,
    });
  }, [globalVessels, fleetByZone, osirisLayers.ships, fleetAvailable]);

  const selectedVessel = useMemo(() => {
    if (!selectedVesselId) return null;
    return (
      globeVessels.find((v) => v.id === selectedVesselId) ??
      globalVessels.find((v) => v.id === selectedVesselId) ??
      null
    );
  }, [selectedVesselId, globeVessels, globalVessels]);

  const queueCorridorPrompt = useCallback((prompt: CorridorPrompt) => {
    const key = corridorPromptKey(prompt);
    if (dismissedCorridorRef.current === key) return;
    setCorridorPrompt(prompt);
  }, []);

  const handleChokepointSelect = useCallback(
    (id: ChokepointId | null, opts?: MaritimeSelectOpts) => {
      if (id === null) {
        setSelectedChokepointId(null);
        setCorridorViewId(null);
        setCorridorPrompt(null);
        return;
      }
      dismissedCorridorRef.current = null;
      setSelectedChokepointId(id);
      setSelectedPortId(null);
      setPortCorridorViewId(null);
      setSelectedVesselId(null);
      setSelected(null);
      setSelectedSatellite(null);
      setCorridorViewId(null);
      if (opts?.openCorridor) {
        setCorridorViewId(id);
      } else if (opts?.promptCorridor) {
        queueCorridorPrompt({ kind: "choke", id });
      }
    },
    [queueCorridorPrompt]
  );

  const handlePortSelect = useCallback(
    (id: PortId | null, opts?: MaritimeSelectOpts) => {
      if (id === null) {
        setSelectedPortId(null);
        setPortCorridorViewId(null);
        setCorridorPrompt(null);
        return;
      }
      dismissedCorridorRef.current = null;
      setSelectedPortId(id);
      setSelectedChokepointId(null);
      setCorridorViewId(null);
      setSelectedVesselId(null);
      setSelected(null);
      setSelectedSatellite(null);
      setPortCorridorViewId(null);
      if (opts?.openCorridor) {
        setPortCorridorViewId(id);
      } else if (opts?.promptCorridor) {
        queueCorridorPrompt({ kind: "port", id });
      }
    },
    [queueCorridorPrompt]
  );

  const activeLayerCount = useMemo(() => {
    let n = CONSOLE_LAYER_IDS.filter((id) => osirisLayers[id]).length;
    if (nexus.showSatellites) n += 1;
    if (nexus.showEarthquakes) n += 1;
    return n;
  }, [osirisLayers, nexus.showSatellites, nexus.showEarthquakes]);

  useEffect(() => {
    if (maritimeCorridorOpen) setMobilePanel(null);
  }, [maritimeCorridorOpen]);

  const handleShellChokeSelect = useCallback(
    (id: ChokepointId | null, opts?: MaritimeSelectOpts) => {
      handleChokepointSelect(id, opts);
      if (id) setMobilePanel(null);
    },
    [handleChokepointSelect]
  );

  const handleShellPortSelect = useCallback(
    (id: PortId | null, opts?: MaritimeSelectOpts) => {
      handlePortSelect(id, opts);
      if (id) setMobilePanel(null);
    },
    [handlePortSelect]
  );

  const requestCorridorView = useCallback(() => {
    if (selectedChokepointId) queueCorridorPrompt({ kind: "choke", id: selectedChokepointId });
  }, [selectedChokepointId, queueCorridorPrompt]);

  const pullBackToGlobe = useCallback(() => {
    setProximityPaused(true);
    setGlobeZoomOutToken((t) => t + 1);
    window.setTimeout(() => setProximityPaused(false), 2800);
  }, []);

  const exitCorridorView = useCallback(() => {
    setCorridorViewId(null);
    // Prevent the corridor "exit" gesture from immediately re-opening the assessment panel.
    setSelectedChokepointId(null);
    pullBackToGlobe();
  }, [pullBackToGlobe]);

  const requestPortCorridorView = useCallback(() => {
    if (selectedPortId) queueCorridorPrompt({ kind: "port", id: selectedPortId });
  }, [selectedPortId, queueCorridorPrompt]);

  const confirmCorridorPrompt = useCallback(() => {
    if (!corridorPrompt) return;
    if (corridorPrompt.kind === "choke") setCorridorViewId(corridorPrompt.id);
    else setPortCorridorViewId(corridorPrompt.id);
    setCorridorPrompt(null);
  }, [corridorPrompt]);

  const dismissCorridorPrompt = useCallback(() => {
    if (corridorPrompt) dismissedCorridorRef.current = corridorPromptKey(corridorPrompt);
    setCorridorPrompt(null);
  }, [corridorPrompt]);

  const exitPortCorridorView = useCallback(() => {
    setPortCorridorViewId(null);
    // Prevent the corridor "exit" gesture from immediately re-opening the assessment panel.
    setSelectedPortId(null);
    pullBackToGlobe();
  }, [pullBackToGlobe]);

  const enterStreetMode = useCallback((node: MapNode) => {
    if (node.kind !== "country" || nexus.mapMode !== "3d") return;
    const target: StreetViewState = {
      iso3: node.iso3,
      countryName: node.countryName,
      lat: node.lat,
      lng: node.lng,
    };
    setRestoreGlobePov(null);
    setStreetTarget(target);
    syncStreetViewToUrl(target);
  }, [nexus.mapMode]);

  const exitStreetMode = useCallback(() => {
    const pov = savedGlobePovRef.current;
    setStreetTarget(null);
    clearStreetViewUrl(pov ?? undefined);
    if (pov) setRestoreGlobePov({ ...pov });
  }, []);

  useEffect(() => {
    if (!restoreGlobePov) return;
    const t = window.setTimeout(() => setRestoreGlobePov(null), 1400);
    return () => window.clearTimeout(t);
  }, [restoreGlobePov]);

  const handleCountrySelect = useCallback(
    (node: MapNode | null) => {
      if (node && selected?.iso3 === node.iso3) {
        setSelected(null);
        if (streetTarget?.iso3 === node.iso3) exitStreetMode();
        return;
      }
      if (node && streetTarget && streetTarget.iso3 !== node.iso3) {
        exitStreetMode();
      }
      setSelected(node);
      if (node) {
        setSelectedChokepointId(null);
        setSelectedPortId(null);
        setCorridorViewId(null);
        setPortCorridorViewId(null);
        setSelectedVesselId(null);
      } else if (streetTarget) {
        exitStreetMode();
      }
    },
    [exitStreetMode, streetTarget, selected]
  );

  const handlePovSnapshot = useCallback((pov: GlobePov) => {
    savedGlobePovRef.current = pov;
  }, []);

  const satLiveThrottleRef = useRef(0);
  const handleSatelliteLiveUpdate = useCallback((s: SatellitePosition) => {
    const now = Date.now();
    if (now - satLiveThrottleRef.current < GLOBE_PERF.satelliteLiveNotifyMs) return;
    satLiveThrottleRef.current = now;
    startTransition(() => {
      setSelectedSatellite((prev) => {
        if (prev?.noradId !== s.noradId) return prev;
        if (
          Math.abs(prev.lat - s.lat) < 0.002 &&
          Math.abs(prev.lng - s.lng) < 0.002 &&
          Math.abs(prev.altKm - s.altKm) < 0.5 &&
          prev.velocityKmS === s.velocityKmS
        ) {
          return prev;
        }
        return { ...prev, ...s };
      });
    });
  }, []);

  const handleSatelliteSelect = useCallback((s: SatellitePosition | null) => {
    setSelectedSatellite(s);
    if (s) {
      setSelectedChokepointId(null);
      setSelectedPortId(null);
    }
  }, []);

  const globeLayerFlags = useMemo<GlobeLayerFlags>(
    () => globeFlagsFromOsirisLayers(nexus.mapMode, nexus.showSatellites, osirisLayers),
    [nexus.mapMode, nexus.showSatellites, osirisLayers]
  );

  const toggleOsirisLayer = useCallback((id: ConsoleLayerId) => {
    setOsirisLayers((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      syncOsirisLayersToUrl(next);
      if (id === "earthquakes") {
        setNexus((n) => ({ ...n, showEarthquakes: next.earthquakes }));
      }
      return next;
    });
  }, []);

  const eonetHazards = useMemo(
    () => eonetEventsWithoutEarthquakes(nasaEarth?.events ?? []),
    [nasaEarth?.events]
  );

  const clearSelectedSatellite = useCallback(() => {
    handleSatelliteSelect(null);
  }, [handleSatelliteSelect]);

  const patchNexus = useCallback((patch: Partial<NexusState>) => {
    setNexus((prev) => {
      const next = { ...prev, ...patch };
      if (patch.showSatellites === false) {
        setSelectedSatellite(null);
      }
      if (typeof patch.showEarthquakes === "boolean") {
        setOsirisLayers((layers) => {
          const merged = { ...layers, earthquakes: patch.showEarthquakes! };
          syncOsirisLayersToUrl(merged);
          return merged;
        });
      }
      return next;
    });
  }, []);

  const handleVesselSelect = useCallback((id: string | null) => {
    if (id) {
      setSelected(null);
      setSelectedChokepointId(null);
      setSelectedPortId(null);
      setSelectedSatellite(null);
      setCorridorPrompt(null);
    }
    setSelectedVesselId(id);
  }, []);

  const globeProps = useMemo(
    () => ({
      selectedCountryIso: selected?.kind === "country" ? selected.iso3 : null,
      onSelect: handleCountrySelect,
      layers: globeLayerFlags,
      selectedSatellite,
      onSatelliteSelect: handleSatelliteSelect,
      onSatelliteLiveUpdate: handleSatelliteLiveUpdate,
      chokeBoard,
      selectedChokepointId,
      onChokepointSelect: handleChokepointSelect,
      portBoard,
      navalIntel,
      selectedPortId,
      onPortSelect: handlePortSelect,
      vessels: globeVessels,
      selectedVesselId,
      onVesselSelect: handleVesselSelect,
      suppressProximity: maritimeCorridorOpen || proximityPaused,
      zoomOutToken: globeZoomOutToken,
      earthEvents: eonetHazards,
      earthquakes,
      earthquakesLoading,
      gdeltEvents,
      climatePack,
      onExploreStreets: enterStreetMode,
      onPovSnapshot: handlePovSnapshot,
      restorePov: restoreGlobePov,
    }),
    [
      selected,
      handleCountrySelect,
      globeLayerFlags,
      earthquakes,
      earthquakesLoading,
      gdeltEvents,
      eonetHazards,
      selectedSatellite,
      handleSatelliteSelect,
      handleSatelliteLiveUpdate,
      chokeBoard,
      selectedChokepointId,
      handleChokepointSelect,
      portBoard,
      navalIntel,
      selectedPortId,
      handlePortSelect,
      globeVessels,
      selectedVesselId,
      handleVesselSelect,
      maritimeCorridorOpen,
      proximityPaused,
      globeZoomOutToken,
      nasaEarth,
      climatePack,
      enterStreetMode,
      handlePovSnapshot,
      restoreGlobePov,
      maritimeVesselCount,
    ]
  );

  const detailOpen =
    !maritimeCorridorOpen &&
    Boolean(selected || selectedChokepointId || selectedPortId);

  const vesselDetailOpen = !maritimeCorridorOpen && Boolean(selectedVessel);

  const handleVesselDetailClose = useCallback(() => {
    setSelectedVesselId(null);
  }, []);

  const detailAriaLabel = selectedChokepointId
    ? "Corridor assessment"
    : selectedPortId
      ? "Port assessment"
      : "Economic assessment";

  const handleDetailClose = useCallback(() => {
    if (selectedChokepointId) {
      handleChokepointSelect(null);
    } else if (selectedPortId) {
      handlePortSelect(null);
    } else {
      setSelected(null);
    }
  }, [
    selectedChokepointId,
    selectedPortId,
    handleChokepointSelect,
    handlePortSelect,
  ]);

  useEffect(() => {
    if (!detailOpen && !vesselDetailOpen) return;
    setShowNews(false);
    setMobilePanel(null);
  }, [detailOpen, vesselDetailOpen]);

  return (
    <ConsoleAccessGate>
    <main className="relative h-[100dvh] w-screen overflow-hidden">
      <SpaceBackdrop />

      <ConsoleChrome hidden={maritimeCorridorOpen} />

      {streetTarget && nexus.mapMode === "3d" && !maritimeCorridorOpen && (
        <CountryStreetsView
          target={streetTarget}
          onBack={exitStreetMode}
          showDayNight={globeLayerFlags.showDayNight}
        />
      )}

      <GlobeNexusSlot
        hideSidebar
        onSatelliteCountChange={setSatelliteCount}
        onSatelliteLoadingChange={setSatelliteLoading}
        globeProps={globeProps}
        mapHidden={Boolean(streetTarget && nexus.mapMode === "3d")}
        nexusProps={{
          state: nexus,
          onChange: patchNexus,
          selectedSatellite,
          onClearSatellite: clearSelectedSatellite,
        }}
        scanlineHidden={maritimeCorridorOpen}
      />

      <ConsoleShell
        isMobile={isMobile}
        hidden={maritimeCorridorOpen}
        mobilePanel={mobilePanel}
        onMobilePanelChange={setMobilePanel}
        onOpenNews={() => setShowNews(true)}
        onCloseNews={() => setShowNews(false)}
        onDismissMapDetail={handleDetailClose}
        intelOpen={showNews}
        mapFabHidden={detailOpen || vesselDetailOpen}
        activeLayerCount={activeLayerCount}
        osirisLayers={osirisLayers}
        onToggleLayer={toggleOsirisLayer}
        layerCounts={{
          maritime: (navalIntel?.total_ports ?? 0) + (navalIntel?.total_chokepoints ?? 0),
          ships: maritimeVesselCount,
          earthquakes: earthquakes.length,
          global_incidents: gdeltEvents.length,
        }}
        nexus={nexus}
        onNexusChange={patchNexus}
        satelliteCount={satelliteCount}
        satelliteLoading={satelliteLoading}
        earthquakeCount={earthquakes.length}
        earthquakesLoading={earthquakesLoading}
        selectedSatellite={selectedSatellite}
        onClearSatellite={clearSelectedSatellite}
        chokePayload={chokeBoard}
        portPayload={portBoard}
        navalIntel={navalIntel}
        maritimeLoading={maritimeLoading}
        marketBrief={marketBrief}
        selectedChokepointId={selectedChokepointId}
        selectedPortId={selectedPortId}
        onChokepointSelect={handleShellChokeSelect}
        onPortSelect={handleShellPortSelect}
        onResetView={pullBackToGlobe}
        entityCount={maritimeVesselCount + earthquakes.length + gdeltEvents.length}
        vesselPanelOpen={vesselDetailOpen}
      />

      {corridorViewId && (
        <ChokepointCorridorView
          chokepointId={corridorViewId}
          onBack={exitCorridorView}
          seedAisAvailable={fleetAvailable}
        />
      )}

      {portCorridorViewId && (
        <PortCorridorView
          portId={portCorridorViewId}
          onBack={exitPortCorridorView}
          seedAisAvailable={fleetAvailable}
        />
      )}

      {corridorPrompt?.kind === "choke" && (
        <ChokepointViewPrompt
          chokepointId={corridorPrompt.id}
          open
          onConfirm={confirmCorridorPrompt}
          onDismiss={dismissCorridorPrompt}
        />
      )}
      {corridorPrompt?.kind === "port" && (
        <PortViewPrompt
          portId={corridorPrompt.id}
          open
          onConfirm={confirmCorridorPrompt}
          onDismiss={dismissCorridorPrompt}
        />
      )}

      <AssessmentDetailSheet
        open={detailOpen}
        onClose={handleDetailClose}
        isMobile={isMobile}
        ariaLabel={detailAriaLabel}
      >
        {selectedChokepointId && (
          <ChokepointPanel
            embedded
            chokepointId={selectedChokepointId}
            onClose={handleDetailClose}
            onOpenCorridorView={requestCorridorView}
          />
        )}
        {selectedPortId && (
          <PortPanel
            embedded
            portId={selectedPortId}
            onClose={handleDetailClose}
            onOpenCorridorView={requestPortCorridorView}
          />
        )}
        {selected && !selectedChokepointId && !selectedPortId && (
          <CountryPanel
            embedded
            node={selected}
            onClose={handleDetailClose}
            onExploreStreets={
              selected?.kind === "country" && nexus.mapMode === "3d"
                ? () => enterStreetMode(selected)
                : undefined
            }
            streetsActive={Boolean(
              streetTarget && selected && streetTarget.iso3 === selected.iso3
            )}
          />
        )}
      </AssessmentDetailSheet>

      <VesselDetailSheet
        open={vesselDetailOpen}
        vessel={selectedVessel}
        onClose={handleVesselDetailClose}
        isMobile={isMobile}
      />
    </main>
    </ConsoleAccessGate>
  );
}