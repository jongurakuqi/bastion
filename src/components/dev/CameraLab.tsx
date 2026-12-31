"use client";

/**
 * Development camera lab. Mounts the same MapCamera the console uses and records
 * zoom, altitude, band, canvas size, pointer capture and listener count.
 */

import { useEffect, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

import { MapCamera } from "@/components/preparedness/map-camera";

type Frame = {
  t: number;
  zoom: number;
  alt: number;
  band: string;
  lng: number;
  lat: number;
  cssW: number;
  cssH: number;
  pxW: number;
  pxH: number;
  capture: boolean;
  listeners: number;
  finite: boolean;
};

type LabApi = {
  snapshot: () => Frame;
  frames: Frame[];
  recoveries: () => number;
  events: () => number;
  listeners: () => number;
  runSuite: (opts?: { mixedMs?: number }) => Promise<LabReport>;
  remount: (times: number) => number[];
};

type LabReport = {
  ok: boolean;
  events: number;
  stuck: number;
  recoveries: number;
  frames: number;
  frameMs: number[];
  failures: string[];
  zoomOutFromMax: boolean;
  zoomInFromMin: boolean;
};

declare global {
  interface Window {
    __cameraLab?: LabApi;
    __cam?: MapCamera;
  }
}

const STYLE = {
  version: 8 as const,
  sources: {},
  layers: [{ id: "bg", type: "background" as const, paint: { "background-color": "#0b1220" } }],
};

function finiteFrame(f: Frame): boolean {
  return [f.zoom, f.alt, f.lng, f.lat].every(Number.isFinite);
}

export default function CameraLab() {
  const host = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState("starting");
  const [recoveries, setRecoveries] = useState(0);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false;
    let camera: MapCamera | null = null;
    let map: { remove: () => void; getCanvas: () => HTMLCanvasElement; getCanvasContainer: () => HTMLElement } | null = null;
    const frames: Frame[] = [];

    const snap = (): Frame => {
      const canvas = map!.getCanvas();
      const box = camera!.map.getCanvasContainer();
      const s = camera!.rig.state;
      const frame: Frame = {
        t: performance.now(),
        zoom: camera!.view.zoom,
        alt: s.altitude,
        band: camera!.view.band,
        lng: s.lng,
        lat: s.lat,
        cssW: canvas.clientWidth,
        cssH: canvas.clientHeight,
        pxW: canvas.width,
        pxH: canvas.height,
        capture: [...Array(8).keys()].some((id) => {
          try {
            return box.hasPointerCapture(id);
          } catch {
            return false;
          }
        }),
        listeners: camera!.listenerCount,
        finite: false,
      };
      frame.finite = finiteFrame(frame);
      frames.push(frame);
      if (frames.length > 4000) frames.shift();
      return frame;
    };

    (async () => {
      const mod = await import("maplibre-gl");
      if (dead || !host.current) return;
      const created = new mod.Map({
        container: host.current,
        style: STYLE,
        center: [8, 22],
        zoom: 2.4,
        attributionControl: false,
      });
      map = created;
      await new Promise<void>((resolve) => created.once("load", () => resolve()));
      if (dead) {
        created.remove();
        return;
      }
      camera = new MapCamera(created);
      camera.getMode = () => "2d";
      camera.applyLimits();
      camera.settleHome();
      window.__cam = camera;
      (window as unknown as { __map?: typeof created }).__map = created;
      setStatus("ready");

      const wheel = (deltaY: number, extra: WheelEventInit = {}) => {
        const canvas = created.getCanvas();
        const box = canvas.getBoundingClientRect();
        canvas.dispatchEvent(
          new WheelEvent("wheel", {
            bubbles: true,
            cancelable: true,
            clientX: box.left + box.width / 2,
            clientY: box.top + box.height / 2,
            deltaMode: 0,
            ...extra,
            deltaY,
          }),
        );
      };

      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

      const api: LabApi = {
        snapshot: snap,
        frames,
        recoveries: () => camera?.recoveryCount ?? 0,
        events: () => camera?.eventCount ?? 0,
        listeners: () => camera?.listenerCount ?? 0,
        remount: (times: number) => {
          const counts: number[] = [];
          for (let i = 0; i < times; i++) {
            camera?.dispose();
            camera = new MapCamera(created);
            camera.getMode = () => "2d";
            camera.applyLimits();
            camera.settleHome();
            window.__cam = camera;
            counts.push(camera.listenerCount);
          }
          return counts;
        },
        runSuite: async (opts) => {
          const failures: string[] = [];
          const frameMs: number[] = [];
          let stuck = 0;
          const mark = () => {
            const t0 = performance.now();
            snap();
            frameMs.push(performance.now() - t0);
          };

          camera!.fly({ lng: 13.405, lat: 52.52, zoom: 12, ms: 0 });
          await wait(40);
          mark();
          const street = camera!.view.zoom;
          if (Math.abs(created.getZoom() - camera!.rig.state.altitude) && Math.abs(created.getCenter().lng - 13.405) > 0.2) {
            failures.push(`instant fly left the map at ${created.getCenter().lng.toFixed(3)}`);
          }
          if (Math.abs(created.getCenter().lat - 52.52) > 0.2) failures.push("instant fly did not land");

          for (let i = 0; i < 8; i++) wheel(-120);
          await wait(80);
          mark();
          const zoomed = camera!.view.zoom;
          if (!(zoomed > street + 0.4)) failures.push(`wheel in ${street} -> ${zoomed}`);

          const beforeOut = camera!.view.zoom;
          for (let i = 0; i < 8; i++) wheel(120);
          await wait(80);
          mark();
          if (!(camera!.view.zoom < beforeOut - 0.4)) {
            stuck += 1;
            failures.push(`wheel out stuck at ${camera!.view.zoom}`);
          }

          for (let i = 0; i < 12; i++) wheel(i % 2 === 0 ? -120 : 120);
          await wait(80);
          mark();

          for (let i = 0; i < 6; i++) wheel(-40, { ctrlKey: true });
          await wait(60);
          const pinched = camera!.view.zoom;
          for (let i = 0; i < 6; i++) wheel(40, { ctrlKey: true });
          await wait(60);
          mark();
          if (!(camera!.view.zoom < pinched - 0.2)) {
            stuck += 1;
            failures.push("pinch out stuck");
          }

          window.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "+", bubbles: true }));
          await wait(40);
          const keyed = camera!.view.zoom;
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "-", bubbles: true }));
          await wait(40);
          mark();
          if (!(camera!.view.zoom < keyed - 0.05)) {
            stuck += 1;
            failures.push("key zoom out stuck");
          }

          window.dispatchEvent(new KeyboardEvent("keydown", { key: "+", code: "NumpadAdd", bubbles: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "+", code: "NumpadAdd", bubbles: true }));
          await wait(30);
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Unidentified", code: "NumpadSubtract", bubbles: true }));
          window.dispatchEvent(new KeyboardEvent("keyup", { key: "Unidentified", code: "NumpadSubtract", bubbles: true }));
          await wait(40);
          mark();

          const canvas = created.getCanvas();
          const box = canvas.getBoundingClientRect();
          canvas.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1, clientX: box.left + 40, clientY: box.top + 40, button: 0 }));
          canvas.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 1, clientX: box.left + 80, clientY: box.top + 70, button: 0 }));
          window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1, clientX: -20, clientY: -20, button: 0 }));
          created.getCanvasContainer().dispatchEvent(new PointerEvent("lostpointercapture", { bubbles: true, pointerId: 1 }));
          await wait(20);
          const afterDrag = camera!.view.zoom;
          wheel(120);
          await wait(40);
          mark();
          if (!(camera!.view.zoom < afterDrag - 0.02) && afterDrag > camera!.view.minZoom + 0.2) {
            stuck += 1;
            failures.push("zoom after lost pointer stuck");
          }

          window.dispatchEvent(new Event("blur"));
          document.dispatchEvent(new Event("visibilitychange"));
          await wait(20);
          const beforeBlurOut = camera!.view.zoom;
          wheel(120);
          await wait(40);
          if (!(camera!.view.zoom < beforeBlurOut - 0.02) && beforeBlurOut > camera!.view.minZoom + 0.2) {
            failures.push("zoom after blur stuck");
          }

          for (let i = 0; i < 40; i++) wheel(-120);
          await wait(120);
          mark();
          const atMax = camera!.view.zoom;
          if (atMax > camera!.view.maxZoom + 0.15) failures.push(`zoom passed max ${atMax}`);
          for (let i = 0; i < 80; i++) wheel(120);
          await wait(200);
          mark();
          const zoomOutFromMax = camera!.view.zoom <= camera!.view.minZoom + 0.35;
          if (!zoomOutFromMax) failures.push(`zoom out from max ended at ${camera!.view.zoom}`);

          for (let i = 0; i < 80; i++) wheel(-120);
          await wait(200);
          mark();
          const zoomInFromMin = camera!.view.zoom >= camera!.view.maxZoom - 0.35;
          if (!zoomInFromMin) failures.push(`zoom in from min ended at ${camera!.view.zoom}`);

          const mixedMs = opts?.mixedMs ?? 0;
          const mixedEnd = performance.now() + mixedMs;
          let n = 0;
          while (performance.now() < mixedEnd) {
            wheel(n % 3 === 0 ? 120 : -80, n % 5 === 0 ? { ctrlKey: true } : {});
            n += 1;
            if (n % 20 === 0) {
              mark();
              await wait(16);
            }
          }

          for (const frame of frames) {
            if (!frame.finite) failures.push("non-finite frame");
          }

          const report: LabReport = {
            ok: failures.length === 0 && stuck === 0,
            events: camera!.eventCount,
            stuck,
            recoveries: camera!.recoveryCount,
            frames: frames.length,
            frameMs,
            failures,
            zoomOutFromMax,
            zoomInFromMin,
          };
          setRecoveries(camera!.recoveryCount);
          setStatus(report.ok ? "suite passed" : "suite failed");
          return report;
        },
      };
      window.__cameraLab = api;
    })();

    const id = window.setInterval(() => {
      if (camera) setRecoveries(camera.recoveryCount);
    }, 500);

    return () => {
      dead = true;
      window.clearInterval(id);
      camera?.dispose();
      map?.remove();
      delete window.__cameraLab;
      delete window.__cam;
    };
  }, []);

  return (
    <main style={{ height: "100dvh", margin: 0, background: "#070b12", color: "#d7e2f0", fontFamily: "sans-serif" }}>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      <div style={{ position: "absolute", left: 12, top: 12, zIndex: 2, background: "rgba(7,11,18,0.92)", padding: "8px 10px", border: "1px solid #243044" }}>
        <strong>Camera lab</strong>
        <div>{status}</div>
        <div>Recoveries {recoveries}</div>
        <button type="button" onClick={() => void window.__cameraLab?.runSuite({ mixedMs: 2000 })}>
          Run suite
        </button>
      </div>
    </main>
  );
}
