"use client";

import { useEffect, useState } from "react";

type Waste = {
  rank: number;
  item: string;
  timeSavedMs: number;
  frequency: string;
  score: number;
  evidence: string;
};

type Baseline = {
  measuredAt: string;
  environment: string;
  determinism: { status: string; sha256: string; ticks: number; cells: number };
  budgets: Record<string, number>;
  startup: Record<string, unknown>;
  runtime: Record<string, unknown>;
  memory: Record<string, unknown> & {
    thirtyMinute?: string | {
      durationMin: number;
      heapAt30sMB: number;
      heapEndMB: number;
      heapMinAfterWarmupMB: number;
      heapMaxMB: number;
      listenerMin: number;
      listenerMax: number;
      note: string;
    };
  };
  network: Record<string, unknown>;
  bundle: Record<string, unknown>;
  build: Record<string, unknown>;
  flow: {
    newUserSteps: string[];
    newUserDecisions: number;
    signedInSteps: string[];
    signedInDecisions: number;
    signedInNote: string;
    expertTasks: { task: string; steps: number; note?: string }[];
    userTests: string;
  };
  waste: Waste[];
};

type LiveSample = {
  heapMB: number | null;
  nodes: number | null;
  probeMs: number;
};

function tone(value: number | null, budget: number): string {
  if (value == null) return "eff-wait";
  return value <= budget ? "eff-pass" : "eff-miss";
}

function num(value: unknown): string {
  if (typeof value === "number") {
    if (Number.isInteger(value)) return String(value);
    return Math.abs(value) < 10 ? value.toFixed(3) : value.toFixed(1);
  }
  if (typeof value === "string") return value;
  return "unmeasured";
}

