import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { dayNightGeoJson } from "@/lib/day-night";

export const DAY_NIGHT_LAYER_IDS = [
  "day-night-fill",
  "day-night-terminator-glow",
  "day-night-terminator",
] as const;

export function attachDayNightLayers(map: MapLibreMap) {
  if (map.getSource("day-night")) return;
  const dn = dayNightGeoJson();
  map.addSource("day-night", { type: "geojson", data: dn });
  map.addLayer({
    id: "day-night-fill",
    type: "fill",
    source: "day-night",
    filter: ["==", ["get", "layer"], "night"],
    paint: {
      "fill-color": "rgba(1,4,18,0.62)",
      "fill-opacity": 0.85,
    },
  });
  map.addLayer({
    id: "day-night-terminator-glow",
    type: "line",
    source: "day-night",
    filter: ["==", ["get", "layer"], "terminator"],
    paint: {
      "line-color": "rgba(94,234,212,0.45)",
      "line-width": ["interpolate", ["linear"], ["zoom"], 2, 3, 6, 5, 12, 8],
      "line-blur": 2.5,
      "line-opacity": 0.5,
    },
  });
  map.addLayer({
    id: "day-night-terminator",
    type: "line",
    source: "day-night",
    filter: ["==", ["get", "layer"], "terminator"],
    paint: {
      "line-color": "rgba(251,191,36,0.85)",
      "line-width": ["interpolate", ["linear"], ["zoom"], 2, 1.2, 6, 2, 12, 3],
      "line-blur": 0.6,
      "line-opacity": 0.9,
    },
  });
}

export function setDayNightVisible(map: MapLibreMap, visible: boolean) {
  for (const id of DAY_NIGHT_LAYER_IDS) {
    if (!map.getLayer(id)) continue;
    map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  }
}

export function refreshDayNightData(map: MapLibreMap) {
  const src = map.getSource("day-night") as GeoJSONSource | undefined;
  src?.setData(dayNightGeoJson());
}
