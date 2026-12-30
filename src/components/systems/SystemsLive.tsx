"use client";

import { useEffect, useRef, useState } from "react";

import SystemsBoard from "@/components/systems/SystemsBoard";
import { LIVE_GRAPH, LIVE_NODES, liveBottleneck, liveLabel, percentile } from "@/lib/systems/live-registry";
import type { EdgeSample, NodeSample, Snapshot } from "@/lib/systems/types";

type WorkerReply = {
  type: "state";
  state: Uint8Array;
  stepMs: number;
  progressMs: number;
  travelMs: number;
  packMs: number;
  startHandoffMs: number;
  handoffMs: number;
  packHandoffMs: number;
  progressBytes: number;
  travelBytes: number;
  packBytes: number;
  ill: number;
  bytes: number;
};

const WINDOW = 40;

function blankNode(id: string, budgetMs: number, signal: boolean): NodeSample {
  return {
    id,
    tickMs: 0,
    p50: 0,
    p95: 0,
    budgetMs,
    itemsPerSec: 0,
    queueDepth: 0,
    memoryMB: 0,
    errorCount: 0,
    signal,
  };
}

function measured(
  id: string,
  budgetMs: number,
  tickMs: number,
  history: number[],
  itemsPerSec: number,
  queue: number,
): NodeSample {
  return {
    id,
    tickMs,
    p50: percentile(history, 0.5),
    p95: percentile(history, 0.95),
    budgetMs,
    itemsPerSec,
    queueDepth: queue,
    memoryMB: 0,
    errorCount: 0,
    signal: true,
  };
}

function pushHistory(store: Map<string, number[]>, id: string, value: number): number[] {
  const next = store.get(id) ?? [];
  next.push(value);
  if (next.length > WINDOW) next.shift();
  store.set(id, next);
  return next;
}

