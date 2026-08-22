/**
 * MapLibre style for civilian preparedness operational picture.
 * Inherits Maritime C2 look: dark nolabels basemap + restrained labels.
 */

import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

export const PREPAREDNESS_STYLE: StyleSpecification = {
  version: 8,
  name: "Preparedness Dark C2",
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    "carto-dark": {
      type: "raster",
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
        "https://b.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
        "https://c.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}@2x.png",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors © CARTO",
    },
    "maplibre-demotiles": {
      type: "vector",
      url: "https://demotiles.maplibre.org/tiles/tiles.json",
    },
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": "#04060a" },
    },
    {
      id: "carto-dark-raster",
      type: "raster",
      source: "carto-dark",
      paint: {
        "raster-opacity": 1,
        "raster-saturation": -0.1,
        "raster-contrast": 0.05,
        "raster-brightness-min": 0.02,
        "raster-brightness-max": 0.88,
      },
    },
    {
      id: "countries-outline",
      type: "line",
      source: "maplibre-demotiles",
      "source-layer": "countries",
      maxzoom: 7,
      paint: {
        "line-color": "#2a3a52",
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 0.35, 4, 0.7, 7, 1.0],
        "line-opacity": 0.45,
      },
    },
    {
      id: "countries-label",
      type: "symbol",
      source: "maplibre-demotiles",
      "source-layer": "centroids",
      maxzoom: 5,
      layout: {
        "text-field": ["coalesce", ["get", "ABBREV"], ["get", "NAME"]],
        "text-font": ["Open Sans Regular"],
        "text-size": ["interpolate", ["linear"], ["zoom"], 0, 7, 2, 8, 4, 9],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.08,
        "text-max-width": 8,
      },
      paint: {
        "text-color": "rgba(168, 184, 204, 0.5)",
        "text-halo-color": "rgba(4, 6, 10, 0.75)",
        "text-halo-width": 1,
      },
    } satisfies SymbolLayerSpecification,
  ],
};

/** Incidence heat (region centroids). */
export const REGION_HEAT_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    ["interpolate", ["linear"], ["get", "incidence"], 0, 4, 50, 10, 500, 22],
    4,
    ["interpolate", ["linear"], ["get", "incidence"], 0, 8, 50, 18, 500, 36],
  ] as unknown as ExpressionSpecification,
  "circle-color": [
    "interpolate",
    ["linear"],
    ["get", "incidence"],
    0,
    "#1e3a5f",
    10,
    "#0d9488",
    50,
    "#eab308",
    200,
    "#ea580c",
    500,
    "#dc2626",
  ],
  "circle-opacity": 0.75,
  "circle-blur": 0.4,
  "circle-pitch-alignment": "map",
};

export const HOSPITAL_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 3, 4, 5, 8, 8],
  "circle-color": [
    "interpolate",
    ["linear"],
    ["get", "stress"],
    0,
    "#5eead4",
    0.5,
    "#fbbf24",
    0.85,
    "#f87171",
  ],
  "circle-stroke-color": "#0b1218",
  "circle-stroke-width": 1,
  "circle-opacity": 0.95,
};

/** Global hospital sample — unclustered points (stress-neutral teal). */
export const GLOBAL_HOSPITAL_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 2.5, 5, 4, 10, 7],
  "circle-color": "#5eead4",
  "circle-stroke-color": "#0b1218",
  "circle-stroke-width": 0.8,
  "circle-opacity": 0.9,
};

export const HOSPITAL_CLUSTER_PAINT: CircleLayerSpecification["paint"] = {
  "circle-color": [
    "step",
    ["get", "point_count"],
    "#0f766e",
    25,
    "#14b8a6",
    100,
    "#5eead4",
  ],
  "circle-radius": ["step", ["get", "point_count"], 14, 25, 18, 100, 24],
  "circle-opacity": 0.85,
  "circle-stroke-color": "#042f2e",
  "circle-stroke-width": 1.5,
};

export const HOSPITAL_CLUSTER_COUNT_LAYOUT: SymbolLayerSpecification["layout"] = {
  "text-field": ["get", "point_count_abbreviated"],
  "text-font": ["Open Sans Regular"],
  "text-size": 11,
};

export const HOSPITAL_CLUSTER_COUNT_PAINT: SymbolLayerSpecification["paint"] = {
  "text-color": "#041016",
};

export const SUPPLY_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 3.5, 4, 6, 8, 9],
  "circle-color": "#60a5fa",
  "circle-opacity": 0.85,
  "circle-stroke-color": "#1e3a5f",
  "circle-stroke-width": 1.2,
};
