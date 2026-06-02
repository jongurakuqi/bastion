"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

const ESRI_SAT =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

type Props = {
  lat: number;
  lng: number;
  name: string;
  onClose: () => void;
};

function CityZoomMapInner({ lat, lng, name, onClose }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);

  useEffect(() => {
    if (!host.current) return;
    let cancelled = false;

    import("maplibre-gl").then((maplibregl) => {
      if (cancelled || !host.current) return;
      mapRef.current?.remove();
      const map = new maplibregl.Map({
        container: host.current,
        style: {
          version: 8,
          sources: {
            satellite: {
              type: "raster",
              tiles: [ESRI_SAT],
              tileSize: 256,
            },
          },
          layers: [{ id: "satellite", type: "raster", source: "satellite" }],
        },
        center: [lng, lat],
        zoom: 15,
        pitch: 60,
        bearing: -20,
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
      mapRef.current = map;
    });

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [lat, lng]);

  return (
    <div className="fixed inset-0 top-12 z-50 flex flex-col bg-black md:top-14">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-[10px] uppercase tracking-widest text-white/40">Satellite view</p>
          <p className="font-mono text-lg text-white">{name}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full bg-white/10 px-4 py-2 font-mono text-xs text-white hover:bg-white/20"
        >
          ← Back to globe
        </button>
      </div>
      <div ref={host} className="min-h-0 flex-1" />
    </div>
  );
}

export default dynamic(() => Promise.resolve(CityZoomMapInner), { ssr: false });
