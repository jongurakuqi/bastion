"use client";

/**
 * PreparednessShell — civilian pandemic preparedness operational picture.
 * UI/pattern inheritance from Maritime C2; domain is epidemic modeling only.
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PreparednessMapHandle } from "./PreparednessMap";
import TimeControl from "./TimeControl";
import StatusBar from "./StatusBar";
import ScenarioPicker from "./ScenarioPicker";
import PolicyPanel from "./PolicyPanel";
import ViewModeToggle, { type MapViewMode } from "./ViewModeToggle";

import {
  advance,
  createClock,
  seek,
  setPlaying,
  setScale,
  type ClockState,
} from "@/lib/preparedness/sim-clock";
import { demoImportationWave } from "@/lib/preparedness/scenarios";
import { snapshotAt, withPolicy } from "@/lib/preparedness/world-state";
import type { PolicyLevers, Scenario, TimeScale } from "@/lib/preparedness/types";

const PreparednessMap = dynamic(() => import("./PreparednessMap"), { ssr: false });

type HudClock = { simTimeSec: number; scale: TimeScale; playing: boolean };

export default function PreparednessShell() {
  const [scenario, setScenario] = useState<Scenario>(() => demoImportationWave());
  const clockRef = useRef<ClockState>(createClock({ playing: true, scale: 3600 }));
  const [hudClock, setHudClock] = useState<HudClock>({
    simTimeSec: 0,
    scale: 3600,
    playing: true,
  });
  const [viewMode, setViewMode] = useState<MapViewMode>("3d");
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const mapHandleRef = useRef<PreparednessMapHandle | null>(null);
  const scenarioRef = useRef(scenario);
  useEffect(() => {
    scenarioRef.current = scenario;
  }, [scenario]);

  useEffect(() => {
    let raf = 0;
    let mounted = true;
    let lastHud = 0;
    const frame = (nowMs: number) => {
      if (!mounted) return;
      const advanced = advance(clockRef.current, nowMs);
      clockRef.current = advanced;
      const snap = snapshotAt(scenarioRef.current, advanced.simTimeSec);
      mapHandleRef.current?.renderSnapshot(scenarioRef.current, snap);
      if (nowMs - lastHud > 240) {
        lastHud = nowMs;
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
    const next = setPlaying(clockRef.current, !clockRef.current.playing, performance.now());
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

  const handlePickScenario = useCallback((s: Scenario) => {
    setScenario(s);
    setSelectedRegionId(null);
    const next = seek(clockRef.current, 0, performance.now());
    clockRef.current = next;
    setHudClock({ simTimeSec: 0, scale: next.scale, playing: next.playing });
  }, []);

  const onPolicyChange = useCallback((p: Partial<PolicyLevers>) => {
    setScenario((prev) => withPolicy(prev, p));
  }, []);

  const snap = snapshotAt(scenario, hudClock.simTimeSec);
  const selectedRegion = selectedRegionId
    ? snap.regions.find((r) => r.regionId === selectedRegionId)
    : null;
  const selectedMeta = selectedRegionId
    ? scenario.regions.find((r) => r.id === selectedRegionId)
    : null;

  return (
    <main className="wg-root">
      <div className="wg-map-wrap">
        <PreparednessMap
          viewMode={viewMode}
          handleRef={mapHandleRef}
          onRegionPick={(id) => {
            setSelectedRegionId(id);
            const r = scenario.regions.find((x) => x.id === id);
            if (r) mapHandleRef.current?.flyToRegion(r.position.lng, r.position.lat);
          }}
        />
      </div>

      <header className="wg-header">
        <div className="wg-brand">
          <span className="wg-brand-name">STELLAR</span>
          <span className="wg-brand-tag">Pandemic Preparedness</span>
        </div>
        <div className="wg-header-right">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button type="button" className="wg-btn wg-btn-ghost" onClick={() => setPickerOpen(true)}>
            Scenarios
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
        <PolicyPanel scenario={scenario} onPolicyChange={onPolicyChange} />
        {selectedMeta && selectedRegion && (
          <div className="wg-panel" style={{ marginTop: 10 }}>
            <div className="wg-panel-brief-kicker">{selectedMeta.country}</div>
            <h2 className="wg-panel-name">{selectedMeta.name}</h2>
            <div className="wg-panel-grid">
              <div>
                <div className="wg-panel-label">Infectious</div>
                <div className="wg-panel-value">{Math.round(selectedRegion.I).toLocaleString()}</div>
              </div>
              <div>
                <div className="wg-panel-label">Hospitalized</div>
                <div className="wg-panel-value">
                  {Math.round(selectedRegion.hospitalized).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="wg-panel-label">Recovered</div>
                <div className="wg-panel-value">{Math.round(selectedRegion.R).toLocaleString()}</div>
              </div>
              <div>
                <div className="wg-panel-label">Deaths</div>
                <div className="wg-panel-value">{Math.round(selectedRegion.deaths).toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}
        {!selectedRegionId && (
          <div className="wg-panel wg-panel-brief" style={{ marginTop: 10 }}>
            <div className="wg-panel-brief-kicker">Briefing</div>
            <p className="wg-panel-brief-body">
              Civilian SEIR drill. Heat = regional incidence. Teal→amber→red hospitals show bed
              stress. Blue markers are MCM logistics nodes. Adjust policy levers and load scenarios.
            </p>
          </div>
        )}
      </aside>

      <StatusBar
        infectious={snap.totals.infectious}
        hospitalized={snap.totals.hospitalized}
        deaths={snap.totals.deaths}
        supplyUnits={snap.totals.supplyUnits}
        scenarioName={scenario.name}
        onLoadScenario={() => setPickerOpen(true)}
      />

      <ScenarioPicker open={pickerOpen} onClose={() => setPickerOpen(false)} onPick={handlePickScenario} />
    </main>
  );
}
