"use client";

import { useCallback, useEffect, useState } from "react";
import GlobeView from "@/components/GlobeView";
import CountryPanel from "@/components/CountryPanel";
import MarketTicker from "@/components/MarketTicker";
import NewsPanel from "@/components/NewsPanel";
import ChokepointBoard from "@/components/ChokepointBoard";
import ChokepointPanel from "@/components/ChokepointPanel";
import ChokepointViewPrompt from "@/components/ChokepointViewPrompt";
import ChokepointCorridorView from "@/components/ChokepointCorridorView";
import NexusPanel, { type NexusState } from "@/components/NexusPanel";
import { NODES, type MapNode } from "@/lib/countries";
import type { ChokepointBoard as ChokepointBoardData, ChokepointId } from "@/lib/chokepoints";
import type { VesselPosition } from "@/lib/marinetraffic";
import type { SatellitePosition } from "@/lib/satellites";

const COUNTRY_COUNT = NODES.filter((n) => n.kind === "country").length;
const CITY_COUNT = NODES.filter((n) => n.kind === "city").length;

const DEFAULT_NEXUS: NexusState = {
  showSatellites: false,
  showOrbits: false,
  group: "stations",
};

export default function Home() {
  const [selected, setSelected] = useState<MapNode | null>(null);
  const [showNews, setShowNews] = useState(false);
  const [nexus, setNexus] = useState<NexusState>(DEFAULT_NEXUS);
  const [nexusCollapsed, setNexusCollapsed] = useState(false);
  const [selectedSatellite, setSelectedSatellite] = useState<SatellitePosition | null>(null);
  const [satelliteCount, setSatelliteCount] = useState(0);
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const [chokeBoard, setChokeBoard] = useState<ChokepointBoardData | null>(null);
  const [selectedChokepointId, setSelectedChokepointId] = useState<ChokepointId | null>(null);
  const [corridorViewId, setCorridorViewId] = useState<ChokepointId | null>(null);
  const [showCorridorPrompt, setShowCorridorPrompt] = useState(false);
  const [vessels, setVessels] = useState<VesselPosition[]>([]);
  const [aisAvailable, setAisAvailable] = useState(false);
  const [aisReason, setAisReason] = useState<string | undefined>();
  const [selectedVesselId, setSelectedVesselId] = useState<string | null>(null);

  const handleBoardLoaded = useCallback((board: ChokepointBoardData) => {
    setChokeBoard(board);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadVessels = () => {
      fetch("/api/vessels")
        .then((r) => r.json())
        .then((j: { all?: VesselPosition[]; available?: boolean; reason?: string }) => {
          if (!cancelled) {
            setVessels(j.all ?? []);
            setAisAvailable(Boolean(j.available));
            setAisReason(j.reason);
          }
        })
        .catch(() => {
          if (!cancelled) setVessels([]);
        });
    };
    loadVessels();
    const id = setInterval(loadVessels, 5 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const handleChokepointSelect = (id: ChokepointId | null) => {
    if (id === null) {
      setSelectedChokepointId(null);
      setCorridorViewId(null);
      setShowCorridorPrompt(false);
      setSelectedVesselId(null);
      return;
    }
    const isNew = id !== selectedChokepointId;
    setSelectedChokepointId(id);
    setSelectedVesselId(null);
    setSelected(null);
    setSelectedSatellite(null);
    if (isNew && !corridorViewId) {
      setShowCorridorPrompt(true);
    }
    if (corridorViewId && corridorViewId !== id) {
      setCorridorViewId(id);
    }
  };

  const enterCorridorView = () => {
    if (selectedChokepointId) {
      setCorridorViewId(selectedChokepointId);
      setShowCorridorPrompt(false);
    }
  };

  const exitCorridorView = () => {
    setCorridorViewId(null);
  };

  const handleCountrySelect = (node: MapNode | null) => {
    setSelected(node);
    if (node) setSelectedChokepointId(null);
  };

  const handleSatelliteLiveUpdate = (s: SatellitePosition) => {
    setSelectedSatellite((prev) => (prev?.noradId === s.noradId ? s : prev));
  };

  const handleSatelliteSelect = (s: SatellitePosition | null) => {
    setSelectedSatellite(s);
    if (s) setSelectedChokepointId(null);
  };

  const patchNexus = (patch: Partial<NexusState>) => {
    setNexus((prev) => {
      const next = { ...prev, ...patch };
      if (patch.showSatellites === false || (patch.group && patch.group !== prev.group)) {
        setSelectedSatellite(null);
      }
      return next;
    });
  };

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden">
      <div className="grid-backdrop absolute inset-0 opacity-60" />

      <div className={corridorViewId ? "pointer-events-none opacity-0" : undefined}>
        <ChokepointBoard
          selectedId={selectedChokepointId}
          onSelect={handleChokepointSelect}
          onBoardLoaded={handleBoardLoaded}
        />
      </div>

      <header className={`absolute inset-x-0 top-16 z-40 flex h-[60px] items-center justify-between border-b border-[var(--border)] bg-[var(--panel)] px-4 py-2.5 backdrop-blur md:px-6 md:py-3 ${corridorViewId ? "pointer-events-none opacity-0" : ""}`}>
        <div className="flex items-center gap-2.5 md:gap-3">
          <div className="h-5 w-5 rotate-45 border border-[var(--accent)] md:h-6 md:w-6">
            <div className="h-full w-full scale-50 bg-[var(--accent)]" />
          </div>
          <div>
            <h1 className="glow-text text-xs font-semibold tracking-[0.25em] text-[var(--accent)] md:text-sm md:tracking-[0.3em]">
              SOVEREIGN ORACLE
            </h1>
            <div className="hud-label">Global Economic Console</div>
          </div>
        </div>
        <div className="hidden items-center gap-6 md:flex">
          <Stat label="Nations" value={String(COUNTRY_COUNT)} />
          <Stat label="Cities" value={String(CITY_COUNT)} />
          <Stat label="Feeds" value="WB · FED · ECB · EIA" />
          <button
            onClick={() => setShowNews(true)}
            className="hud-label flex items-center gap-1.5 rounded border border-[var(--border)] px-2.5 py-1.5 text-[var(--accent-dim)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)]"
          >
            <span aria-hidden>▤</span> Stellar Daily
          </button>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <button
            onClick={() => setShowNews(true)}
            aria-label="Stellar Daily"
            className="hud-label flex items-center gap-1 rounded border border-[var(--border)] px-2 py-1 text-[var(--accent-dim)]"
          >
            <span aria-hidden>▤</span> Stellar
          </button>
        </div>
      </header>

      <div className={`absolute inset-x-0 top-[124px] z-30 ${corridorViewId ? "pointer-events-none opacity-0" : ""}`}>
        <MarketTicker />
      </div>

      <NexusPanel
        state={nexus}
        onChange={patchNexus}
        satelliteCount={satelliteCount}
        loading={satelliteLoading}
        selectedSatellite={selectedSatellite}
        onClearSatellite={() => handleSatelliteSelect(null)}
        collapsed={nexusCollapsed}
        onToggleCollapse={() => setNexusCollapsed((v) => !v)}
      />

      <div className={`scanline absolute inset-0 ${corridorViewId ? "pointer-events-none opacity-0" : ""}`}>
        <GlobeView
          selected={selected}
          onSelect={handleCountrySelect}
          nexus={nexus}
          selectedSatellite={selectedSatellite}
          onSatelliteSelect={handleSatelliteSelect}
          onSatelliteCount={setSatelliteCount}
          onSatelliteLoading={setSatelliteLoading}
          onSatelliteLiveUpdate={handleSatelliteLiveUpdate}
          chokeBoard={chokeBoard}
          selectedChokepointId={selectedChokepointId}
          onChokepointSelect={handleChokepointSelect}
          vessels={vessels}
          selectedVesselId={selectedVesselId}
          onVesselSelect={setSelectedVesselId}
        />
      </div>

      {corridorViewId && (
        <ChokepointCorridorView chokepointId={corridorViewId} onBack={exitCorridorView} />
      )}

      <ChokepointViewPrompt
        chokepointId={selectedChokepointId ?? "hormuz"}
        open={showCorridorPrompt && selectedChokepointId !== null && corridorViewId === null}
        onConfirm={enterCorridorView}
        onDismiss={() => setShowCorridorPrompt(false)}
      />

      <ChokepointPanel
        chokepointId={corridorViewId ? null : selectedChokepointId}
        onClose={() => handleChokepointSelect(null)}
        onOpenCorridorView={enterCorridorView}
      />

      {!corridorViewId && (
      <div className="panel absolute bottom-5 left-5 z-20 hidden rounded px-4 py-3 md:left-[300px] md:block">
        <div className="hud-label mb-2">GDP Growth Heatmap</div>
        <div className="mb-2 flex items-center gap-1">
          {[
            ["#f87171", "<-1%"],
            ["#fb923c", "0%"],
            ["#facc15", "1-3%"],
            ["#84cc16", "3-5%"],
            ["#34d399", "5%+"],
          ].map(([c, l]) => (
            <div key={l} className="flex flex-col items-center">
              <span className="h-3 w-7" style={{ background: c as string }} />
              <span className="mt-0.5 text-[9px] text-[var(--accent-dim)]">{l}</span>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-col gap-1.5 text-xs text-[var(--accent-dim)]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#34d399" }} /> Chokepoint
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#fbbf24" }} /> Watch corridor
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#ef4444" }} /> Tanker
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#4ade80" }} /> Cargo
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#60a5fa" }} /> Container
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#6eb5ff" }} /> City hub
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#4a8fc9" }} /> Nation node
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#a78bfa" }} /> 3D satellite · CelesTrak
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: "#93c5fd" }} /> Selected
          </div>
        </div>
      </div>
      )}

      {!corridorViewId && !selected && !selectedSatellite && !selectedChokepointId && (
        <div className="panel absolute bottom-5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 md:hidden">
          <span className="hud-label">Tap a country, chokepoint, or satellite</span>
        </div>
      )}

      <aside
        className={`panel fixed z-30 flex flex-col border-[var(--border)] transition-transform duration-300 ease-out
          inset-x-0 bottom-0 h-[78dvh] rounded-t-2xl border-t
          md:inset-x-auto md:right-0 md:top-[160px] md:bottom-0 md:h-auto md:w-[440px] md:max-w-[90vw] md:rounded-none md:border-t-0 md:border-l
          ${selected ? "translate-y-0 md:translate-x-0" : "pointer-events-none translate-y-full md:translate-y-0 md:translate-x-full"}`}
      >
        <div className="flex items-center justify-center py-2 md:hidden">
          <div className="h-1 w-10 rounded-full bg-white/25" />
        </div>
        <div className="min-h-0 flex-1">
          <CountryPanel node={selected} onClose={() => setSelected(null)} />
        </div>
      </aside>

      <div
        onClick={() => setShowNews(false)}
        className={`fixed inset-0 z-40 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          showNews ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        className={`panel fixed z-50 flex flex-col border-[var(--border)] transition-transform duration-300 ease-out
          inset-x-0 bottom-0 h-[82dvh] rounded-t-2xl border-t
          md:inset-x-auto md:left-0 md:top-[160px] md:bottom-0 md:h-auto md:w-[440px] md:max-w-[92vw] md:rounded-none md:border-t-0 md:border-r
          ${showNews ? "translate-y-0 md:translate-x-0" : "translate-y-full md:translate-y-0 md:-translate-x-full"}`}
      >
        <div className="flex items-center justify-center py-2 md:hidden">
          <div className="h-1 w-10 rounded-full bg-white/25" />
        </div>
        <div className="min-h-0 flex-1">
          <NewsPanel onClose={() => setShowNews(false)} />
        </div>
      </aside>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <div className="font-mono text-sm text-[var(--foreground)]">{value}</div>
      <div className="hud-label">{label}</div>
    </div>
  );
}
