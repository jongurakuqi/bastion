/**
 * MapLibre style for civilian preparedness operational picture.
 * Inherits Maritime C2 look: dark nolabels basemap + restrained labels.
 */

import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  LineLayerSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

export const PREPAREDNESS_STYLE: StyleSpecification = {
  version: 8,
  name: "Preparedness Dark C2",
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    // CARTO raster basemaps now return an "API KEY REQUIRED" tile without a key.
    "esri-dark": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 16,
      attribution: "Esri, HERE, Garmin, © OpenStreetMap contributors",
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
      id: "basemap-raster",
      type: "raster",
      source: "esri-dark",
      paint: {
        "raster-opacity": 1,
        "raster-saturation": -0.2,
        "raster-contrast": 0.15,
        "raster-brightness-min": 0.0,
        "raster-brightness-max": 0.55,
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
        "text-font": ["Noto Sans Regular"],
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

/**
 * Prefer feature-state so a ticking sim can recolor dots without rebuilding tiles.
 * The GeoJSON property is the fallback before the first state write.
 */
function liveMetric(name: string): ExpressionSpecification {
  return ["coalesce", ["feature-state", name], ["get", name]] as ExpressionSpecification;
}

/** Epidemic heat (region centroids) — keyed on infectious so growth is visible over time. */
export const REGION_HEAT_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    [
      "interpolate",
      ["linear"],
      liveMetric("infectious"),
      0,
      5,
      100,
      12,
      2_000,
      22,
      20_000,
      34,
      100_000,
      48,
    ],
    4,
    [
      "interpolate",
      ["linear"],
      liveMetric("infectious"),
      0,
      9,
      100,
      18,
      2_000,
      32,
      20_000,
      48,
      100_000,
      68,
    ],
  ] as unknown as ExpressionSpecification,
  "circle-color": [
    "interpolate",
    ["linear"],
    liveMetric("infectious"),
    0,
    "#1e3a5f",
    50,
    "#0d9488",
    500,
    "#eab308",
    5_000,
    "#ea580c",
    25_000,
    "#dc2626",
    80_000,
    "#f43f5e",
  ],
  "circle-opacity": [
    "interpolate",
    ["linear"],
    liveMetric("infectious"),
    0,
    0.35,
    50,
    0.7,
    500,
    0.85,
    5_000,
    0.92,
  ],
  "circle-blur": 0.35,
  "circle-pitch-alignment": "map",
  "circle-stroke-color": [
    "interpolate",
    ["linear"],
    liveMetric("infectious"),
    0,
    "rgba(30,58,95,0.2)",
    500,
    "rgba(234,179,8,0.45)",
    20_000,
    "rgba(248,113,113,0.65)",
  ],
  "circle-stroke-width": [
    "interpolate",
    ["linear"],
    liveMetric("infectious"),
    0,
    0,
    100,
    1,
    5_000,
    2.5,
  ],
};

export const HOSPITAL_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    ["interpolate", ["linear"], liveMetric("stress"), 0, 3.5, 0.5, 5.5, 1, 8],
    4,
    ["interpolate", ["linear"], liveMetric("stress"), 0, 5.5, 0.5, 8, 1, 12],
    8,
    ["interpolate", ["linear"], liveMetric("stress"), 0, 8, 0.5, 11, 1, 16],
  ] as unknown as ExpressionSpecification,
  "circle-color": [
    "interpolate",
    ["linear"],
    liveMetric("stress"),
    0,
    "#5eead4",
    0.35,
    "#fbbf24",
    0.65,
    "#fb923c",
    0.85,
    "#f87171",
  ],
  "circle-stroke-color": "#0b1218",
  "circle-stroke-width": 1.2,
  "circle-opacity": 0.98,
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
  "text-font": ["Noto Sans Regular"],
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

/** Major-city hotspots — teal ring; grows slightly when focused. */
export const CITY_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    ["case", ["==", ["get", "focused"], 1], 7, 5],
    6,
    ["case", ["==", ["get", "focused"], 1], 12, 9],
    11,
    ["case", ["==", ["get", "focused"], 1], 16, 12],
  ] as unknown as ExpressionSpecification,
  "circle-color": [
    "case",
    ["==", ["get", "focused"], 1],
    "#5eead4",
    ["==", ["get", "hasScenario"], 1],
    "#14b8a6",
    "#0f766e",
  ],
  "circle-opacity": 0.9,
  "circle-stroke-color": "#042f2e",
  "circle-stroke-width": 1.5,
  "circle-pitch-alignment": "map",
};

export const CITY_HALO_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    ["case", ["==", ["get", "focused"], 1], 14, 10],
    6,
    ["case", ["==", ["get", "focused"], 1], 22, 16],
    11,
    ["case", ["==", ["get", "focused"], 1], 28, 20],
  ] as unknown as ExpressionSpecification,
  "circle-color": "#5eead4",
  "circle-opacity": [
    "case",
    ["==", ["get", "focused"], 1],
    0.28,
    0.12,
  ],
  "circle-blur": 0.6,
  "circle-pitch-alignment": "map",
};

export const CITY_LABEL_LAYOUT: SymbolLayerSpecification["layout"] = {
  "text-field": ["get", "name"],
  "text-font": ["Noto Sans Regular"],
  "text-size": ["interpolate", ["linear"], ["zoom"], 1, 9, 5, 11, 10, 13],
  "text-offset": [0, 1.35],
  "text-anchor": "top",
  "text-optional": true,
  "text-allow-overlap": false,
};

export const CITY_LABEL_PAINT: SymbolLayerSpecification["paint"] = {
  "text-color": "rgba(168, 220, 210, 0.85)",
  "text-halo-color": "rgba(4, 6, 10, 0.8)",
  "text-halo-width": 1.2,
};

/** In-city mobility corridors — animated dash applied at runtime (high-contrast). */
export const MOBILITY_LINE_PAINT: LineLayerSpecification["paint"] = {
  "line-color": [
    "interpolate",
    ["linear"],
    ["get", "flow"],
    0.4,
    "#14b8a6",
    0.7,
    "#5eead4",
    1,
    "#ccfbf1",
  ],
  "line-width": [
    "interpolate",
    ["linear"],
    ["zoom"],
    9,
    ["interpolate", ["linear"], ["get", "flow"], 0.4, 2.8, 0.7, 4.2, 1, 5.5],
    12,
    ["interpolate", ["linear"], ["get", "flow"], 0.4, 4.5, 0.7, 6.5, 1, 8.5],
  ] as unknown as ExpressionSpecification,
  "line-opacity": 0.95,
  "line-blur": 0.55,
  "line-dasharray": [0, 1.5, 2],
};

export const MOBILITY_HUB_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 5.5, 12, 9, 14, 12],
  "circle-color": [
    "interpolate",
    ["linear"],
    ["get", "weight"],
    0.5,
    "#14b8a6",
    0.8,
    "#5eead4",
    1,
    "#f0fdfa",
  ],
  "circle-opacity": 0.95,
  "circle-stroke-color": "#042f2e",
  "circle-stroke-width": 1.4,
  "circle-pitch-alignment": "map",
};
