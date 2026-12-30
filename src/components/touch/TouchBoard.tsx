"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

type Task = { name: string; pass: boolean; detail: string };
type Worst = { rank: number; pain: string; evidence: string };
type UnderRow = { label: string; w: number; h: number; top: number; touchAction: string };
type UnderScan = { count: number; under: number; underList: UnderRow[] };

export type TouchBaseline = {
  measuredAt: string;
  environment: string;
  determinism: { status: string; sha256: string; ticks: number; cells: number };
  latency: {
    note: string;
    gateHold: { p50: number; p95: number; floorMs: number };
    dashboardHold: { p50: number; p95: number; floorMs: number };
    dashboardClickEventMs: number;
    longTasksDuringInputMs: number[];
    touchToPhoton: string;
    dragLagFrames: string;
  };
  targets: {
    gate: { count: number; under: number };
    dashboard: { count: number; under: number; stars28: number };
    console: { count: number; under: number };
    neural: { scrubber: string };
  };
  gestures: { passed: number; failed: number; tasks: Task[] };
  worst: Worst[];
  deviceMatrix: { device: string; status: string }[];
  haptics: { vibrateApi: boolean; vibrateProbe: boolean; realDevices: string };
};

export type TouchUnder = {
  gate: UnderScan;
  dashboard: UnderScan;
  console: UnderScan;
  neural: UnderScan;
};

type PointerLog = {
  type: string;
  x: number;
  y: number;
  coalesced: number;
  predicted: number;
  gesture: string;
  decisionMs: number;
};

type Misfire = { kind: string; detail: string; t: number };

const TOKENS = ["tick", "select", "confirm", "warn", "heavy", "error"] as const;
type Token = (typeof TOKENS)[number];

const TOKEN_PATTERN: Record<Token, number | number[]> = {
  tick: 8,
  select: 12,
  confirm: [8, 40, 12],
  warn: 24,
  heavy: 40,
  error: [12, 40, 12],
};

function tokenPattern(token: Token): number | number[] {
  switch (token) {
    case "tick":
    case "select":
    case "confirm":
    case "warn":
    case "heavy":
    case "error":
      return TOKEN_PATTERN[token];
    default: {
      const neverToken: never = token;
      return neverToken;
    }
  }
}

