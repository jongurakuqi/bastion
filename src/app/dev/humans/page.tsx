"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

import { MapCamera, MAX_PITCH } from "@/components/preparedness/map-camera";
import { HologramCityLayer } from "@/components/preparedness/HologramCityLayer";
import { mountFigureStage } from "@/components/hologram/figure-gl";
import { MIN_ALT, autoPitch, zoomFor } from "@/lib/camera/rig";
import { FIGURE_HEIGHT_M, FIGURE_PARTS, HUMAN_HOURS, HUMAN_PLACES, buildFigure, streetFigurePixels, type HumanHourId, type HumanPlace } from "@/lib/hologram/figure";
import { PREPAREDNESS_STYLE } from "@/lib/preparedness/map-style";

const mesh = buildFigure();
const streetPx = streetFigurePixels(800);

export default function HumansReview() {
  const mapNode = useRef<HTMLDivElement>(null);
  const stageNode = useRef<HTMLCanvasElement>(null);
  const pixelsNode = useRef<HTMLSpanElement>(null);
  const frameNode = useRef<HTMLSpanElement>(null);
  const cameraRef = useRef<MapCamera | null>(null);
  const holoRef = useRef<HologramCityLayer | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const hourRef = useRef<HumanHourId>("0830");
  const [ready, setReady] = useState(false);
  const [placeId, setPlaceId] = useState<HumanPlace["id"]>("midtown");
  const [hourId, setHourId] = useState<HumanHourId>("0830");

  useEffect(() => {
    const node = mapNode.current;
    const stage = stageNode.current;
    if (!node || !stage) return;
    let cancelled = false;
    const stopStage = mountFigureStage(stage, (ms) => {
      const el = frameNode.current;
      if (!el) return;
      el.textContent = ms < 0 ? "no WebGL2" : ms.toFixed(2);
    });

    void (async () => {
      // MapLibre touches window, so it loads after mount, same as the preparedness map.
      const mod = await import("maplibre-gl");
      if (cancelled || !mapNode.current) return;
      const maplibregl = mod.default;
      const place = HUMAN_PLACES[0]!;
      const pitch = autoPitch(MIN_ALT);
      const height = mapNode.current.clientHeight || 800;
      const map = new maplibregl.Map({
        container: mapNode.current,
        style: PREPAREDNESS_STYLE,
        center: [place.lng, place.lat],
        zoom: zoomFor(MIN_ALT, place.lat, pitch, height),
        bearing: 0,
        pitch,
        maxPitch: MAX_PITCH,
        maxZoom: 22,
        attributionControl: { compact: true },
        // The review shot reads the canvas after the frame. Without this the buffer is cleared.
        canvasContextAttributes: { preserveDrawingBuffer: true },
      });
      if (cancelled) {
        map.remove();
        return;
      }
      mapRef.current = map;
      const camera = new MapCamera(map);
      cameraRef.current = camera;
      const holo = new HologramCityLayer({
        world: () => null,
        onSelect: () => undefined,
        onPerson: () => undefined,
        container: map.getContainer(),
        clockSec: () => {
          const hour = HUMAN_HOURS.find((item) => item.id === hourRef.current) ?? HUMAN_HOURS[0]!;
          return hour.hour * 3600;
        },
      });
      holo.forceHour = HUMAN_HOURS[0]!.hour;
      holoRef.current = holo;
      let started = false;
      const start = () => {
        if (started || cancelled || !map.isStyleLoaded()) return;
        started = true;
        holo.onFigurePixels = (px) => {
          const el = pixelsNode.current;
          if (el) el.textContent = px.toFixed(0);
        };
        holo.setFigure(mesh);
        map.addLayer(holo);
        if (new URLSearchParams(window.location.search).has("debug")) {
          (window as unknown as { __holo?: HologramCityLayer }).__holo = holo;
        }
        setReady(true);
      };
      map.on("load", start);
      start();
    })();

    return () => {
      cancelled = true;
      stopStage();
      cameraRef.current?.dispose();
      cameraRef.current = null;
      holoRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const place = HUMAN_PLACES.find((item) => item.id === placeId);
    const camera = cameraRef.current;
    if (!place || !camera) return;
    camera.flyTo({ lng: place.lng, lat: place.lat, heading: 0, pitch: autoPitch(MIN_ALT) }, MIN_ALT, 0);
  }, [placeId, ready]);

  useEffect(() => {
    hourRef.current = hourId;
    if (!ready) return;
    const hour = HUMAN_HOURS.find((item) => item.id === hourId);
    const holo = holoRef.current;
    if (!hour || !holo) return;
    holo.forceHour = hour.hour;
  }, [hourId, ready]);

  const place = HUMAN_PLACES.find((item) => item.id === placeId) ?? HUMAN_PLACES[0]!;
  const hour = HUMAN_HOURS.find((item) => item.id === hourId) ?? HUMAN_HOURS[0]!;

  return (
    <main
      data-place={place.id}
      data-hour={hour.label}
      data-verts={mesh.verts.length / 4}
      data-parts={FIGURE_PARTS}
      style={{ height: "100vh", display: "grid", gridTemplateRows: "auto minmax(0, 1fr)", background: "#070b0d", color: "#e7fff8" }}
    >
      <header style={{ padding: "16px 20px 12px" }}>
        <h1 style={{ fontSize: 22, fontWeight: 560, margin: "0 0 6px" }}>Hologram humans</h1>
        <p style={{ margin: 0, maxWidth: 760, color: "#9eb0b8" }}>
          One generated figure, {FIGURE_HEIGHT_M.toFixed(2)} m, drawn with the city fill and wire. The hour is the city clock. The figure stays standing.
        </p>
        <p style={{ margin: "6px 0 12px", maxWidth: 760, color: "#9eb0b8" }}>
          Closest camera altitude is {MIN_ALT} m, so on an 800 px viewport the figure is about {streetPx.toFixed(0)} px on the map. The panel is the same mesh, held still.
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {HUMAN_PLACES.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === placeId} onClick={() => setPlaceId(item.id)} style={{ minHeight: 44, padding: "0 14px" }}>
              {item.name}
            </button>
          ))}
          {HUMAN_HOURS.map((item) => (
            <button key={item.id} type="button" aria-pressed={item.id === hourId} onClick={() => setHourId(item.id)} style={{ minHeight: 44, padding: "0 14px" }}>
              {item.label}
            </button>
          ))}
        </div>
        <p style={{ margin: "10px 0 0", fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: 12, color: "#c5d5dc" }}>
          {place.name} {hour.label}. {mesh.verts.length / 4} verts. {mesh.fill.length / 3} tris. Map <span ref={pixelsNode}>0</span> px. Stage <span ref={frameNode}>...</span> ms.
        </p>
      </header>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) 300px", minHeight: 0 }}>
        <div ref={mapNode} style={{ minHeight: 0 }} />
        <canvas ref={stageNode} aria-label="Light figure" style={{ width: "100%", height: "100%", display: "block" }} />
      </div>
    </main>
  );
}
