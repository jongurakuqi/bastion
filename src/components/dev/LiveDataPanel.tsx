"use client";

import { useEffect, useState } from "react";

type Stats = {
  hits: number;
  misses: number;
  hitRate: number;
  meanUpstreamMs: number;
  upstreamErrors: number;
  staleServes: number;
  rejected: number;
  lastError: string | null;
};

export default function LiveDataPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const response = await fetch("/api/gibs/stats", { cache: "no-store" });
        if (!response.ok) throw new Error(`stats ${response.status}`);
        const body = (await response.json()) as Stats;
        if (!stop) {
          setStats(body);
          setError(null);
        }
      } catch (err) {
        if (!stop) setError(err instanceof Error ? err.message : "stats unavailable");
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 2000);
    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, []);

  return (
    <main style={{ padding: 24, fontFamily: "ui-monospace, monospace", background: "#070d15", color: "#e8eef6", minHeight: "100dvh" }}>
      <h1 style={{ fontSize: 18 }}>Near-live data panel</h1>
      <p>Development only. Tile cache and upstream counters for the GIBS proxy.</p>
      {error && <p role="alert">{error}</p>}
      {stats && (
        <dl>
          <div>Hit rate: {(stats.hitRate * 100).toFixed(1)}%</div>
          <div>Hits: {stats.hits}</div>
          <div>Misses: {stats.misses}</div>
          <div>Mean upstream latency: {stats.meanUpstreamMs.toFixed(0)} ms</div>
          <div>Upstream errors: {stats.upstreamErrors}</div>
          <div>Stale serves: {stats.staleServes}</div>
          <div>Rejected: {stats.rejected}</div>
          <div>Last error: {stats.lastError ?? "none"}</div>
        </dl>
      )}
    </main>
  );
}
