"use client";

import { useEffect, useRef, useState } from "react";

import { displayHealth, healthOf } from "@/lib/systems/health";
import { layoutNetwork } from "@/lib/systems/layout";
import { breatheAt, haloAlpha, haloRadius, meshOpacity, nodeTooltip, SKIP_OPACITY } from "@/lib/systems/look";
import { LENSES, LAYER_TITLES, type Graph, type Health, type Lens, type Snapshot } from "@/lib/systems/types";

const HISTORY = 600;

type View = { x: number; y: number; k: number };

type Props = {
  demo: boolean;
  graph: Graph;
  read: (second: number) => Snapshot;
  labelOf: (id: string) => string;
  bottleneckOf: (snapshot: Snapshot) => { id: string; label: string; tickMs: number };
};

function healthTint(health: Health): string {
  switch (health) {
    case "healthy":
      return "#9b97e6";
    case "near":
      return "#c6a15c";
    case "over":
      return "#ead7a4";
    case "none":
      return "#6d7190";
    default: {
      const unreachable: never = health;
      return unreachable;
    }
  }
}

function outboundOf(
  graph: Graph,
  snapshot: Snapshot,
  id: string,
  labelOf: (id: string) => string,
): { label: string; msgsPerSec: number; latencyMs: number } | undefined {
  const samples = new Map(snapshot.edges.map((edge) => [edge.id, edge]));
  let best: { label: string; msgsPerSec: number; latencyMs: number } | undefined;
  for (const edge of graph.edges) {
    if (edge.from !== id) continue;
    const sample = samples.get(edge.id);
    if (!sample || !(sample.msgsPerSec > 0)) continue;
    if (!best || sample.msgsPerSec > best.msgsPerSec) {
      best = { label: labelOf(edge.to), msgsPerSec: sample.msgsPerSec, latencyMs: sample.latencyMs };
    }
  }
  return best;
}

