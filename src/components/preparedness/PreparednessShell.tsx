"use client";

/**
 * PreparednessShell — Maritime C2 chrome + civilian pandemic preparedness domain.
 * Header · layer rail · pathogen table · tool strip · slideouts · status bar over full-bleed map.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PreparednessMapHandle } from "./PreparednessMap";
import ConsoleChrome from "./ConsoleChrome";
import ConsoleStatusBar from "./ConsoleStatusBar";
import LayerRail, { type LayerId } from "./LayerRail";
import PathogenTable from "./PathogenTable";
import ToolStrip, { type DesktopPanel } from "./ToolStrip";
import TimeControl from "./TimeControl";
import ScenarioPicker from "./ScenarioPicker";
import PolicyPanel from "./PolicyPanel";
import ViewModeToggle, { type MapViewMode } from "./ViewModeToggle";
import CityDetailPanel from "./CityDetailPanel";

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
import {
  applyPathogenToScenario,
  DEFAULT_PATHOGEN_ID,
  getPathogen,
  PATHOGENS,
} from "@/lib/preparedness/pathogens";
import { getWhoContext, WHO_ATTRIBUTION } from "@/lib/preparedness/who-context";
import { snapshotAt, withPolicy } from "@/lib/preparedness/world-state";
import { MAJOR_CITIES, getMajorCity } from "@/lib/preparedness/major-cities";
import { computeCityMetrics } from "@/lib/preparedness/map-features";
import type { PolicyLevers, Scenario, TimeScale } from "@/lib/preparedness/types";

const PreparednessMap = dynamic(() => import("./PreparednessMap"), {
  ssr: false,
});

type HudClock = { simTimeSec: number; scale: TimeScale; playing: boolean };

/** Readouts (time, totals) refresh at 4 Hz; the map itself is driven separately. */
const HUD_INTERVAL_MS = 250;

const PANEL_TITLES: Record<Exclude<DesktopPanel, "layers" | null>, string> = {
  map: "VIEW & TIME",
  regions: "REGIONS",
  hospitals: "HOSPITAL STRESS",
  policy: "POLICY LEVERS",
  scenarios: "SCENARIOS",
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

export default function PreparednessShell() {
  const [scenario, setScenario] = useState<Scenario>(() => {
    const base = demoImportationWave();
    const pathogen = getPathogen(DEFAULT_PATHOGEN_ID)!;
    return applyPathogenToScenario(base, pathogen);
  });
  const clockRef = useRef<ClockState>(createClock({ playing: true, scale: 21600 }));
  const [hudClock, setHudClock] = useState<HudClock>({
    simTimeSec: 0,
    scale: 21600,
    playing: true,
  });
  const [viewMode, setViewMode] = useState<MapViewMode>("3d");
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [selectedHospitalId, setSelectedHospitalId] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [layers, setLayers] = useState<Record<LayerId, boolean>>(DEFAULT_LAYERS);
  const [layersRailOpen, setLayersRailOpen] = useState(true);
  const [desktopSlideout, setDesktopSlideout] = useState<DesktopPanel>(null);
  const [activePathogenId, setActivePathogenId] = useState(DEFAULT_PATHOGEN_ID);
  const [pathogenEnabled, setPathogenEnabled] = useState<Record<string, boolean>>(initialEnabled);

  const mapHandleRef = useRef<PreparednessMapHandle | null>(null);
  const scenarioRef = useRef(scenario);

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
    const next = setPlaying(clockRef.current, !clockRef.current.playing, performance.now());
    clockRef.current = next;
    setHudClock({
      simTimeSec: next.simTimeSec,
      scale: next.scale,
      playing: next.playing,
    });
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
      const next = seek(clockRef.current, 0, performance.now());
      clockRef.current = next;
      setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
    },
    [activePathogenId],
  );

  const onPolicyChange = useCallback((p: Partial<PolicyLevers>) => {
    setScenario((prev) => withPolicy(prev, p));
  }, []);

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
    const next = setScale(
      setPlaying(seek(clockRef.current, 0, performance.now()), true, performance.now()),
      86400,
    );
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: 86400, playing: true });
    // Fly after a tick so the map handle is ready; the scenario effect redraws the data.
    requestAnimationFrame(() => focusCity("city_nyc"));
  }, [activePathogenId, focusCity]);

  const activePathogen = getPathogen(activePathogenId);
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

  const flyTo = useCallback((lng: number, lat: number) => {
    mapHandleRef.current?.flyToRegion(lng, lat);
  }, []);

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
      if (h) flyTo(h.position.lng, h.position.lat);
    },
    [flyTo],
  );

  const toggleLayersRail = useCallback(() => setLayersRailOpen((v) => !v), []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#04060a]">
      <div className="absolute inset-0">
        <PreparednessMap
          viewMode={viewMode}
          layers={layers}
          focusedCityId={selectedCityId}
          handleRef={mapHandleRef}
          onReady={pushSnapshot}
          onRegionPick={onMapRegionPick}
          onHospitalPick={onMapHospitalPick}
          onCityPick={focusCity}
        />
      </div>

      <ConsoleChrome />

      <div className="bastion-left-stack pointer-events-none">
        <LayerRail layers={layers} onToggle={toggleLayer} visible={layersRailOpen} />
        <PathogenTable
          enabled={pathogenEnabled}
          activeId={activePathogenId}
          onToggle={togglePathogen}
          onSetActive={setActivePathogen}
          visible={layersRailOpen}
        />
      </div>

      <ToolStrip
        active={desktopSlideout}
        onSelect={handleDesktopSelect}
        layersVisible={layersRailOpen}
        onToggleLayersRail={toggleLayersRail}
      />

      {cityMetrics && (
        <CityDetailPanel
          metrics={cityMetrics}
          onClose={clearCity}
          onRefocus={() => focusCity(cityMetrics.cityId)}
          shifted={Boolean(slideoutTab)}
        />
      )}

      {slideoutTab && (
        <aside
          className="osiris-slideout glass-panel pointer-events-auto"
          role="dialog"
          aria-label={PANEL_TITLES[slideoutTab]}
        >
          <header className="osiris-slideout-head">
            <h2>{PANEL_TITLES[slideoutTab]}</h2>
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
            {slideoutTab === "map" && (
              <div className="osiris-map-panel">
                <div className="osiris-map-panel-section">
                  <div className="osiris-map-panel-label">Projection</div>
                  <ViewModeToggle mode={viewMode} onChange={setViewMode} />
                </div>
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
                    Fly to street/city level · district mobility corridors
                  </p>
                  <ul className="bastion-focus-city-list">
                    {MAJOR_CITIES.map((c) => {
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
                                {Math.round(c.population / 1_000_000)}M pop · mobility{" "}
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
        </aside>
      )}

      <ConsoleStatusBar
        infectious={snap.totals.infectious}
        hospitalized={snap.totals.hospitalized}
        deaths={snap.totals.deaths}
        dayLabel={dayLabel}
      />
    </main>
  );
}
