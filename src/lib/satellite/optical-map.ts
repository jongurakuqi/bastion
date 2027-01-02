/** Sentinel-2 optical raster for a requested Hyperion image. The camera is not moved here. */

import type { Map as MapLibreMap } from "maplibre-gl";

export const OPTICAL_SOURCE = "hyperion-optical";
export const OPTICAL_LAYER = "hyperion-optical";

export type OpticalMapView = {
  date: string;
  maxZoom: number;
};

const pending = new WeakMap<MapLibreMap, OpticalMapView | null>();
const waiting = new WeakSet<MapLibreMap>();
const applied = new WeakMap<MapLibreMap, string>();

function styleHasLayers(map: MapLibreMap): boolean {
  return (map.getStyle()?.layers?.length ?? 0) > 0;
}

function beforeId(map: MapLibreMap): string | undefined {
  const layers = map.getStyle()?.layers ?? [];
  // Sit above the close land fill and under borders, coasts, streets, and labels.
  return (
    layers.find((layer) => layer.id === "geo-border-10")?.id ??
    layers.find((layer) => layer.id === "geo-coast-10")?.id ??
    layers.find((layer) => layer.id.startsWith("geo-coast-") && !layer.id.includes("glow"))?.id
  );
}

export function syncOpticalLayer(map: MapLibreMap, view: OpticalMapView | null) {
  pending.set(map, view);
  if (!styleHasLayers(map)) {
    if (!waiting.has(map)) {
      waiting.add(map);
      const resume = () => {
        waiting.delete(map);
        syncOpticalLayer(map, pending.get(map) ?? null);
      };
      map.once("idle", resume);
      map.once("load", resume);
    }
    return;
  }
  const latest = pending.get(map) ?? null;
  const key = latest ? `${latest.date}|${latest.maxZoom}` : "";
  if (applied.get(map) === key && Boolean(map.getLayer(OPTICAL_LAYER)) === Boolean(latest)) return;
  if (!latest) {
    if (map.getLayer(OPTICAL_LAYER)) map.removeLayer(OPTICAL_LAYER);
    if (map.getSource(OPTICAL_SOURCE)) map.removeSource(OPTICAL_SOURCE);
    applied.set(map, "");
    return;
  }
  if (map.getLayer(OPTICAL_LAYER)) map.removeLayer(OPTICAL_LAYER);
  if (map.getSource(OPTICAL_SOURCE)) map.removeSource(OPTICAL_SOURCE);
  applied.set(map, key);
  map.addSource(OPTICAL_SOURCE, {
    type: "raster",
    tiles: [`/api/tiles/optical/sentinel-2/${encodeURIComponent(latest.date)}/{z}/{x}/{y}`],
    tileSize: 256,
    maxzoom: latest.maxZoom,
    attribution: "Contains modified Copernicus Sentinel data",
  });
  map.addLayer(
    {
      id: OPTICAL_LAYER,
      type: "raster",
      source: OPTICAL_SOURCE,
      paint: { "raster-opacity": 1, "raster-fade-duration": 120 },
    },
    beforeId(map),
  );
}