export default function EfficiencyBoard({ baseline }: { baseline: Baseline }) {
  const [liveOn, setLiveOn] = useState(false);
  const [live, setLive] = useState<LiveSample | null>(null);

  useEffect(() => {
    if (!liveOn) {
      setLive(null);
      return;
    }
    let stop = false;
    const sample = () => {
      const start = performance.now();
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      const probeMs = performance.now() - start;
      if (!stop) {
        setLive({
          heapMB: memory ? memory.usedJSHeapSize / 1048576 : null,
          nodes: document.querySelectorAll("*").length,
          probeMs,
        });
      }
    };
    sample();
    const id = window.setInterval(sample, 1000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [liveOn]);

  const coldGate = baseline.startup.coldGate as { firstPaintMs: number; interactiveMs: number };
  const warmDash = baseline.startup.warmDashboard as { firstPaintMs: number; interactiveMs: number };
  const routeMs = baseline.startup.routeConsoleToDashboardMs as number;
  const resumeMs = baseline.startup.resumeToConsoleMs as number;
  const hotReloadMs = baseline.build.hotReloadMs as number;

  return (
    <main className="eff-board">
      <p className="eff-kicker">Phase 0 baseline</p>
      <h1>Efficiency</h1>
      <p className="eff-note">
        Measured numbers from the current app. A budget miss stays visible. Items marked unmeasured were not timed.
        The live probe stays off until you turn it on, and it samples only this page.
      </p>

      <div className="eff-grid">
        <div className="eff-card">
          <span>Cold gate first paint</span>
          <strong className={tone(coldGate.firstPaintMs, baseline.budgets.firstPaintColdMs)}>{coldGate.firstPaintMs} ms</strong>
          <span>Budget {baseline.budgets.firstPaintColdMs} ms</span>
        </div>
        <div className="eff-card">
          <span>Warm dashboard interactive</span>
          <strong className={tone(warmDash.interactiveMs, baseline.budgets.interactiveWarmMs)}>{warmDash.interactiveMs} ms</strong>
          <span>Budget {baseline.budgets.interactiveWarmMs} ms</span>
        </div>
        <div className="eff-card">
          <span>Resume to console</span>
          <strong className={tone(resumeMs, baseline.budgets.resumeMs)}>{resumeMs} ms</strong>
          <span>Budget {baseline.budgets.resumeMs} ms</span>
        </div>
        <div className="eff-card">
          <span>Console to dashboard</span>
          <strong className={tone(routeMs, baseline.budgets.routeChangeMs)}>{routeMs} ms</strong>
          <span>Budget {baseline.budgets.routeChangeMs} ms</span>
        </div>
        <div className="eff-card">
          <span>Hot reload</span>
          <strong className={tone(hotReloadMs, baseline.budgets.hotReloadMs)}>{hotReloadMs} ms</strong>
          <span>Budget {baseline.budgets.hotReloadMs} ms</span>
        </div>
        <div className="eff-card">
          <span>Determinism</span>
          <strong className="eff-pass">{baseline.determinism.status}</strong>
          <span>{baseline.determinism.cells} cells, {baseline.determinism.ticks} ticks</span>
        </div>
      </div>

      <div className="eff-live">
        <button type="button" onClick={() => setLiveOn((on) => !on)}>
          {liveOn ? "Turn live probe off" : "Turn live probe on"}
        </button>
        <span>
          {live
            ? `Heap ${live.heapMB == null ? "unavailable" : live.heapMB.toFixed(1) + " MB"}, nodes ${live.nodes}, probe ${live.probeMs.toFixed(3)} ms`
            : "Live probe off"}
        </span>
      </div>

      <h2>Startup</h2>
      <table className="eff-table">
        <thead>
          <tr><th>Surface</th><th>First paint</th><th>Interactive</th><th>Bytes</th></tr>
        </thead>
        <tbody>
          {(["coldGate", "coldDashboard", "coldConsole", "warmGate", "warmDashboard", "warmConsole"] as const).map((key) => {
            const row = baseline.startup[key] as { firstPaintMs?: number; interactiveMs?: number; bytes?: number };
            return (
              <tr key={key}>
                <td>{key}</td>
                <td>{num(row.firstPaintMs)} ms</td>
                <td>{num(row.interactiveMs)} ms</td>
                <td>{num(row.bytes)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <h2>Runtime and memory</h2>
      <table className="eff-table">
        <tbody>
          <tr><td>Globe fps</td><td>{num(baseline.runtime.globeFps)}</td></tr>
          <tr><td>Globe frame p95</td><td>{num(baseline.runtime.globeFrameP95Ms)} ms</td></tr>
          <tr><td>City HUD</td><td>{num(baseline.runtime.cityHud)}</td></tr>
          <tr><td>Population tick p95</td><td>{num(baseline.runtime.populationTickP95Ms)} ms</td></tr>
          <tr><td>GC max in 10 s</td><td>{num(baseline.runtime.gcMaxMs)} ms</td></tr>
          <tr><td>200,000 dots</td><td>{num(baseline.runtime.dots200k)}</td></tr>
          <tr><td>30 minute heap</td><td>{typeof baseline.memory.thirtyMinute === "object" && baseline.memory.thirtyMinute
            ? `${baseline.memory.thirtyMinute.heapAt30sMB} MB at 30 s, ${baseline.memory.thirtyMinute.heapEndMB} MB at ${baseline.memory.thirtyMinute.durationMin} min, range ${baseline.memory.thirtyMinute.heapMinAfterWarmupMB} to ${baseline.memory.thirtyMinute.heapMaxMB} MB. Listeners ${baseline.memory.thirtyMinute.listenerMin} to ${baseline.memory.thirtyMinute.listenerMax}.`
            : num(baseline.memory.thirtyMinute)}</td></tr>
          <tr><td>Nodes after leaving a scenario</td><td>{num(baseline.memory.leaveNodesBefore)} to {num(baseline.memory.leaveNodesAfter)}</td></tr>
        </tbody>
      </table>

      <h2>Build and flow</h2>
      <table className="eff-table">
        <tbody>
          <tr><td>Check suite</td><td>{num(baseline.build.checkSuiteMs)} ms, sequential</td></tr>
          <tr><td>Cold build</td><td>{num(baseline.build.coldBuildMs ?? baseline.build.coldBuild)}{typeof baseline.build.coldBuildMs === "number" ? " ms" : ""}</td></tr>
          <tr><td>Incremental build</td><td>{num(baseline.build.incrementalBuild)}</td></tr>
          <tr><td>CI time</td><td>{num(baseline.build.ciTime)}</td></tr>
          <tr><td>New user decisions</td><td>{baseline.flow.newUserDecisions}</td></tr>
          <tr><td>Signed-in decisions</td><td>{baseline.flow.signedInDecisions}. {baseline.flow.signedInNote}</td></tr>
          <tr><td>User tests</td><td>{baseline.flow.userTests}</td></tr>
        </tbody>
      </table>

      <h2>Expert tasks</h2>
      <table className="eff-table">
        <thead>
          <tr><th>Task</th><th>Steps</th><th>Note</th></tr>
        </thead>
        <tbody>
          {baseline.flow.expertTasks.map((task) => (
            <tr key={task.task}>
              <td>{task.task}</td>
              <td>{task.steps}</td>
              <td>{task.note ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Waste ranked by time saved times frequency</h2>
      <table className="eff-table">
        <thead>
          <tr><th>#</th><th>Finding</th><th>Score</th><th>Evidence</th></tr>
        </thead>
        <tbody>
          {baseline.waste.map((row) => (
            <tr key={row.rank}>
              <td>{row.rank}</td>
              <td>{row.item}<br /><span className="eff-note">{row.frequency}</span></td>
              <td>{row.score}</td>
              <td>{row.evidence}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="eff-note">Determinism hash {baseline.determinism.sha256}. Environment: {baseline.environment}. Measured {baseline.measuredAt}.</p>
    </main>
  );
}
