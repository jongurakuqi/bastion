"use client";

/**
 * PreparednessShell — Maritime C2 chrome + civilian pandemic preparedness domain.
 * Header · layer rail · pathogen table · tool strip · slideouts · status bar over full-bleed map.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { PreparednessMapHandle } from "./PreparednessMap";
import ConsoleChrome from "./ConsoleChrome";
import ConsoleStatusBar from "./ConsoleStatusBar";
import LayerRail, { type LayerId } from "./LayerRail";
import PathogenTable from "./PathogenTable";
import PanelTabs, { type DesktopPanel } from "./PanelTabs";
import NavWidget from "./NavWidget";
import MiniMap from "./MiniMap";
import TelemetryBar from "./TelemetryBar";
import GoToSearch from "./GoToSearch";
import AskMap from "./AskMap";
import type { MapCamera, Hotspot } from "./map-camera";
import TimeControl from "./TimeControl";
import ScenarioPicker from "./ScenarioPicker";
import PolicyPanel from "./PolicyPanel";
import type { MapViewMode } from "./ViewModeToggle";
import CityDetailPanel from "./CityDetailPanel";
import BriefingOverlay, { type BriefingMode } from "./BriefingOverlay";
import CommandBriefing from "./CommandBriefing";
import HoloPanel from "./HoloPanel";
import MissionBar, { SPEEDS } from "./MissionBar";
import Legend from "./Legend";
import CountryCard from "./CountryCard";
import BuildingCard from "./BuildingCard";
import PersonCard from "./PersonCard";
import PeoplePanel from "./PeoplePanel";
import type { BuildingState, PersonGlance } from "@/lib/hologram/city-engine";
import type { CountryMeta } from "@/lib/geo/geo-runtime";
import SettingsPanel from "./SettingsPanel";
import ShortcutsOverlay from "./ShortcutsOverlay";
import MusicToggle from "@/components/audio/MusicToggle";
import { PHONE_LAYOUT_QUERY, TABLET_LAYOUT_QUERY, viewportLayout } from "@/lib/ui/viewport-layout";
import NowBar from "@/components/ui/NowBar";
import { haptic } from "@/lib/ui/press";
import { browserClock, createToasts, type ToastView } from "@/lib/ui/toast";
import { infectionShare, setScorePressure } from "@/lib/audio/score";
import { getSoundEngine } from "@/lib/dashboard/sound";
import { getPrefs, setPref, unfoldPanel, usePrefs } from "@/lib/ui/prefs";
import ModeSwitch from "./ModeSwitch";
import SatelliteShell, { type GibsCatalog } from "./SatelliteShell";
import {
  HyperionLayers,
  HyperionLegendPanel,
  HyperionPlaces,
  HyperionShips,
  HyperionVessels,
} from "./HyperionPanels";
import { CHOKEPOINTS, PLACES, PORTS, type Place as HyperionPlace } from "@/data/places";
import { DEFAULT_HYPERION_LAYERS, type HyperionLayerId, type VesselRow } from "@/lib/hyperion/catalog";
import type { WaterLayerId } from "@/lib/satellite/water-layers";
import { shiftDate, utcToday } from "@/lib/gibs/dates";
import type { GibsRole } from "@/lib/gibs/roles";
import { takeRadarPictureCount, takeStaleFlag } from "@/lib/gibs/map-layer";
import { sarZoomActive } from "@/lib/satellite/sar-zoom";
import {
  MODE_FADE_MS,
  MODE_STORAGE_KEY,
  otherMode,
  readMemory,
  rememberedMode,
  resolveMode,
  withModeParam,
  writeMemory,
  type ConsoleMode,
} from "@/lib/modes/console-mode";

import {
  advance,
  createClock,
  formatSimTime,
  seek,
  setPlaying,
  setScale,
  type ClockState,
} from "@/lib/preparedness/sim-clock";
import { demoHospitalSurge, demoImportationWave } from "@/lib/preparedness/scenarios";
import { playableById } from "@/lib/scenarios/playable";
import { scenarioById } from "@/lib/scenarios/registry";
import { commandBriefingDoc } from "@/lib/scenarios/command-briefing";
import {
  applyPathogenToScenario,
  DEFAULT_PATHOGEN_ID,
  getPathogen,
  PATHOGENS,
} from "@/lib/preparedness/pathogens";
import { getWhoContext, WHO_ATTRIBUTION } from "@/lib/preparedness/who-context";
import { snapshotAt, withPolicy } from "@/lib/preparedness/world-state";
import { MAJOR_CITIES, formatCityPop, getMajorCity } from "@/lib/preparedness/major-cities";
import { computeCityMetrics } from "@/lib/preparedness/map-features";
import { rankHotspots } from "@/lib/preparedness/camera-data";
import { buildBriefing, scorecard } from "@/lib/preparedness/briefing";
import type { PolicyLevers, Scenario, TimeScale } from "@/lib/preparedness/types";

const PreparednessMap = dynamic(() => import("./PreparednessMap"), {
  ssr: false,
});

type HudClock = { simTimeSec: number; scale: TimeScale; playing: boolean };

/** Readouts (time, totals) refresh at 4 Hz; the map itself is driven separately. */
const HUD_INTERVAL_MS = 250;

const PANEL_TITLES: Record<Exclude<DesktopPanel, "layers" | null>, string> = {
  map: "View and time",
  regions: "Regions",
  hospitals: "Hospital stress",
  policy: "Policy levers",
  scenarios: "Scenarios",
};

const DEFAULT_LAYERS: Record<LayerId, boolean> = {
  incidence: true,
  hospitals: true,
  supplies: true,
  cities: true,
  mobility: true,
};

function initialEnabled(): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const p of PATHOGENS) {
    out[p.id] = p.id === DEFAULT_PATHOGEN_ID || p.id === "influenza_seasonal" || p.id === "measles";
  }
  return out;
}

type ShellProps = { initialId?: string | null; initialDay?: number; initialMode?: string | null };

/** Dashboard hand-off. The page passes the URL so the server and the browser start on the same scenario. */
function handoffFrom(initialId?: string | null, initialDay = 0): { scenario: Scenario | undefined; day: number } {
  const day = Number.isFinite(initialDay) && initialDay > 0 ? Math.min(Math.floor(initialDay), 3650) : 0;
  return { scenario: playableById(initialId), day };
}