export default function SystemsBoard({ demo, graph, read, labelOf, bottleneckOf }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [lens, setLens] = useState<Lens>("Performance");
  const [tilt, setTilt] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [live, setLive] = useState(true);
  const [second, setSecond] = useState(0);
  const [tour, setTour] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const snap = useRef<Snapshot>(read(0));
  const lensRef = useRef(lens);
  const tiltRef = useRef(tilt);
  const focusRef = useRef(focus);
  const hoverRef = useRef(hover);
  const graphRef = useRef(graph);
  const labelRef = useRef(labelOf);
  const neckRef = useRef(bottleneckOf);
  lensRef.current = lens;
  tiltRef.current = tilt;
  focusRef.current = focus;
  hoverRef.current = hover;
  graphRef.current = graph;
  labelRef.current = labelOf;
  neckRef.current = bottleneckOf;

  useEffect(() => {
    if (!live) return;
    const started = performance.now();
    const id = window.setInterval(() => {
      setSecond(Math.floor((performance.now() - started) / 1000) % HISTORY);
    }, 250);
    return () => window.clearInterval(id);
  }, [live]);

  useEffect(() => {
    snap.current = read(second);
  }, [read, second]);

  useEffect(() => {
    if (!tour) return;
    const steps: { at: number; run: () => void }[] = [
      { at: 0, run: () => { setFocus(null); setLens("Performance"); setTilt(false); setLive(true); } },
      { at: 8_000, run: () => setFocus("contact-7") },
      { at: 18_000, run: () => setFocus(null) },
      { at: 28_000, run: () => setLens("Load") },
      { at: 34_000, run: () => setLens("Latency") },
      { at: 40_000, run: () => setLens("Memory") },
      { at: 46_000, run: () => { setLive(false); setSecond(46); setLens("Performance"); } },
      { at: 54_000, run: () => { setLive(true); setFocus(null); setLens("Causality"); } },
      { at: 60_000, run: () => { setTour(false); setLens("Performance"); } },
    ];
    const timers = steps.map((step) => window.setTimeout(step.run, step.at));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [tour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    const haloLoad = new Map<string, number>();
    let lastFrame = performance.now();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const draw = () => {
      const started = performance.now();
      const dt = Math.max(0.001, (started - lastFrame) / 1000);
      lastFrame = started;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#07090f";
      ctx.fillRect(0, 0, width, height);

      const current = graphRef.current;
      const snapshot = snap.current;
      const titles = current.titles ?? LAYER_TITLES;
      const layout = layoutNetwork(current.nodes, width, height, titles);
      const byId = new Map(layout.nodes.map((node) => [node.id, node]));
      const samples = new Map(snapshot.nodes.map((node) => [node.id, node]));
      const edgeSamples = new Map(snapshot.edges.map((edge) => [edge.id, edge]));
      const painted = displayHealth(snapshot.nodes);
      const cam = view.current;
      const project = (x: number, y: number, layer: number) => {
        const depth = tiltRef.current ? layer * 16 : 0;
        return {
          x: (x + cam.x) * cam.k + width * (1 - cam.k) * 0.5 + (tiltRef.current ? layer * 8 : 0),
          y: (y + cam.y) * cam.k + depth,
        };
      };

      ctx.fillStyle = "#b7b4e0";
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      for (const column of layout.columns) {
        const p = project(column.x, layout.marginY * 0.42, column.layer);
        ctx.fillText(column.title, p.x, Math.max(16, p.y));
      }
      ctx.textAlign = "left";

      let maxMsgs = 1;
      let maxItems = 1;
      for (const edge of snapshot.edges) if (edge.msgsPerSec > maxMsgs) maxMsgs = edge.msgsPerSec;
      for (const node of snapshot.nodes) if (node.signal && node.itemsPerSec > maxItems) maxItems = node.itemsPerSec;

      const pinId = focusRef.current;
      const hoverId = hoverRef.current;
      const linkedId = pinId ?? hoverId;
      let drawn = 0;
      let skipDrawn = 0;
      ctx.globalCompositeOperation = "lighter";
      for (const edge of current.edges) {
        const sample = edgeSamples.get(edge.id);
        const a = byId.get(edge.from);
        const b = byId.get(edge.to);
        if (!sample || !a || !b) continue;
        if (!(sample.msgsPerSec > 0) || !(sample.bytesPerSec > 0)) continue;
        if (edge.skip && !(linkedId && (edge.from === linkedId || edge.to === linkedId))) continue;
        const pa = project(a.x, a.y, a.layer);
        const pb = project(b.x, b.y, b.layer);
        const weight = Math.max(0, Math.min(1, sample.msgsPerSec / maxMsgs));
        const opacity = edge.skip ? SKIP_OPACITY : meshOpacity(weight);
        const related = !pinId || edge.from === pinId || edge.to === pinId;
        ctx.globalAlpha = related ? 1 : 0.18;
        ctx.strokeStyle = edge.skip ? `rgba(214, 196, 150, ${opacity})` : `rgba(196, 192, 232, ${opacity})`;
        ctx.lineWidth = edge.skip ? 1 : 0.9;
        ctx.beginPath();
        if (edge.skip) {
          const mx = (pa.x + pb.x) / 2;
          const my = Math.min(pa.y, pb.y) - 46;
          ctx.moveTo(pa.x, pa.y);
          ctx.quadraticCurveTo(mx, my, pb.x, pb.y);
        } else {
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
        }
        ctx.stroke();
        drawn += 1;
        if (edge.skip) skipDrawn += 1;
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      const radius = (layout.diameter / 2) * cam.k;
      const breathe = breatheAt(started, reducedMotion);
      const follow = 1 - Math.exp(-dt * 8);
      for (const place of layout.nodes) {
        const sample = samples.get(place.id);
        if (!sample) continue;
        const p = project(place.x, place.y, place.layer);
        const health = painted.shown.get(place.id) ?? healthOf(sample);
        const lens = lensRef.current;
        const raw = lens === "Memory" ? sample.memoryMB : lens === "Latency" ? sample.tickMs : lens === "Load" ? sample.itemsPerSec : sample.budgetMs > 0 ? sample.tickMs / sample.budgetMs : 0;
        const peak = lens === "Memory" ? 16 : lens === "Latency" ? 10 : lens === "Load" ? maxItems : 1;
        const target = sample.signal ? Math.max(0.12, Math.min(1, raw / peak)) : 0;
        const previous = haloLoad.get(place.id) ?? target;
        const load = previous + (target - previous) * follow;
        haloLoad.set(place.id, load);
        const dim = pinId && place.id !== pinId && !current.edges.some((edge) => (edge.from === pinId && edge.to === place.id) || (edge.to === pinId && edge.from === place.id));
        ctx.globalAlpha = dim ? 0.28 : 1;
        if (sample.signal) {
          const haloR = haloRadius(radius, load, breathe);
          const halo = ctx.createRadialGradient(p.x, p.y, radius * 0.2, p.x, p.y, haloR);
          halo.addColorStop(0, `rgba(155, 151, 230, ${haloAlpha(load, breathe)})`);
          halo.addColorStop(1, "rgba(155, 151, 230, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
          ctx.fill();
        }
        if (health === "none") {
          ctx.save();
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.clip();
          ctx.strokeStyle = "#8d91ad";
          for (let x = -radius; x < radius; x += 3) {
            ctx.beginPath();
            ctx.moveTo(p.x + x, p.y - radius);
            ctx.lineTo(p.x + x + radius, p.y + radius);
            ctx.stroke();
          }
          ctx.restore();
        } else {
          ctx.fillStyle = healthTint(health);
          ctx.globalAlpha = (dim ? 0.28 : 1) * (0.45 + load * 0.55);
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = dim ? 0.28 : 1;
          ctx.strokeStyle = "rgba(226, 224, 255, 0.55)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        if (health === "over") {
          ctx.strokeStyle = "#f3e6c4";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius + 3, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      ctx.strokeStyle = "rgba(196, 192, 232, 0.55)";
      ctx.fillStyle = "#d7d4f2";
      ctx.font = "11px sans-serif";
      for (const arrow of layout.arrows) {
        const place = byId.get(arrow.id);
        if (!place) continue;
        const p = project(place.x, place.y, place.layer);
        const tip = p.x + 28;
        ctx.beginPath();
        ctx.moveTo(p.x + radius + 2, p.y);
        ctx.lineTo(tip, p.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(tip, p.y);
        ctx.lineTo(tip - 6, p.y - 3.5);
        ctx.lineTo(tip - 6, p.y + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillText(arrow.label, tip + 6, p.y + 4);
      }

      const named = hoverRef.current ?? focusRef.current;
      let tip = "";
      if (named) {
        const place = byId.get(named);
        const sample = samples.get(named);
        if (place && sample) {
          const p = project(place.x, place.y, place.layer);
          tip = nodeTooltip(labelRef.current(named), sample.p95, sample.signal, outboundOf(current, snapshot, named, labelRef.current));
          ctx.fillStyle = "#e7e6f4";
          ctx.font = "12px sans-serif";
          ctx.textAlign = "left";
          ctx.fillText(tip, Math.min(p.x + radius + 8, width - 420), p.y - radius - 4);
        }
      }

      const host = window as Window & {
        __systemsFrameMs?: number;
        __systemsEdges?: number;
        __systemsNodes?: number;
        __systemsDrawn?: number;
        __systemsSkipDrawn?: number;
        __systemsAmber?: number;
        __systemsTip?: string;
      };
      host.__systemsFrameMs = performance.now() - started;
      host.__systemsEdges = current.edges.length;
      host.__systemsNodes = current.nodes.length;
      host.__systemsDrawn = drawn;
      host.__systemsSkipDrawn = skipDrawn;
      host.__systemsAmber = [...painted.shown.values()].filter((health) => health === "near").length;
      host.__systemsTip = tip;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const next = view.current.k * (event.deltaY > 0 ? 0.92 : 1.08);
      view.current.k = Math.max(0.45, Math.min(3.2, next));
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, []);

  const hit = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const titles = graph.titles ?? LAYER_TITLES;
    const layout = layoutNetwork(graph.nodes, rect.width, rect.height, titles);
    const cam = view.current;
    let best: string | null = null;
    let bestD = layout.diameter;
    for (const place of layout.nodes) {
      const depth = tilt ? place.layer * 16 : 0;
      const px = (place.x + cam.x) * cam.k + rect.width * (1 - cam.k) * 0.5 + (tilt ? place.layer * 8 : 0);
      const py = (place.y + cam.y) * cam.k + depth;
      const d = Math.hypot(px - x, py - y);
      if (d < bestD) {
        bestD = d;
        best = place.id;
      }
    }
    return best;
  };

  const snapshot = read(second);
  const painted = displayHealth(snapshot.nodes);
  const named = hover ?? focus;
  const namedSample = named ? snapshot.nodes.find((node) => node.id === named) : undefined;
  const tip = named && namedSample
    ? nodeTooltip(labelOf(named), namedSample.p95, namedSample.signal, outboundOf(graph, snapshot, named, labelOf))
    : "";

  return (
    <div
      className="systems-board"
      data-lens={lens}
      data-tilt={tilt ? "3d" : "2d"}
      data-focus={focus ?? ""}
      data-live={live ? "live" : "scrub"}
      data-nodes={graph.nodes.length}
      data-edges={graph.edges.length}
      data-amber={[...painted.shown.values()].filter((health) => health === "near").length}
    >
      <header className="systems-top">
        <div>
          <p className="systems-kicker">System network</p>
          <h1>Neural View</h1>
          <p className="systems-note">A picture of the simulation pipeline. It is not a neural network.</p>
        </div>
        {demo ? <span className="systems-demo">DEMO DATA</span> : null}
      </header>
      <div className="systems-lenses" role="tablist" aria-label="Lenses">
        {LENSES.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={lens === item} onClick={() => setLens(item)}>
            {item}
          </button>
        ))}
        <button type="button" aria-pressed={tilt} onClick={() => setTilt((value) => !value)}>
          {tilt ? "Tilt on" : "Tilt off"}
        </button>
        <button type="button" onClick={() => setTour(true)}>
          Tour
        </button>
        <button
          type="button"
          onClick={() => {
            view.current = { x: 0, y: 0, k: 1 };
          }}
        >
          Fit
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="systems-canvas"
        aria-label="System network"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, vx: view.current.x, vy: view.current.y };
        }}
        onPointerMove={(event) => {
          setHover(hit(event.clientX, event.clientY));
          const start = drag.current;
          if (!start) return;
          view.current.x = start.vx + (event.clientX - start.x) / view.current.k;
          view.current.y = start.vy + (event.clientY - start.y) / view.current.k;
        }}
        onPointerUp={(event) => {
          const start = drag.current;
          drag.current = null;
          if (!start) return;
          if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 4) setFocus(hit(event.clientX, event.clientY));
        }}
      />
      <footer className="systems-bar">
        <span>{lens}</span>
        <button type="button" onClick={() => setLive(true)}>
          {live ? "LIVE" : "Return to live"}
        </button>
        <label>
          Time
          <input
            type="range"
            min={0}
            max={HISTORY - 1}
            value={second}
            aria-label="Scrub the last 10 minutes"
            onChange={(event) => {
              setLive(false);
              setSecond(Number(event.target.value));
            }}
          />
        </label>
        <span>{live ? "Live" : `${second}s`}</span>
        {focus ? <span>Focus {labelOf(focus)}</span> : <span>Full network</span>}
        <span>
          Bottleneck: {bottleneckOf(read(second)).label} adds {bottleneckOf(read(second)).tickMs.toFixed(1)} ms
        </span>
        {painted.hiddenNear > 0 ? <span className="systems-legend">{painted.hiddenNear} more near budget</span> : null}
        {painted.hiddenOver > 0 ? <span className="systems-legend">{painted.hiddenOver} more over budget</span> : null}
        <span className="systems-sr" aria-live="polite">
          {tip || lens}
        </span>
      </footer>
    </div>
  );
}
