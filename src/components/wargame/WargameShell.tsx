"use client";

/**
 * WargameShell — operational picture orchestrator for the ICBM Nuclear Wargame.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { WargameMapHandle } from "./WargameMap";
import TimeControl from "./TimeControl";
import LauncherPanel from "./LauncherPanel";
import MissilePanel from "./MissilePanel";
import StatusBar from "./StatusBar";
import ScenarioPicker from "./ScenarioPicker";
import ViewModeToggle, { type MapViewMode } from "./ViewModeToggle";

import {
  advance,
  createClock,
  seek,
  setPlaying,
  setScale,
  type ClockState,
} from "@/lib/wargame/sim-clock";
import { MISSILE_TYPES_BY_ID } from "@/lib/wargame/arsenals";
import { LAUNCHERS_BY_ID } from "@/lib/wargame/launchers";
import { blankScenario, demoCrossPolarShowcase, withLaunch } from "@/lib/wargame/scenarios";
import { buildMissile } from "@/lib/wargame/trajectory";
import { snapshotAt } from "@/lib/wargame/world-state";
import type { LatLng, Scenario, TimeScale } from "@/lib/wargame/types";

const WargameMap = dynamic(() => import("./WargameMap"), { ssr: false });

type HudClock = {
  simTimeSec: number;
  scale: TimeScale;
  playing: boolean;
};

const INITIAL_HUD_CLOCK: HudClock = {
  simTimeSec: 0,
  scale: 60,
  playing: true,
};

export default function WargameShell() {
  const [scenario, setScenario] = useState<Scenario>(() => demoCrossPolarShowcase());
  const clockRef = useRef<ClockState>(createClock({ playing: true, scale: 60 }));
  const [hudClock, setHudClock] = useState<HudClock>(INITIAL_HUD_CLOCK);
  const [viewMode, setViewMode] = useState<MapViewMode>("3d");

  const [selectedLauncherId, setSelectedLauncherId] = useState<string | null>(null);
  const [aimPoint, setAimPoint] = useState<LatLng | null>(null);
  const [selectedMissileId, setSelectedMissileId] = useState<string | null>(null);
  const [scenarioPickerOpen, setScenarioPickerOpen] = useState(false);

  const mapHandleRef = useRef<WargameMapHandle | null>(null);
  const scenarioRef = useRef(scenario);
  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    let raf = 0;
    let mounted = true;
    let lastHudPushMs = 0;

    const frame = (nowMs: number) => {
      if (!mounted) return;
      const advanced = advance(clockRef.current, nowMs);
      clockRef.current = advanced;

      const snap = snapshotAt(scenarioRef.current, advanced.simTimeSec);
      mapHandleRef.current?.renderSnapshot(scenarioRef.current, snap);

      if (nowMs - lastHudPushMs > 240) {
        lastHudPushMs = nowMs;
        setHudClock({
          simTimeSec: advanced.simTimeSec,
          scale: advanced.scale,
          playing: advanced.playing,
        });
      }

      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      mounted = false;
      cancelAnimationFrame(raf);
    };
  }, []);

  const onPlayToggle = useCallback(() => {
    const now = performance.now();
    const next = setPlaying(clockRef.current, !clockRef.current.playing, now);
    clockRef.current = next;
    setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: next.playing });
  }, []);

  const onScaleChange = useCallback((s: TimeScale) => {
    const next = setScale(clockRef.current, s);
    clockRef.current = next;
    setHudClock({ simTimeSec: next.simTimeSec, scale: next.scale, playing: next.playing });
  }, []);

  const onReset = useCallback(() => {
    const next = seek(clockRef.current, 0, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
  }, []);

  const handleLauncherPick = useCallback((id: string) => {
    setSelectedLauncherId(id);
    setSelectedMissileId(null);
    mapHandleRef.current?.flyToLauncher(id);
  }, []);

  const handleMissilePick = useCallback((id: string) => {
    setSelectedMissileId(id);
    setSelectedLauncherId(null);
  }, []);

  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      if (selectedLauncherId) {
        setAimPoint({ lat, lng });
      } else {
        setSelectedMissileId(null);
      }
    },
    [selectedLauncherId]
  );

  const handleFire = useCallback(
    (launcherId: string, missileTypeId: string) => {
      const launcher = LAUNCHERS_BY_ID[launcherId];
      const type = MISSILE_TYPES_BY_ID[missileTypeId];
      if (!launcher || !type || !aimPoint) return;
      const launchTime = clockRef.current.simTimeSec + 2;
      const missile = buildMissile({
        id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        launcherId,
        origin: launcher.position,
        target: aimPoint,
        launchTime,
      });
      setScenario((prev) => withLaunch(prev, missile));
      setAimPoint(null);
    },
    [aimPoint]
  );

  const handlePickScenario = useCallback((s: Scenario) => {
    setScenario(s);
    setSelectedLauncherId(null);
    setSelectedMissileId(null);
    setAimPoint(null);
    const next = seek(clockRef.current, 0, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
  }, []);

  const handleNewSandbox = useCallback(() => {
    handlePickScenario(blankScenario());
  }, [handlePickScenario]);

  const snapshotForHud = snapshotAt(scenario, hudClock.simTimeSec);

  return (
    <main className="wg-root">
      <div className="wg-map-wrap">
        <WargameMap
          viewMode={viewMode}
          onLauncherPick={handleLauncherPick}
          onMissilePick={handleMissilePick}
          onMapClick={handleMapClick}
          handleRef={mapHandleRef}
        />
      </div>

      <header className="wg-header">
        <div className="wg-brand">
          <span className="wg-brand-name">STELLAR</span>
          <span className="wg-brand-tag">Strategic Forces Simulator</span>
        </div>
        <div className="wg-header-right">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button type="button" className="wg-btn wg-btn-ghost" onClick={handleNewSandbox}>
            New scenario
          </button>
        </div>
      </header>

      <div className="wg-time-slot">
        <TimeControl
          playing={hudClock.playing}
          onPlayToggle={onPlayToggle}
          scale={hudClock.scale}
          onScaleChange={onScaleChange}
          simTimeSec={hudClock.simTimeSec}
          onReset={onReset}
        />
      </div>

      <aside className="wg-side-slot">
        {selectedLauncherId && (
          <LauncherPanel
            launcherId={selectedLauncherId}
            target={aimPoint}
            onFire={handleFire}
            onClose={() => {
              setSelectedLauncherId(null);
              setAimPoint(null);
            }}
          />
        )}
        {selectedMissileId && (
          <MissilePanel
            missileId={selectedMissileId}
            scenario={scenario}
            simTimeSec={hudClock.simTimeSec}
            onClose={() => setSelectedMissileId(null)}
          />
        )}
        {!selectedLauncherId && !selectedMissileId && (
          <div className="wg-panel wg-panel-brief">
            <div className="wg-panel-brief-kicker">Briefing</div>
            <p className="wg-panel-brief-body">
              Select a launcher to designate an aim point. Trajectories use open-source
              performance envelopes. Projection: {viewMode === "3d" ? "globe" : "chart"}.
            </p>
            <div className="wg-panel-brief-legend" aria-label="Force colors">
              <span><i style={{ background: "#2563eb" }} />USA</span>
              <span><i style={{ background: "#dc2626" }} />RUS</span>
              <span><i style={{ background: "#eab308" }} />CHN</span>
              <span><i style={{ background: "#be123c" }} />GBR</span>
              <span><i style={{ background: "#0ea5e9" }} />FRA</span>
              <span><i style={{ background: "#ea580c" }} />IND</span>
              <span><i style={{ background: "#15803d" }} />PAK</span>
              <span><i style={{ background: "#a21caf" }} />PRK</span>
              <span><i style={{ background: "#1d4ed8" }} />ISR</span>
            </div>
          </div>
        )}
      </aside>

      <StatusBar
        liveCount={snapshotForHud.liveMissiles.length}
        impactCount={snapshotForHud.impacts.length}
        scenarioName={scenario.name}
        onLoadScenario={() => setScenarioPickerOpen(true)}
      />

      <ScenarioPicker
        open={scenarioPickerOpen}
        onClose={() => setScenarioPickerOpen(false)}
        onPick={handlePickScenario}
      />
    </main>
  );
}
