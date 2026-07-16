import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { CircleLayerSpecification } from "maplibre-gl";
import { conflictsToGeoJson } from "@/lib/global-conflicts";
import { registerConflictWarningIcons } from "@/lib/conflict-map-icons";

type CirclePaint = CircleLayerSpecification["paint"];

export const CONFLICT_LAYER_IDS = ["conflict-glow", "conflict-icons"] as const;

/** Keep war / conflict emblems above day-night, cables, and async country polygons. */
export function pinConflictLayersOnTop(map: MapLibreMap): void {
  for (const id of CONFLICT_LAYER_IDS) {
    if (!map.getLayer(id)) continue;
    try {
      map.moveLayer(id);
    } catch {
      /* layer may already be top */
    }
  }
}

export function attachConflictLayers(map: MapLibreMap): void {
  registerConflictWarningIcons(map);

  if (!map.getSource("conflicts")) {
    map.addSource("conflicts", {
      type: "geojson",
      data: conflictsToGeoJson(),
      promoteId: "id",
    });
  } else {
    const src = map.getSource("conflicts") as GeoJSONSource;
    src.setData(conflictsToGeoJson());
  }

  if (!map.getLayer("conflict-glow")) {
    map.addLayer({
      id: "conflict-glow",
      type: "circle",
      source: "conflicts",
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          2,
          ["case", ["==", ["get", "severity"], "war"], 14, 10],
          8,
          ["case", ["==", ["get", "severity"], "war"], 22, 16],
          14,
          ["case", ["==", ["get", "severity"], "war"], 28, 22],
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": [
          "case",
          ["boolean", ["feature-state", "selected"], false],
          0.5,
          ["boolean", ["feature-state", "hover"], false],
          0.4,
          ["==", ["get", "severity"], "war"],
          0.32,
          0.2,
        ],
        "circle-blur": 0.55,
      } as CirclePaint,
    });
  }

  if (!map.getLayer("conflict-icons")) {
    map.addLayer({
      id: "conflict-icons",
      type: "symbol",
      source: "conflicts",
      layout: {
        "icon-image": ["get", "iconId"],
        "icon-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          1,
          ["case", ["==", ["get", "severity"], "war"], 0.95, 0.65],
          4,
          ["case", ["==", ["get", "severity"], "war"], 1.15, 0.85],
          8,
          [
            "case",
            ["==", ["get", "severity"], "war"],
            [
              "case",
              ["boolean", ["feature-state", "selected"], false],
              1.45,
              ["boolean", ["feature-state", "hover"], false],
              1.32,
              1.22,
            ],
            [
              "case",
              ["boolean", ["feature-state", "selected"], false],
              1.12,
              ["boolean", ["feature-state", "hover"], false],
              1.04,
              1,
            ],
          ],
        ],
        "icon-allow-overlap": true,
        "icon-ignore-placement": true,
        "icon-pitch-alignment": "viewport",
        "icon-rotation-alignment": "viewport",
        "text-field": ["upcase", ["get", "name"]],
        "text-size": ["interpolate", ["linear"], ["zoom"], 1, 7, 4, 9, 8, 11],
        "text-offset": [0, 1.5],
        "text-anchor": "top",
        "text-letter-spacing": 0.1,
        "text-allow-overlap": false,
        "text-optional": true,
        "text-pitch-alignment": "viewport",
      },
      paint: {
        "text-color": ["get", "color"],
        "text-halo-color": "#000000",
        "text-halo-width": 1.5,
        "text-opacity": 0.92,
      },
    });
  }

  pinConflictLayersOnTop(map);
}
