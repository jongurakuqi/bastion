"use client";

import { useEffect, useRef } from "react";
import maplibregl, { type Map as MapLibreMap } from "maplibre-gl";

import { gibsTileUrl } from "@/lib/gibs/map-layer";

type Props = {
  main: MapLibreMap | null;
  layerId: string;
  date: string;
  maxZoom: number;
  split: number;
};

/** A second map, clipped to the left of the divider. It follows the main camera and never moves it. */
export default function GibsCompare({ main, layerId, date, maxZoom, split }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  useEffect(() => {
    if (!main || !hostRef.current) return;
    const compare = new maplibregl.Map({
      container: hostRef.current,
      style: {
        version: 8,
        sources: {
          gibs: {
            type: "raster",
            tiles: [gibsTileUrl(layerId, date)],
            tileSize: 256,
            maxzoom: maxZoom,
          },
        },
        layers: [{ id: "gibs", type: "raster", source: "gibs", paint: { "raster-fade-duration": 0 } }],
      },
      interactive: false,
      attributionControl: false,
      center: main.getCenter(),
      zoom: main.getZoom(),
      bearing: main.getBearing(),
      pitch: main.getPitch(),
    });
    mapRef.current = compare;
    const sync = () => {
      compare.jumpTo({
        center: main.getCenter(),
        zoom: main.getZoom(),
        bearing: main.getBearing(),
        pitch: main.getPitch(),
      });
    };
    main.on("move", sync);
    return () => {
      main.off("move", sync);
      compare.remove();
      mapRef.current = null;
    };
  }, [main, layerId, date, maxZoom]);

  return (
    <div className="sat-compare" style={{ width: `${Math.round(split * 100)}%` }} aria-hidden>
      <div ref={hostRef} className="sat-compare-map" />
      <span className="sat-compare-label">{date === "default" ? "Base" : date}</span>
    </div>
  );
}