export default function PreparednessShell({ initialId = null, initialDay = 0, initialMode = null }: ShellProps) {
  const [handoff] = useState(() => handoffFrom(initialId, initialDay));
  const [scenario, setScenario] = useState<Scenario>(() => {
    if (handoff.scenario) return handoff.scenario;
    const base = demoImportationWave();
    const pathogen = getPathogen(DEFAULT_PATHOGEN_ID)!;
    return applyPathogenToScenario(base, pathogen);
  });
  // The clock starts paused: the briefing opens first and "Begin scenario" starts it.
  const clockRef = useRef<ClockState>(createClock({ playing: false, scale: 21600, simTimeSec: handoff.day * 86400 }));
  const [hudClock, setHudClock] = useState<HudClock>({
    simTimeSec: handoff.day * 86400,
    scale: 21600,
    playing: false,
  });
  const [briefing, setBriefing] = useState<{ open: boolean; mode: BriefingMode; wasPlaying: boolean }>({
    open: true,
    mode: "start",
    wasPlaying: false,
  });
  const [viewMode, setViewMode] = useState<MapViewMode>("2d");
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [cityQuery, setCityQuery] = useState("");
  const [countryIso, setCountryIso] = useState<string | null>(null);
  const [building, setBuilding] = useState<BuildingState | null>(null);
  const [person, setPerson] = useState<PersonGlance | null>(null);
  const [camera, setCamera] = useState<MapCamera | null>(null);
  const toasts = useMemo(() => createToasts(browserClock), []);
  const [toast, setToast] = useState<ToastView | null>(null);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>(DEFAULT_LAYERS);
  const [hyperionLayers, setHyperionLayers] = useState(DEFAULT_HYPERION_LAYERS);
  const [hyperionPlaceId, setHyperionPlaceId] = useState<string | null>(null);
  const vessels: VesselRow[] = [];
  const [layersRailOpen, setLayersRailOpen] = useState(true);
  const [desktopSlideout, setDesktopSlideout] = useState<DesktopPanel>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [consoleMode, setConsoleMode] = useState<ConsoleMode>(() =>
    resolveMode({ urlMode: initialMode, remembered: null }),
  );
  const [gibsCatalog, setGibsCatalog] = useState<GibsCatalog | null>(null);
  const [gibsError, setGibsError] = useState<string | null>(null);
  const [gibsRole, setGibsRole] = useState<GibsRole>("viirs");
  const [waterLayer, setWaterLayer] = useState<WaterLayerId>("radar");
  const [gibsDate, setGibsDate] = useState<string>(utcToday());
  const [compareDate] = useState<string | null>(null);
  const [compareSplit] = useState(0.5);
  const [gibsWarning, setGibsWarning] = useState<string | null>(null);
  const [gibsCached, setGibsCached] = useState(false);
  const [radarPicture, setRadarPicture] = useState(false);
  const sarOn = useSyncExternalStore(
    (onStoreChange) => {
      if (!camera || consoleMode !== "satellite") return () => {};
      return camera.subscribe(() => onStoreChange());
    },
    () => consoleMode === "satellite" && sarZoomActive(camera?.view.zoom ?? 0),
    () => false,
  );
  const gibsImagery = useMemo(() => {
    if (!sarOn) return null;
    const radar = gibsCatalog?.radar;
    if (!radar) return null;
    return {
      layerId: radar.id,
      date: radar.date,
      maxZoom: radar.maxZoom,
      look: "radar" as const,
    };
  }, [sarOn, gibsCatalog]);
  const [modeFade, setModeFade] = useState(false);
  const [modeUser, setModeUser] = useState("local");
  const [modeUserReady, setModeUserReady] = useState(false);
  const [phone, setPhone] = useState(false);
  const [tablet, setTablet] = useState(false);
  const [phoneAux, setPhoneAux] = useState<"people" | "legend" | "pathogens" | null>(null);
  const modeReadyRef = useRef(false);
  const fadeTimerRef = useRef<number>(0);
  const prefs = usePrefs();
  const [activePathogenId, setActivePathogenId] = useState(DEFAULT_PATHOGEN_ID);
  const [pathogenEnabled, setPathogenEnabled] = useState<Record<string, boolean>>(initialEnabled);

  const mapHandleRef = useRef<PreparednessMapHandle | null>(null);
  const scenarioRef = useRef(scenario);
  const selectedCityIdRef = useRef<string | null>(null);
  useEffect(() => {
    selectedCityIdRef.current = selectedCityId;
  }, [selectedCityId]);

  /** Draws the current world state on the map. Cheap when nothing changed (identity-checked). */
  const pushSnapshot = useCallback(() => {
    const sc = scenarioRef.current;
    mapHandleRef.current?.renderSnapshot(sc, snapshotAt(sc, clockRef.current.simTimeSec));
  }, []);

  // A new scenario (pathogen, policy lever, drill) redraws immediately, playing or paused.
  useEffect(() => {
    scenarioRef.current = scenario;
    pushSnapshot();
  }, [scenario, pushSnapshot]);

  useEffect(() => {
    const phoneMedia = window.matchMedia(PHONE_LAYOUT_QUERY);
    const tabletMedia = window.matchMedia(TABLET_LAYOUT_QUERY);
    const sync = () => {
      const nextPhone = phoneMedia.matches;
      setPhone(nextPhone);
      setTablet(!nextPhone && tabletMedia.matches);
      if (nextPhone) setLayersRailOpen(false);
      else setLayersRailOpen(true);
    };
    sync();
    phoneMedia.addEventListener("change", sync);
    tabletMedia.addEventListener("change", sync);
    return () => {
      phoneMedia.removeEventListener("change", sync);
      tabletMedia.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadUser = async () => {
      try {
        const res = await fetch("/api/account/me", { credentials: "same-origin" });
        if (!res.ok) return;
        const body = (await res.json()) as { profile?: { primaryEmail?: { address?: string } | null } };
        const address = body.profile?.primaryEmail?.address;
        if (!address || cancelled) return;
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(address.trim().toLowerCase()));
        const key = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
        if (!cancelled) setModeUser(key);
      } catch {
        /* stay on the local key */
      } finally {
        if (!cancelled) setModeUserReady(true);
      }
    };
    void loadUser();
    return () => {
      cancelled = true;
    };
  }, []);

  const persistMode = useCallback(
    (mode: ConsoleMode, scenarioId: string) => {
      try {
        const next = writeMemory(window.localStorage.getItem(MODE_STORAGE_KEY), modeUser, scenarioId, mode);
        window.localStorage.setItem(MODE_STORAGE_KEY, next);
      } catch {
        /* storage blocked */
      }
      const search = withModeParam(window.location.search, mode);
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${search}`);
    },
    [modeUser],
  );

  const switchMode = useCallback(
    (mode: ConsoleMode) => {
      setConsoleMode((prev) => {
        if (prev === mode) return prev;
        return mode;
      });
      persistMode(mode, scenarioRef.current.id);
      setDesktopSlideout(null);
      setPhoneAux(null);
      setLayersRailOpen(!window.matchMedia(PHONE_LAYOUT_QUERY).matches);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!reduce) {
        setModeFade(true);
        window.clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = window.setTimeout(() => setModeFade(false), MODE_FADE_MS);
      }
    },
    [persistMode],
  );

  // URL wins on the first paint. After that, a scenario change restores the choice saved for that scenario.
  useEffect(() => {
    if (!modeUserReady || modeReadyRef.current) return;
    modeReadyRef.current = true;
    const urlMode = new URLSearchParams(window.location.search).get("mode");
    let remembered: ConsoleMode | null = null;
    try {
      remembered = rememberedMode(readMemory(window.localStorage.getItem(MODE_STORAGE_KEY), modeUser), scenario.id);
    } catch {
      remembered = null;
    }
    const next = resolveMode({ urlMode: urlMode ?? initialMode, remembered });
    setConsoleMode(next);
    persistMode(next, scenario.id);
  }, [modeUserReady, scenario.id, modeUser, initialMode, persistMode]);

  const scenarioModeRef = useRef(scenario.id);
  useEffect(() => {
    if (scenarioModeRef.current === scenario.id) return;
    scenarioModeRef.current = scenario.id;
    let remembered: ConsoleMode | null = null;
    try {
      remembered = rememberedMode(readMemory(window.localStorage.getItem(MODE_STORAGE_KEY), modeUser), scenario.id);
    } catch {
      remembered = null;
    }
    const next = remembered ?? "simulation";
    setConsoleMode(next);
    persistMode(next, scenario.id);
  }, [scenario.id, modeUser, persistMode]);

  // When the signed-in key arrives, copy the current choice onto that user without changing the mode.
  useEffect(() => {
    if (!modeReadyRef.current || modeUser === "local") return;
    persistMode(consoleMode, scenarioRef.current.id);
  }, [modeUser, consoleMode, persistMode]);

  useEffect(() => () => window.clearTimeout(fadeTimerRef.current), []);

  // The clock only needs a frame loop while playing; a paused console does no work at all.
  const playing = hudClock.playing;
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let lastHud = 0;
    let lastMap = 0;
    const frame = (nowMs: number) => {
      const advanced = advance(clockRef.current, nowMs);
      clockRef.current = advanced;
      // Map layers follow the clock; the upload is skipped unless the sim took a new step.
      if (nowMs - lastMap > 90) {
        lastMap = nowMs;
        pushSnapshot();
      }
      if (nowMs - lastHud > HUD_INTERVAL_MS) {
        lastHud = nowMs;
        setHudClock((prev) =>
          prev.simTimeSec === advanced.simTimeSec &&
          prev.scale === advanced.scale &&
          prev.playing === advanced.playing
            ? prev
            : { simTimeSec: advanced.simTimeSec, scale: advanced.scale, playing: advanced.playing },
        );
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [playing, pushSnapshot]);

  const onPlayToggle = useCallback(() => {
    haptic("impact");
    const next = setPlaying(clockRef.current, !clockRef.current.playing, performance.now());
    clockRef.current = next;
    setHudClock({
      simTimeSec: next.simTimeSec,
      scale: next.scale,
      playing: next.playing,
    });
  }, []);

  const onStep = useCallback((seconds: number) => {
    const next = seek(clockRef.current, Math.max(0, clockRef.current.simTimeSec + seconds), performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: next.playing });
  }, []);

  const onScaleChange = useCallback((s: TimeScale) => {
    const next = setScale(clockRef.current, s);
    clockRef.current = next;
    setHudClock({
      simTimeSec: next.simTimeSec,
      scale: next.scale,
      playing: next.playing,
    });
  }, []);

  const onReset = useCallback(() => {
    const next = seek(clockRef.current, 0, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
    pushSnapshot();
  }, [pushSnapshot]);

  const handlePickScenario = useCallback(
    (s: Scenario) => {
      const pathogen = getPathogen(activePathogenId);
      const nextScenario = pathogen ? applyPathogenToScenario(s, pathogen) : s;
      setScenario(nextScenario);
      setSelectedRegionId(null);
      setSelectedHospitalId(null);
      setSelectedCityId(null);
      mapHandleRef.current?.clearCityFocus();
      // A new scenario always starts from its briefing, clock paused at day 0.
      const next = setPlaying(seek(clockRef.current, 0, performance.now()), false, performance.now());
      clockRef.current = next;
      setHudClock({ simTimeSec: 0, scale: next.scale, playing: false });
      setBriefing({ open: true, mode: "start", wasPlaying: false });
    },
    [activePathogenId],
  );

  const onPolicyChange = useCallback((p: Partial<PolicyLevers>) => {
    setScenario((prev) => {
      if (typeof p.schoolClosed === "boolean" && p.schoolClosed !== prev.policy.schoolClosed) {
        const day = Math.floor(clockRef.current.simTimeSec / 86400) + 1;
        const previous = prev.policy.schoolClosed;
        toasts.push({
          message: p.schoolClosed ? `Schools closed from day ${day}` : `Schools open from day ${day}`,
          actionLabel: "Undo",
          ttlMs: 5000,
          onAction: () => setScenario((cur) => withPolicy(cur, { schoolClosed: previous })),
        });
      }
      return withPolicy(prev, p);
    });
  }, [toasts]);

  const toggleLayer = useCallback((id: LayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const togglePathogen = useCallback((id: string) => {
    setPathogenEnabled((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const setActivePathogen = useCallback((id: string) => {
    const pathogen = getPathogen(id);
    if (!pathogen) return;
    setActivePathogenId(id);
    setPathogenEnabled((prev) => ({ ...prev, [id]: true }));
    setScenario((prev) => applyPathogenToScenario(prev, pathogen));
    const next = seek(clockRef.current, 0, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
  }, []);

  const handleDesktopSelect = useCallback((panel: DesktopPanel) => {
    unfoldPanel("slideout");
    setDesktopSlideout(panel);
  }, []);

  const focusCity = useCallback((id: string) => {
    setSelectedCityId(id);
    mapHandleRef.current?.flyToCity(id);
  }, []);

  const clearCity = useCallback(() => {
    setSelectedCityId(null);
    mapHandleRef.current?.clearCityFocus();
  }, []);

  const runStressDrill = useCallback(() => {
    const pathogen = getPathogen(activePathogenId) ?? getPathogen(DEFAULT_PATHOGEN_ID)!;
    const surge = applyPathogenToScenario(demoHospitalSurge(), pathogen);
    setScenario(surge);
    setLayers((prev) => ({
      ...prev,
      incidence: true,
      hospitals: true,
      cities: true,
      mobility: true,
    }));
    setSelectedRegionId("nyc");
    setSelectedHospitalId(null);
    setDesktopSlideout("map");
    // Day 0, paused, at the drill's faster speed; the briefing's "Begin scenario" starts it.
    const next = setScale(
      setPlaying(seek(clockRef.current, 0, performance.now()), false, performance.now()),
      86400,
    );
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: 86400, playing: false });
    setBriefing({ open: true, mode: "start", wasPlaying: false });
    // Fly after a tick so the map handle is ready; the scenario effect redraws the data.
    requestAnimationFrame(() => focusCity("city_nyc"));
  }, [activePathogenId, focusCity]);

  const activePathogen = getPathogen(activePathogenId);

  // The briefing is generated from the scenario's data file and the disease in force.
  const briefingDoc = useMemo(() => buildBriefing(scenario, activePathogen), [scenario, activePathogen]);
  const commandMeta = scenarioById(scenario.id);
  const commandDoc = useMemo(() => {
    if (!briefing.open || !commandMeta) return null;
    return commandBriefingDoc(commandMeta, scenario.policy, hudClock.simTimeSec / 86400, briefing.mode === "review");
  }, [briefing.open, briefing.mode, commandMeta, scenario.policy, hudClock.simTimeSec]);
  // Live scorecard, worked out once when a briefing is reopened (the clock is paused then).
  const briefingCard = useMemo(
    () => (briefing.open && briefing.mode === "review" ? scorecard(scenario, hudClock.simTimeSec) : null),
    [briefing.open, briefing.mode, scenario, hudClock.simTimeSec],
  );

  const onBeginScenario = useCallback(() => {
    const next = setPlaying(clockRef.current, true, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: true });
    setBriefing((b) => ({ ...b, open: false }));
  }, []);

  /** Top-bar Briefing button: pause where we are, show the briefing, resume on close. */
  const openBriefing = useCallback(() => {
    if (briefing.open) return;
    const now = performance.now();
    const wasPlaying = clockRef.current.playing;
    const next = wasPlaying ? setPlaying(advance(clockRef.current, now), false, now) : clockRef.current;
    clockRef.current = next;
    setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: false });
    setBriefing({ open: true, mode: "review", wasPlaying });
  }, [briefing.open]);

  const closeBriefing = useCallback(() => {
    if (!briefing.open) return;
    if (briefing.wasPlaying) {
      const next = setPlaying(clockRef.current, true, performance.now());
      clockRef.current = next;
      setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: true });
    }
    setBriefing((b) => ({ ...b, open: false }));
  }, [briefing.open, briefing.wasPlaying]);

  // While the briefing is up it owns the keyboard (the map's shortcuts stand down).
  useEffect(() => {
    if (!briefing.open) return;
    document.body.dataset.modal = "briefing";
    return () => {
      delete document.body.dataset.modal;
    };
  }, [briefing.open]);

  const whoContext = getWhoContext(activePathogen?.whoContextId);
  const snap = snapshotAt(scenario, hudClock.simTimeSec);
  const dayLabel = `T+ ${formatSimTime(hudClock.simTimeSec)} · ${activePathogen?.name ?? scenario.name}`;

  const selectedCity = selectedCityId ? getMajorCity(selectedCityId) : undefined;
  const cityMetrics = selectedCity
    ? computeCityMetrics(selectedCity, scenario, snap, activePathogen)
    : null;

  const slideoutTab = desktopSlideout && desktopSlideout !== "layers" ? desktopSlideout : null;

  const regionRows =
    slideoutTab !== "regions"
      ? []
      : scenario.regions
          .map((meta) => {
            const st = snap.regions.find((r) => r.regionId === meta.id);
            return {
              id: meta.id,
              name: meta.name,
              country: meta.country,
              infectious: st?.I ?? 0,
              hospitalized: st?.hospitalized ?? 0,
              deaths: st?.deaths ?? 0,
              incidence: st?.incidence ?? 0,
              lng: meta.position.lng,
              lat: meta.position.lat,
            };
          })
          .sort((a, b) => b.infectious - a.infectious);

  const hospitalRows =
    slideoutTab !== "hospitals"
      ? []
      : scenario.hospitals
          .map((h) => {
            const st = snap.hospitals.find((x) => x.hospitalId === h.id);
            const stress = st?.stress ?? 0;
            return {
              id: h.id,
              name: h.name,
              regionId: h.regionId,
              beds: h.beds,
              occupied: st?.occupiedBeds ?? 0,
              icuOccupied: st?.occupiedIcu ?? 0,
              icuBeds: h.icuBeds,
              stress,
              lng: h.position.lng,
              lat: h.position.lat,
            };
          })
          .sort((a, b) => b.stress - a.stress);

  const flyTo = useCallback((lng: number, lat: number, zoom?: number) => {
    mapHandleRef.current?.flyToRegion(lng, lat, zoom);
  }, []);

  // Brief, self-clearing message (for example "no active outbreak yet"). Rare, so plain state.
  const showNotice = useCallback((text: string) => {
    toasts.push({ message: text });
  }, [toasts]);

  /** Ranked on demand (button or F key). Never computed per frame. */
  const getHotspots = useCallback(
    (): Hotspot[] => rankHotspots(scenarioRef.current, clockRef.current.simTimeSec),
    []
  );

  const onMapRegionPick = useCallback(
    (id: string) => {
      setSelectedRegionId(id);
      setDesktopSlideout("regions");
      const r = scenarioRef.current.regions.find((x) => x.id === id);
      if (r) flyTo(r.position.lng, r.position.lat);
    },
    [flyTo],
  );

  const onMapHospitalPick = useCallback(
    (id: string) => {
      setSelectedHospitalId(id);
      setDesktopSlideout("hospitals");
      const h = scenarioRef.current.hospitals.find((x) => x.id === id);
      if (h) flyTo(h.position.lng, h.position.lat, 9);
    },
    [flyTo],
  );

  const onHotspot = useCallback(
    (h: Hotspot) => {
      onMapRegionPick(h.id);
    },
    [onMapRegionPick],
  );

  /** Esc: drop every selection but leave open panels where they are. */
  const clearCountry = useCallback(() => {
    setCountryIso(null);
    mapHandleRef.current?.selectCountry(null);
  }, []);

  const closeBuilding = useCallback(() => {
    setBuilding(null);
    mapHandleRef.current?.clearBuilding();
  }, []);

  const flyToCountry = useCallback((c: CountryMeta) => {
    // Bigger countries need the camera further out: ~3.4 for Russia, ~5.4 for Portugal, ~7 for Malta.
    const zoom = Math.max(2.6, Math.min(7.4, 5.4 - 0.9 * Math.log10(Math.max(c.area, 100) / 1e5)));
    mapHandleRef.current?.flyToRegion(c.lng, c.lat, zoom);
  }, []);

  const onDeselect = useCallback(() => {
    setSelectedRegionId(null);
    setSelectedHospitalId(null);
    if (selectedCityIdRef.current) clearCity();
  }, [clearCity]);

  const toggleLayersRail = useCallback(() => setLayersRailOpen((v) => !v), []);
  const toggleSettings = useCallback(() => setSettingsOpen((v) => !v), []);
  const toggleHelp = useCallback(() => setHelpOpen((v) => !v), []);
  const closeHelp = useCallback(() => setHelpOpen(false), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  // The battlefield theme stays in front for the whole time infections are surging.
  useEffect(() => {
    const population = scenario.regions.reduce((sum, region) => sum + region.population, 0);
    setScorePressure(infectionShare(snap.totals.infectious, population), snap.day);
  }, [scenario, snap]);

  useEffect(() => toasts.subscribe(setToast), [toasts]);

  // Keyboard shortcuts for every main action (listed under "?"). The map keeps its own keys.
  useEffect(() => {
    const toggleSlideout = (p: DesktopPanel) => {
      unfoldPanel("slideout");
      setDesktopSlideout((prev) => (prev === p ? null : p));
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable))
        return;
      if (document.body.dataset.modal) return;
      switch (e.key) {
        case " ":
          e.preventDefault();
          onPlayToggle();
          return;
        case "m":
        case "M":
          if (e.shiftKey) void getSoundEngine().toggle();
          else switchMode(otherMode(consoleMode));
          return;
        case "ArrowLeft":
          if (consoleMode === "satellite") {
            e.preventDefault();
            setGibsDate((value) => shiftDate(value, -1));
          }
          return;
        case "ArrowRight":
          if (consoleMode === "satellite") {
            e.preventDefault();
            setGibsDate((value) => (value >= utcToday() ? value : shiftDate(value, 1)));
          }
          return;
        case "1":
        case "2":
        case "3":
        case "4":
        case "5":
          onScaleChange(SPEEDS[Number(e.key) - 1]!.value);
          return;
        case "[":
        case "]": {
          const i = SPEEDS.findIndex((s) => s.value === clockRef.current.scale);
          const j = Math.max(0, Math.min(SPEEDS.length - 1, i + (e.key === "]" ? 1 : -1)));
          onScaleChange(SPEEDS[j]!.value);
          return;
        }
        case "b":
        case "B":
          openBriefing();
          return;
        case "s":
        case "S":
          toggleSlideout("scenarios");
          return;
        case "l":
        case "L":
          setLayersRailOpen((v) => !v);
          return;
        case "v":
        case "V":
          toggleSlideout("map");
          return;
        case "r":
        case "R":
          toggleSlideout("regions");
          return;
        case "k":
        case "K":
          toggleSlideout("hospitals");
          return;
        case "p":
        case "P":
          toggleSlideout("policy");
          return;
        case ",":
          setSettingsOpen((v) => !v);
          return;
        case "c":
        case "C":
          setPref("palette", getPrefs().palette === "cb" ? "standard" : "cb");
          return;
        case "t":
        case "T":
          setPref("telemetry", !getPrefs().telemetry);
          return;
        case "?":
          setHelpOpen((v) => !v);
          return;
        default:
      }
    };
    // After a mouse click, hand the keyboard back to the shortcuts (Space must not re-press a button).
    const onClick = (e: MouseEvent) => {
      if (e.detail === 0) return;
      const el = (e.target as HTMLElement | null)?.closest("button");
      if (el && !el.closest("[role=dialog]")) el.blur();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [onPlayToggle, onScaleChange, openBriefing, switchMode, consoleMode]);

  useEffect(() => {
    if (consoleMode !== "satellite" || gibsCatalog) return;
    let stop = false;
    void fetch("/api/gibs/catalog", { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as GibsCatalog & { error?: string };
        if (!response.ok) throw new Error(body.error ?? "The imagery catalogue is unavailable.");
        if (stop) return;
        setGibsCatalog(body);
        setGibsError(null);
        const first = body.layers.find((layer) => layer.role === "viirs") ?? body.layers[0];
        if (first) setGibsRole(first.role);
        if (body.radar?.date) {
          setRadarPicture(false);
          setGibsDate(body.radar.date);
        }
        else if (first && first.date !== "default") setGibsDate(first.date);
      })
      .catch((error: unknown) => {
        if (!stop) setGibsError(error instanceof Error ? error.message : "The imagery catalogue is unavailable.");
      });
    return () => {
      stop = true;
    };
  }, [consoleMode, gibsCatalog]);

  useEffect(() => {
    if (consoleMode !== "satellite") return;
    const timer = window.setInterval(() => {
      if (takeStaleFlag()) {
        setGibsCached(true);
        setGibsWarning("Cached imagery. The provider did not return a fresh tile.");
      }
      if (takeRadarPictureCount() > 0) setRadarPicture(true);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [consoleMode, gibsDate, waterLayer]);

  return (
    <main
      data-viewport={viewportLayout(phone, tablet)}
      className={`bastion-console relative h-[100dvh] w-screen overflow-hidden bg-[#04060a] ${modeFade ? "is-mode-fade" : ""} ${camera?.view.band === "GLOBE" ? "is-globe" : ""} ${phone && (desktopSlideout || layersRailOpen || phoneAux) ? "phone-sheet-open" : ""}`}
      data-phone-sheet={
        phone
          ? phoneAux ?? (layersRailOpen ? "layers" : desktopSlideout ?? "")
          : ""
      }
      data-console-mode={consoleMode}
      data-ui-profile={consoleMode === "satellite" ? "hyperion" : "simulation"}
      data-selected-region={selectedRegionId ?? ""}
      data-selected-city={selectedCityId ?? ""}
      data-sim-day={String(Math.floor(hudClock.simTimeSec / 86400))}
      data-camera-lng={camera ? camera.view.lng.toFixed(5) : ""}
      data-camera-lat={camera ? camera.view.lat.toFixed(5) : ""}
      data-camera-alt={camera ? String(Math.round(camera.view.altitude)) : ""}
    >
      <div className="absolute inset-0">
        <PreparednessMap
          viewMode={viewMode}
          layers={layers}
          focusedCityId={selectedCityId}
          selectedRegionId={selectedRegionId}
          selectedHospitalId={selectedHospitalId}
          handleRef={mapHandleRef}
          onReady={pushSnapshot}
          onCamera={setCamera}
          onRegionPick={onMapRegionPick}
          onHospitalPick={onMapHospitalPick}
          onCityPick={focusCity}
          onDeselect={onDeselect}
          onHotspot={onHotspot}
          onNotice={showNotice}
          onCountryPick={setCountryIso}
          onBuildingPick={(b) => {
            setBuilding(b);
            if (b) setPerson(null);
          }}
          onPersonPick={(p) => {
            setPerson(p);
            if (p) setBuilding(null);
          }}
          getHotspots={getHotspots}
          imagery={gibsImagery}
          satellite={consoleMode === "satellite"}
          hyperionLayers={hyperionLayers}
          compareDate={consoleMode === "satellite" ? compareDate : null}
          compareSplit={compareSplit}
        />
      </div>

      <AskMap camera={camera} scenario={scenario} snap={snap} />
      {consoleMode !== "satellite" && (
      <div className="sim-only">
        {(!phone || phoneAux === "people") && <PeoplePanel />}
      </div>
      )}
      {consoleMode === "satellite" && (!phone || phoneAux === "people") && <HyperionShips vessels={vessels} phone={phone} />}

      <ConsoleChrome
        left={
          <>
            <MissionBar
              scenarioName={briefingDoc?.codename ?? scenario.name}
              simTimeSec={hudClock.simTimeSec}
              satellite={consoleMode === "satellite"}
            />
            <ModeSwitch mode={consoleMode} onChange={switchMode} />
          </>
        }
        center={
          <GoToSearch
            camera={camera}
            scenario={scenario}
            onPickCity={focusCity}
            onPickRegion={onMapRegionPick}
            maritimePlaces={consoleMode === "satellite" ? PLACES : undefined}
            onPickMaritime={
              consoleMode === "satellite"
                ? (place: HyperionPlace) => {
                    setHyperionPlaceId(place.id);
                    mapHandleRef.current?.flyToRegion(place.lon, place.lat, place.zoom);
                  }
                : undefined
            }
          />
        }
        right={
          <>
          <MusicToggle compact />
          <PanelTabs
            active={desktopSlideout}
            onSelect={handleDesktopSelect}
            layersVisible={layersRailOpen}
            onToggleLayersRail={toggleLayersRail}
            onBriefing={openBriefing}
            briefingOpen={briefing.open}
            onSettings={toggleSettings}
            settingsOpen={settingsOpen}
            onHelp={toggleHelp}
            helpOpen={helpOpen}
            satellite={consoleMode === "satellite"}
          />
          </>
        }
      />

      {consoleMode !== "satellite" && (
      <SatelliteShell
        regionLabel={
          scenario.regions.find((region) => region.id === selectedRegionId)?.name ?? "Illustrative region"
        }
        band={camera?.view.band ?? "GLOBE"}
        catalog={gibsCatalog}
        catalogError={gibsError}
        waterLayer={waterLayer}
        date={gibsDate}
        radarDate={gibsCatalog?.radar?.date ?? null}
        radarPicture={radarPicture}
        zoom={camera?.view.zoom ?? 0}
        flat={viewMode === "2d"}
        warning={gibsWarning}
        cached={gibsCached}
        project={(lng, lat) => mapHandleRef.current?.project(lng, lat) ?? null}
        onWaterLayer={(layer) => {
          setRadarPicture(false);
          setWaterLayer(layer);
        }}
        onDate={(next) => {
          setRadarPicture(false);
          setGibsDate(next);
        }}
      />
      )}

      {phone && consoleMode === "satellite" && (
        <nav className="phone-dock" aria-label="Console tools">
          <button type="button" onClick={() => { setPhoneAux(null); setDesktopSlideout(null); toggleLayersRail(); }}>Layers</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "people" ? null : "people")); }}>Ships</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "legend" ? null : "legend")); }}>Legend</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "pathogens" ? null : "pathogens")); }}>Vessels</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "map" ? null : "map"); }}>View</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "regions" ? null : "regions"); }}>Chokepoints</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "hospitals" ? null : "hospitals"); }}>Ports</button>
        </nav>
      )}

      {phone && consoleMode === "simulation" && (
        <nav className="phone-dock" aria-label="Console tools">
          <button type="button" onClick={() => { setPhoneAux(null); setDesktopSlideout(null); toggleLayersRail(); }}>Layers</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "people" ? null : "people")); }}>People</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "legend" ? null : "legend")); }}>Legend</button>
          <button type="button" onClick={() => { setLayersRailOpen(false); setDesktopSlideout(null); setPhoneAux((value) => (value === "pathogens" ? null : "pathogens")); }}>Pathogens</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "map" ? null : "map"); }}>View</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "regions" ? null : "regions"); }}>Regions</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "hospitals" ? null : "hospitals"); }}>Hospitals</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "policy" ? null : "policy"); }}>Policy</button>
          <button type="button" onClick={() => { setPhoneAux(null); setLayersRailOpen(false); handleDesktopSelect(desktopSlideout === "scenarios" ? null : "scenarios"); }}>Scenarios</button>
        </nav>
      )}

      {phone && consoleMode === "satellite" && phoneAux === "pathogens" && (
        <HoloPanel
          id="hyperion-vessels-phone"
          title="Vessels"
          badge={`${vessels.length} ships`}
          width={270}
          summonKey="phone-vessels"
          defaultPos={() => ({ x: 10, y: 270 })}
        >
          <HyperionVessels vessels={vessels} />
        </HoloPanel>
      )}
      {phone && consoleMode === "satellite" && phoneAux === "legend" && <HyperionLegendPanel phone />}

      {phone && consoleMode !== "satellite" && phoneAux === "pathogens" && (
        <div className="sim-only">
          <HoloPanel
            id="pathogens"
            title="Pathogens"
            badge="SEIR drill"
            width={270}
            summonKey="phone-pathogens"
            defaultPos={() => ({ x: 10, y: 270 })}
          >
            <PathogenTable
              enabled={pathogenEnabled}
              activeId={activePathogenId}
              onToggle={togglePathogen}
              onSetActive={setActivePathogen}
              visible
            />
          </HoloPanel>
        </div>
      )}

      {layersRailOpen && consoleMode === "satellite" && (
        <>
          <HoloPanel
            id="hyperion-layers"
            title="Map layers"
            kind="chrome"
            width={270}
            summonKey={phone ? "phone-layers" : undefined}
            defaultPos={() => ({ x: 10, y: 54 })}
          >
            <HyperionLayers
              layers={hyperionLayers}
              onToggle={(id: HyperionLayerId) =>
                setHyperionLayers((current) => ({ ...current, [id]: !current[id] }))
              }
            />
          </HoloPanel>
          {!phone && (
            <HoloPanel
              id="hyperion-vessels"
              title="Vessels"
              badge={`${vessels.length} ships`}
              width={270}
              defaultCollapsed
              defaultPos={() => ({ x: 10, y: 270 })}
              maxBody={(_vw, vh) => vh - 270 - 30 - 230}
            >
              <HyperionVessels vessels={vessels} />
            </HoloPanel>
          )}
        </>
      )}

      {layersRailOpen && consoleMode !== "satellite" && (
        <div className="sim-only">
          <HoloPanel
            id="layers"
            title="Map layers"
            kind="chrome"
            width={270}
            summonKey={phone ? "phone-layers" : undefined}
            defaultPos={() => ({ x: 10, y: 54 })}
          >
            <LayerRail layers={layers} onToggle={toggleLayer} visible />
          </HoloPanel>
          {!phone && (
          <HoloPanel
            id="pathogens"
            title="Pathogens"
            badge="SEIR drill"
            width={270}
            defaultCollapsed
            defaultPos={() => ({ x: 10, y: 270 })}
            maxBody={(_vw, vh) => vh - 270 - 30 - 230}
          >
            <PathogenTable
              enabled={pathogenEnabled}
              activeId={activePathogenId}
              onToggle={togglePathogen}
              onSetActive={setActivePathogen}
              visible
            />
          </HoloPanel>
          )}
        </div>
      )}

      {consoleMode !== "satellite" && (
      <div className="sim-only">
        {(!phone || phoneAux === "legend") && <Legend camera={camera} />}
      </div>
      )}
      {consoleMode === "satellite" && !phone && <HyperionLegendPanel />}
      <NavWidget camera={camera} mode={viewMode} onModeChange={setViewMode} />
      <MiniMap camera={camera} />
      {prefs.telemetry && (
        <TelemetryBar
          camera={camera}
          mode={viewMode}
          simTimeSec={hudClock.simTimeSec}
          playing={hudClock.playing}
          title={briefingDoc?.codename ?? scenario.name}
          totalDays={scenario.briefing?.durationDays ?? 0}
          stress={snap.hospitals.map((h) => h.stress)}
        />
      )}
      {toast && (
        <div className="ix-toast" role="status">
          <span>{toast.message}</span>
          {toast.actionLabel && (
            <button type="button" onClick={() => toasts.act()}>
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}
      {!briefing.open && consoleMode !== "satellite" && (
        <NowBar
          name={briefingDoc?.codename ?? scenario.name}
          clock={formatSimTime(hudClock.simTimeSec)}
          playing={hudClock.playing}
          scale={hudClock.scale}
          speeds={SPEEDS}
          onPlay={onPlayToggle}
          onScale={onScaleChange}
          onStep={onStep}
        />
      )}

      {cityMetrics && consoleMode !== "satellite" && (
        <div className="sim-only">
        <HoloPanel
          id="city-dock"
          title="City focus"
          kind="work"
          summonKey={selectedCityId ?? "city"}
          width={280}
          onClose={clearCity}
          closeLabel="Close city panel"
          maxBody={() => 220}
          defaultPos={(vw) => ({ x: Math.max(16, vw - 280 - 108), y: 56 })}
        >
          <CityDetailPanel
            metrics={cityMetrics}
            onClose={clearCity}
            onRefocus={() => focusCity(cityMetrics.cityId)}
            shifted={false}
          />
        </HoloPanel>
        </div>
      )}

      {consoleMode !== "satellite" && (
      <div className="sim-only">
      {countryIso && <CountryCard iso={countryIso} onClose={clearCountry} onFly={flyToCountry} />}
      {building && <BuildingCard b={building} onClose={closeBuilding} />}
      {person && (
        <PersonCard
          p={person}
          onClose={() => setPerson(null)}
          onFollow={(id) => mapHandleRef.current?.followPerson(id)}
        />
      )}
      </div>
      )}

      {settingsOpen && <SettingsPanel onClose={closeSettings} />}
      {helpOpen && <ShortcutsOverlay onClose={closeHelp} />}

      {slideoutTab && consoleMode === "satellite" && slideoutTab !== "scenarios" && (
        <HoloPanel
          key={`hyperion-${slideoutTab}`}
          id="hyperion-slideout"
          title={
            slideoutTab === "map"
              ? "View"
              : slideoutTab === "regions"
                ? "Chokepoints"
                : slideoutTab === "hospitals"
                  ? "Ports"
                  : "Vessels"
          }
          kind="work"
          summonKey={slideoutTab}
          width={320}
          onClose={() => setDesktopSlideout(null)}
          defaultPos={(vw) => ({ x: vw - 320 - 92, y: 84 })}
        >
          <div className="osiris-slideout-body">
            {slideoutTab === "policy" ? (
              <HyperionVessels vessels={vessels} />
            ) : (
              <HyperionPlaces
                places={slideoutTab === "hospitals" ? PORTS : slideoutTab === "regions" ? CHOKEPOINTS : PLACES}
                activeId={hyperionPlaceId}
                onPick={(place) => {
                  setHyperionPlaceId(place.id);
                  mapHandleRef.current?.flyToRegion(place.lon, place.lat, place.zoom);
                }}
              />
            )}
          </div>
        </HoloPanel>
      )}

      {slideoutTab && consoleMode !== "satellite" && (
        <div className="sim-only">
        <HoloPanel
          key={slideoutTab}
          id="slideout"
          title={PANEL_TITLES[slideoutTab]}
          kind="work"
          summonKey={slideoutTab}
          width={320}
          onClose={() => setDesktopSlideout(null)}
          defaultPos={(vw) => ({ x: vw - 320 - 92, y: 84 })}
        >
          <div className="osiris-slideout-body">
            {slideoutTab === "map" && (
              <div className="osiris-map-panel">
                <TimeControl
                  playing={hudClock.playing}
                  onPlayToggle={onPlayToggle}
                  scale={hudClock.scale}
                  onScaleChange={onScaleChange}
                  simTimeSec={hudClock.simTimeSec}
                  onReset={onReset}
                  onStressDrill={runStressDrill}
                />
                <div className="osiris-map-panel-section bastion-focus-cities">
                  <div className="osiris-map-panel-label">Focus city</div>
                  <p className="bastion-focus-cities-hint">
                    Come down over the whole city. People turn red when they catch it.
                  </p>
                  <input
                    className="bastion-city-search"
                    type="search"
                    value={cityQuery}
                    placeholder="Find a city"
                    aria-label="Find a city"
                    onChange={(e) => setCityQuery(e.target.value)}
                  />
                  <ul className="bastion-focus-city-list">
                    {MAJOR_CITIES.filter((c) => {
                      const q = cityQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        c.name.toLowerCase().includes(q) ||
                        c.country.toLowerCase().includes(q) ||
                        c.countryCode.toLowerCase().includes(q)
                      );
                    })
                      .slice()
                      .sort((a, b) => a.name.localeCompare(b.name))
                      .map((c) => {
                      const on = selectedCityId === c.id;
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            className={`osiris-layer-row w-full text-left ${on ? "osiris-layer-row-on" : ""}`}
                            onClick={() => focusCity(c.id)}
                          >
                            <span className="osiris-layer-glyph" style={{ color: "#14b8a6" }}>
                              ●
                            </span>
                            <span className="osiris-layer-copy">
                              <span className="osiris-layer-name">
                                {c.name}
                                <span className="ml-1 text-[var(--accent-dim)]">
                                  · {c.countryCode}
                                </span>
                              </span>
                              <span className="osiris-layer-hint">
                                {formatCityPop(c.population)} pop · mobility{" "}
                                {Math.round(c.mobilityIndex * 100)}%
                                {c.scenarioRegionId ? " · drill-linked" : ""}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                {whoContext && (
                  <div className="osiris-map-panel-section bastion-who-blurb">
                    <div className="osiris-map-panel-label">WHO context</div>
                    <p className="bastion-who-summary">{whoContext.summary}</p>
                    <ul className="bastion-who-stats">
                      {whoContext.stats.map((s) => (
                        <li key={s.label}>
                          <span>{s.label}</span>
                          <strong>{s.value}</strong>
                        </li>
                      ))}
                    </ul>
                    <p className="bastion-who-attr">{WHO_ATTRIBUTION}</p>
                  </div>
                )}
              </div>
            )}

            {slideoutTab === "regions" && (
              <ul className="flex flex-col gap-1">
                {regionRows.map((r) => {
                  const on = selectedRegionId === r.id;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        className={`osiris-layer-row w-full text-left ${on ? "osiris-layer-row-on" : ""}`}
                        onClick={() => {
                          setSelectedRegionId(r.id);
                          flyTo(r.lng, r.lat);
                        }}
                      >
                        <span className="osiris-layer-glyph" style={{ color: "#eab308" }}>
                          ●
                        </span>
                        <span className="osiris-layer-copy">
                          <span className="osiris-layer-name">
                            {r.name}
                            <span className="ml-1 text-[var(--accent-dim)]">· {r.country}</span>
                          </span>
                          <span className="osiris-layer-hint">
                            {Math.round(r.infectious).toLocaleString()} infectious ·{" "}
                            {Math.round(r.hospitalized).toLocaleString()} hosp ·{" "}
                            {Math.round(r.deaths).toLocaleString()} deaths
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {slideoutTab === "hospitals" && (
              <ul className="flex flex-col gap-1">
                {hospitalRows.map((h) => {
                  const on = selectedHospitalId === h.id;
                  const pct = Math.round(h.stress * 100);
                  const color = pct >= 85 ? "#f87171" : pct >= 60 ? "#fbbf24" : "#5eead4";
                  return (
                    <li key={h.id}>
                      <button
                        type="button"
                        className={`osiris-layer-row w-full text-left ${on ? "osiris-layer-row-on" : ""}`}
                        onClick={() => {
                          setSelectedHospitalId(h.id);
                          flyTo(h.lng, h.lat);
                        }}
                      >
                        <span className="osiris-layer-glyph" style={{ color }}>
                          ●
                        </span>
                        <span className="osiris-layer-copy">
                          <span className="osiris-layer-name">{h.name}</span>
                          <span className="osiris-layer-hint">
                            {h.occupied}/{h.beds} beds · {h.icuOccupied}/{h.icuBeds} ICU · {pct}%
                            stress
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
                <li className="bastion-hospital-footnote">
                  Map also shows a clustered global hospital sample (~3.8k points). Drill stress
                  markers above are scenario campuses only — not a complete Earth inventory.
                </li>
              </ul>
            )}

            {slideoutTab === "policy" && (
              <PolicyPanel scenario={scenario} onPolicyChange={onPolicyChange} />
            )}

            {slideoutTab === "scenarios" && <ScenarioPicker embedded onPick={handlePickScenario} />}
          </div>
        </HoloPanel>
        </div>
      )}

      <ConsoleStatusBar
        infectious={snap.totals.infectious}
        hospitalized={snap.totals.hospitalized}
        deaths={snap.totals.deaths}
        dayLabel={consoleMode === "satellite" ? "Ships and ports" : dayLabel}
        statusLabel={consoleMode === "satellite" ? "Near-live" : "LIVE"}
        metrics={
          consoleMode === "satellite"
            ? [`${vessels.length} ships`, `${PORTS.length} ports`, `${CHOKEPOINTS.length} chokepoints`]
            : undefined
        }
      />

      {briefing.open && consoleMode !== "satellite" && commandMeta && commandDoc && (
        <CommandBriefing
          meta={commandMeta}
          doc={commandDoc}
          mode={briefing.mode}
          wasPlaying={briefing.wasPlaying}
          onBegin={onBeginScenario}
          onClose={closeBriefing}
        />
      )}
      {briefing.open && consoleMode !== "satellite" && !commandMeta && briefingDoc && (
        <BriefingOverlay
          doc={briefingDoc}
          mode={briefing.mode}
          card={briefingCard}
          wasPlaying={briefing.wasPlaying}
          onBegin={onBeginScenario}
          onClose={closeBriefing}
        />
      )}
    </main>
  );
}