export default function SystemsLive() {
  const snap = useRef<Snapshot>({
    second: 0,
    nodes: LIVE_NODES.map((node) => blankNode(node.id, node.budgetMs, false)),
    edges: [],
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let worker: Worker | null = null;
    let timer = 0;
    let stopped = false;
    const ticks: number[] = [];
    const history = new Map<string, number[]>();
    let pending = 0;
    let drops = 0;
    let lastPost = 0;
    let messages = 0;
    let bytes = 0;
    let tickBytes = 0;
    let policyMs = 0;
    let applyMs = 0;
    let kpiMs = 0;
    const windowStart = performance.now();

    const publish = (
      reply: WorkerReply | null,
      loads: { gridMs: number; routesMs: number; cells: number; routes: number },
    ) => {
      const elapsed = Math.max(0.25, (performance.now() - windowStart) / 1000);
      const rate = messages / elapsed;
      const byteRate = bytes / elapsed;
      const latency = reply ? performance.now() - lastPost : 0;
      const nodes: NodeSample[] = LIVE_NODES.map((node) => {
        switch (node.id) {
          case "grid-load":
            return measured(
              node.id,
              node.budgetMs,
              loads.gridMs,
              pushHistory(history, node.id, loads.gridMs),
              loads.cells / Math.max(0.001, loads.gridMs / 1000),
              0,
            );
          case "routes-load":
            return measured(
              node.id,
              node.budgetMs,
              loads.routesMs,
              pushHistory(history, node.id, loads.routesMs),
              loads.routes / Math.max(0.001, loads.routesMs / 1000),
              0,
            );
          case "policy-read":
            return measured(node.id, node.budgetMs, policyMs, pushHistory(history, node.id, policyMs), rate, pending);
          case "population-step":
            return reply
              ? measured(node.id, node.budgetMs, reply.stepMs, pushHistory(history, node.id, reply.stepMs), loads.cells * rate, pending)
              : blankNode(node.id, node.budgetMs, false);
          case "illness-progress":
            return reply
              ? measured(
                  node.id,
                  node.budgetMs,
                  reply.progressMs,
                  pushHistory(history, node.id, reply.progressMs),
                  loads.cells * rate,
                  pending,
                )
              : blankNode(node.id, node.budgetMs, false);
          case "contact-travel":
            return reply
              ? measured(
                  node.id,
                  node.budgetMs,
                  reply.travelMs,
                  pushHistory(history, node.id, reply.travelMs),
                  loads.routes * rate,
                  pending,
                )
              : blankNode(node.id, node.budgetMs, false);
          case "state-pack":
            return reply
              ? measured(node.id, node.budgetMs, reply.packMs, pushHistory(history, node.id, reply.packMs), loads.cells * rate, pending)
              : blankNode(node.id, node.budgetMs, false);
          case "state-apply":
            return reply
              ? measured(node.id, node.budgetMs, applyMs, pushHistory(history, node.id, applyMs), loads.cells * rate, pending)
              : blankNode(node.id, node.budgetMs, false);
          case "kpi-count":
            return reply
              ? measured(node.id, node.budgetMs, kpiMs, pushHistory(history, node.id, kpiMs), loads.cells * rate, 0)
              : blankNode(node.id, node.budgetMs, false);
          case "out-frame":
          case "tile-worker":
          case "hospital-worker":
          case "scoring":
          case "audio":
            return blankNode(node.id, node.budgetMs, false);
          default:
            return blankNode(node.id, node.budgetMs, false);
        }
      });

      const edge = (id: string, msgs: number, byteCount: number, latencyMs: number, dropped: number): EdgeSample => ({
        id,
        msgsPerSec: msgs,
        bytesPerSec: byteCount,
        latencyMs,
        dropped,
        backpressure: pending > 1,
      });

      const edges: EdgeSample[] = [];
      if (reply && rate > 0 && reply.progressBytes > 0 && reply.travelBytes > 0 && reply.packBytes > 0) {
        edges.push(edge("e-policy-population", rate, (tickBytes * messages) / elapsed, policyMs, drops));
        edges.push(edge("e-population-illness", rate, reply.progressBytes * rate, reply.startHandoffMs, drops));
        edges.push(edge("e-illness-contact", rate, reply.progressBytes * rate, reply.handoffMs, drops));
        edges.push(edge("e-contact-pack", rate, reply.travelBytes * rate, reply.packHandoffMs, drops));
        edges.push(edge("e-pack-apply", rate, byteRate, latency, drops));
        edges.push(edge("e-apply-kpi", rate, loads.cells * rate, kpiMs, drops));
      }

      snap.current = { second: ticks.length, nodes, edges };
    };

    (async () => {
      const gridStart = performance.now();
      const gridResponse = await fetch("/data/population/grid.json");
      const gridText = await gridResponse.text();
      const grid = JSON.parse(gridText) as { cells: [number, number, number][] };
      const gridMs = performance.now() - gridStart;
      const routeStart = performance.now();
      const routeResponse = await fetch("/data/population/routes.json");
      const routeText = await routeResponse.text();
      const routes = JSON.parse(routeText) as {
        road?: number[];
        rail?: number[];
        air?: number[];
        work?: number[];
      };
      const routesMs = performance.now() - routeStart;
      if (stopped) return;
      const pop = new Float32Array(grid.cells.length);
      for (let i = 0; i < pop.length; i++) pop[i] = grid.cells[i]![2];
      const packed = [...(routes.road ?? []), ...(routes.rail ?? []), ...(routes.air ?? [])];
      const edgeBuf = Int32Array.from(packed);
      const work = new Uint8Array(pop.length);
      for (const index of routes.work ?? []) if (index >= 0 && index < work.length) work[index] = 1;
      const loads = {
        gridMs,
        routesMs,
        cells: pop.length,
        routes: packed.length / 4,
      };

      worker = new Worker(new URL("../../lib/systems/live.worker.ts", import.meta.url));
      worker.postMessage({ type: "init", pop, edges: edgeBuf, work }, [pop.buffer, edgeBuf.buffer, work.buffer]);
      worker.onmessage = (event: MessageEvent<WorkerReply>) => {
        if (event.data?.type !== "state") return;
        pending = Math.max(0, pending - 1);
        messages += 1;
        bytes += event.data.bytes;
        const applyStart = performance.now();
        let seen = 0;
        for (let i = 0; i < event.data.state.length; i++) if (event.data.state[i]! > 0) seen += 1;
        applyMs = performance.now() - applyStart;
        const kpiStart = performance.now();
        let ill = 0;
        for (let i = 0; i < event.data.state.length; i++) ill += event.data.state[i]! > 0 ? 1 : 0;
        kpiMs = performance.now() - kpiStart;
        event.data.ill = ill;
        void seen;
        publish(event.data, loads);
        setReady(true);
      };

      const pump = () => {
        if (!worker || stopped) return;
        if (pending > 0) drops += 1;
        pending += 1;
        const policyStart = performance.now();
        const tick = {
          type: "tick" as const,
          hour: 8,
          weekend: false,
          schoolClosed: false,
          severity: 0.45,
          mobility: 1,
          introduce: ticks.length === 0 ? [{ index: 0, people: 40 }] : [],
        };
        tickBytes = JSON.stringify(tick).length;
        policyMs = performance.now() - policyStart;
        lastPost = performance.now();
        worker.postMessage(tick);
        ticks.push(performance.now());
      };
      pump();
      timer = window.setInterval(pump, 250);
      publish(null, loads);
    })().catch(() => {
      snap.current = {
        second: 0,
        nodes: LIVE_NODES.map((node) => blankNode(node.id, node.budgetMs, false)),
        edges: [],
      };
      setReady(true);
    });

    return () => {
      stopped = true;
      window.clearInterval(timer);
      worker?.terminate();
    };
  }, []);

  if (!ready) return <p className="systems-note">Reading the live simulation.</p>;

  return (
    <SystemsBoard
      demo={false}
      graph={LIVE_GRAPH}
      read={() => snap.current}
      labelOf={liveLabel}
      bottleneckOf={liveBottleneck}
    />
  );
}