export default function TouchBoard({ baseline, under, embedded = false }: { baseline: TouchBaseline; under: TouchUnder; embedded?: boolean }) {
  const [log, setLog] = useState<PointerLog | null>(null);
  const [flash, setFlash] = useState(false);
  const [latency, setLatency] = useState<number[]>([]);
  const [hapticNote, setHapticNote] = useState("No token played yet.");
  const [budget, setBudget] = useState(0);
  const [friction, setFriction] = useState(0.92);
  const [stiffness, setStiffness] = useState(0.18);
  const [damping, setDamping] = useState(0.78);
  const [snap, setSnap] = useState(0.35);
  const [misfires, setMisfires] = useState<Misfire[]>([]);
  const downAt = useRef(0);
  const origin = useRef({ x: 0, y: 0 });
  const taps = useRef<number[]>([]);
  const globe = useRef<HTMLCanvasElement>(null);
  const listY = useRef(0);
  const sheetY = useRef(0);

  useEffect(() => {
    const canvas = globe.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let angle = 0;
    let vel = 0;
    let raf = 0;
    const draw = () => {
      vel *= friction;
      angle += vel;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#8ee0c8";
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, canvas.height / 2);
      ctx.lineTo(canvas.width / 2 + Math.cos(angle) * 42, canvas.height / 2 + Math.sin(angle) * 42);
      ctx.stroke();
      raf = requestAnimationFrame(draw);
    };
    const onDown = (event: PointerEvent) => {
      canvas.setPointerCapture(event.pointerId);
      vel = 0;
    };
    const onMove = (event: PointerEvent) => {
      if (!canvas.hasPointerCapture(event.pointerId)) return;
      vel = event.movementX * 0.01;
      angle += vel;
    };
    const onUp = () => {
      vel *= 1 + snap * 0.01;
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
    };
  }, [friction, snap]);

  function notePointer(event: ReactPointerEvent<HTMLDivElement>, type: string) {
    const native = event.nativeEvent;
    const coalesced = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents().length : 0;
    const predicted = typeof native.getPredictedEvents === "function" ? native.getPredictedEvents().length : 0;
    const now = performance.now();
    if (type === "down") {
      downAt.current = now;
      origin.current = { x: event.clientX, y: event.clientY };
    }
    const moved = Math.hypot(event.clientX - origin.current.x, event.clientY - origin.current.y);
    const held = now - downAt.current;
    let gesture = "pending";
    if (type === "up") gesture = moved > 8 ? "drag" : held >= 350 ? "long press" : "tap";
    else if (moved > 8) gesture = "drag";
    setLog({
      type,
      x: Math.round(event.clientX),
      y: Math.round(event.clientY),
      coalesced,
      predicted,
      gesture,
      decisionMs: +(now - downAt.current).toFixed(1),
    });
    if (type === "up" && moved <= 8) {
      const stamp = Date.now();
      taps.current = taps.current.filter((item) => stamp - item < 1000);
      taps.current.push(stamp);
      if (taps.current.length > 3) {
        setMisfires((rows) => [...rows, { kind: "rage tap", detail: "more than 3 taps in 1 second", t: stamp }]);
      }
    }
  }

  function playToken(token: Token) {
    const pattern = tokenPattern(token);
    const ok = typeof navigator.vibrate === "function" ? navigator.vibrate(pattern) : false;
    setBudget((count) => count + 1);
    setHapticNote(ok ? `${token} played through navigator.vibrate` : `${token} fallback: no vibration on this browser`);
  }

  const underRows = [
    ...under.gate.underList.map((row) => ({ surface: "gate", ...row })),
    ...under.dashboard.underList.map((row) => ({ surface: "dashboard", ...row })),
    ...under.console.underList.map((row) => ({ surface: "console", ...row })),
    ...under.neural.underList.map((row) => ({ surface: "neural", ...row })),
  ];

  return (
    <main className={embedded ? "touch-board touch-embedded" : "touch-board"}>
      <p className="touch-kicker">Phase 0 baseline</p>
      <div className="touch-demo">DEMO DATA</div>
      {embedded ? null : <h1>Touch</h1>}
      <p className="touch-note">
        Baseline numbers from the current app. This page does not change product input. {baseline.environment}
        {" "}Gap closed stays 0 percent until a later phase changes the product. Touch-to-photon was not filmed.
      </p>

      <div className="touch-grid">
        <div className="touch-card">
          <span>Gate hold p95</span>
          <strong>{baseline.latency.gateHold.p95} ms</strong>
          <span>Style change, floor {baseline.latency.gateHold.floorMs} ms</span>
        </div>
        <div className="touch-card">
          <span>Dashboard hold p95</span>
          <strong>{baseline.latency.dashboardHold.p95} ms</strong>
          <span>Style change, floor {baseline.latency.dashboardHold.floorMs} ms</span>
        </div>
        <div className="touch-card">
          <span>Gesture script</span>
          <strong>{baseline.gestures.passed} / 20</strong>
          <span>{baseline.gestures.failed} failed in emulation</span>
        </div>
        <div className="touch-card">
          <span>Dashboard under 44 px</span>
          <strong>{baseline.targets.dashboard.under}</strong>
          <span>of {baseline.targets.dashboard.count}</span>
        </div>
        <div className="touch-card">
          <span>Determinism</span>
          <strong className="touch-pass">{baseline.determinism.status}</strong>
          <span>{baseline.determinism.cells} cells</span>
        </div>
      </div>

      <h2>Gesture playground</h2>
      <div
        className="touch-play"
        onPointerDown={(event) => notePointer(event, "down")}
        onPointerMove={(event) => notePointer(event, "move")}
        onPointerUp={(event) => notePointer(event, "up")}
      >
        {log
          ? `${log.type} ${log.x},${log.y} coalesced ${log.coalesced} predicted ${log.predicted} ${log.gesture} ${log.decisionMs} ms`
          : "Press, drag, or hold here."}
      </div>

      <h2>Latency meter</h2>
      <p className="touch-note">
        Flash-on-touch estimate on this page only. Film the flash with a high-speed camera for touch-to-photon.
        Product touch-to-photon is {baseline.latency.touchToPhoton}. Drag lag is {baseline.latency.dragLagFrames}.
      </p>
      <button
        type="button"
        className="touch-flash"
        data-on={flash ? "true" : "false"}
        onPointerDown={() => {
          const start = performance.now();
          setFlash(true);
          requestAnimationFrame(() => {
            setLatency((rows) => [...rows.slice(-19), +(performance.now() - start).toFixed(1)]);
          });
        }}
        onPointerUp={() => setFlash(false)}
      >
        Touch to flash
      </button>
      <p className="touch-note">{latency.length ? `Last samples: ${latency.join(", ")} ms` : "No flash samples yet."}</p>

      <h2>Haptic lab</h2>
      <p className="touch-note">
        Product haptics still call navigator.vibrate from press.ts. This lab plays the Prompt 21 tokens locally.
        Budget counter is {budget}. {baseline.haptics.realDevices}.
      </p>
      <div className="touch-row">
        {TOKENS.map((token) => (
          <button key={token} type="button" onClick={() => playToken(token)}>{token}</button>
        ))}
      </div>
      <p className="touch-note">{hapticNote}</p>

      <h2>Physics lab</h2>
      <p className="touch-note">Local preview only. Product globe, lists, and sheets are unchanged.</p>
      <div className="touch-row">
        <label>Friction <input type="range" min="0.8" max="0.99" step="0.01" value={friction} onChange={(event) => setFriction(Number(event.target.value))} /></label>
        <label>Stiffness <input type="range" min="0.05" max="0.4" step="0.01" value={stiffness} onChange={(event) => setStiffness(Number(event.target.value))} /></label>
        <label>Damping <input type="range" min="0.5" max="0.95" step="0.01" value={damping} onChange={(event) => setDamping(Number(event.target.value))} /></label>
        <label>Snap pull <input type="range" min="0" max="1" step="0.05" value={snap} onChange={(event) => setSnap(Number(event.target.value))} /></label>
      </div>
      <div className="touch-physics">
        <canvas ref={globe} width={220} height={140} />
        <div
          className="touch-list"
          onPointerMove={(event) => {
            if (event.buttons !== 1) return;
            listY.current -= event.movementY;
            event.currentTarget.scrollTop = Math.max(0, listY.current * damping + stiffness * 10);
          }}
        >
          {["Row 1", "Row 2", "Row 3", "Row 4", "Row 5", "Row 6"].map((row) => <div key={row}>{row}</div>)}
        </div>
        <div
          className="touch-sheet"
          onPointerMove={(event) => {
            if (event.buttons !== 1) return;
            sheetY.current = Math.max(0, sheetY.current + event.movementY);
            event.currentTarget.style.transform = `translateY(${sheetY.current}px)`;
          }}
        >
          <div>Sheet preview</div>
        </div>
      </div>

      <h2>Feedback map</h2>
      <table className="touch-table">
        <thead>
          <tr><th>Event</th><th>Visual</th><th>Audio</th><th>Haptic</th><th>Offset</th></tr>
        </thead>
        <tbody>
          <tr><td>Press</td><td>CSS :active</td><td>none measured</td><td>some controls call selection</td><td>unmeasured</td></tr>
          <tr><td>Snap</td><td>none</td><td>none</td><td>none</td><td>unmeasured</td></tr>
          <tr><td>Confirm</td><td>toast on some saves</td><td>unmeasured</td><td>none mapped</td><td>unmeasured</td></tr>
          <tr><td>Warn</td><td>budget text</td><td>unmeasured</td><td>none mapped</td><td>unmeasured</td></tr>
          <tr><td>Error</td><td>toast</td><td>unmeasured</td><td>none mapped</td><td>unmeasured</td></tr>
          <tr><td>Scenario begin</td><td>briefing closes</td><td>unmeasured</td><td>impact on play toggle</td><td>unmeasured</td></tr>
        </tbody>
      </table>

      <h2>Misfire log</h2>
      <p className="touch-note">Records rage taps on this page during testing. Product misfires were not instrumented.</p>
      <ul>
        {misfires.length === 0 ? <li>No misfires recorded on this page.</li> : misfires.map((row) => <li key={row.t}>{row.kind}: {row.detail}</li>)}
      </ul>

      <h2>10 worst feel problems</h2>
      <table className="touch-table">
        <thead>
          <tr><th>#</th><th>Problem</th><th>Evidence</th></tr>
        </thead>
        <tbody>
          {baseline.worst.map((row) => (
            <tr key={row.rank}>
              <td>{row.rank}</td>
              <td>{row.pain}</td>
              <td>{row.evidence}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>20-task script</h2>
      <table className="touch-table">
        <thead>
          <tr><th>Task</th><th>Result</th><th>Detail</th></tr>
        </thead>
        <tbody>
          {baseline.gestures.tasks.map((task) => (
            <tr key={task.name}>
              <td>{task.name}</td>
              <td className={task.pass ? "touch-pass" : "touch-miss"}>{task.pass ? "pass" : "fail"}</td>
              <td>{task.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Targets under 44 px</h2>
      <p className="touch-note">Every measured target under 44 px on the gate, dashboard, console, and Neural View.</p>
      <table className="touch-table">
        <thead>
          <tr><th>Surface</th><th>Target</th><th>Size</th><th>touch-action</th></tr>
        </thead>
        <tbody>
          {underRows.map((row, index) => (
            <tr key={`${row.surface}-${row.label}-${index}`}>
              <td>{row.surface}</td>
              <td>{row.label}</td>
              <td>{row.w} x {row.h}</td>
              <td>{row.touchAction}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Device matrix</h2>
      <table className="touch-table">
        <tbody>
          {baseline.deviceMatrix.map((row) => (
            <tr key={row.device}>
              <td>{row.device}</td>
              <td className="touch-wait">{row.status}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="touch-note">Determinism hash {baseline.determinism.sha256}. Measured {baseline.measuredAt}.</p>
    </main>
  );
}
