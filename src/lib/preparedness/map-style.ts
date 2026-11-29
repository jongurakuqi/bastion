/**
 * MapLibre style for the preparedness picture. The view is the hologram the whole way down:
 * globe, continent, country, a part of a state, then the city and its streets.
 */

import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  LineLayerSpecification,
  Map as MapLibreMap,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

import { GEO_COLORS, GEO_SOURCES, groundLayers, labelLayers } from "@/lib/geo/geo-style";

// Declared before the style, which calls holoNativeLayers() while it is being built.
const HOLO_FADE = (a: number, b: number, c: number, d: number, peak = 1): ExpressionSpecification =>
  ["interpolate", ["linear"], ["zoom"], a, 0, b, peak, c, peak, d, 0] as ExpressionSpecification;

const ROAD_CLASSES = ["motorway", "trunk", "primary", "secondary", "tertiary", "minor", "service"];

export const PREPAREDNESS_STYLE: StyleSpecification = {
  version: 8,
  name: "Preparedness Dark C2",
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    // Roads, water and parks for the middle distance, drawn in the hologram palette. The city
    // view itself (HologramCityLayer) reads the same tiles through its own worker.
    ofm: {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
      attribution:
        '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    },
    ...GEO_SOURCES,
  },
  layers: [
    {
      id: "background",
      type: "background",
      paint: { "background-color": GEO_COLORS.ocean },
    },
    ...holoWash(),
    ...groundLayers(),
    // Streets sit on the land, and names sit on the streets.
    ...holoStreetLayers(),
    ...labelLayers(),
  ],
};

/* -- Hologram look for the middle distance (zoom ~8.5 to 12.8) --------------------------- */

/** A faint wash under the land. It never covers the countries. */
function holoWash(): StyleSpecification["layers"] {
  return [
    {
      id: "holo-bg",
      type: "background",
      paint: {
        "background-color": "#02040c",
        "background-opacity": ["interpolate", ["linear"], ["zoom"], 8.2, 0, 10.6, 0.18, 12.4, 0.22, 14.2, 0],
      },
    },
  ];
}

/** Roads and water in the hologram palette. They load early and stay until the city mesh covers them. */
function holoStreetLayers(): StyleSpecification["layers"] {
  return [
    {
      id: "holo-water",
      type: "fill",
      source: "ofm",
      "source-layer": "water",
      minzoom: 4,
      paint: { "fill-color": "#071422", "fill-opacity": HOLO_FADE(6.0, 7.6, 14.8, 16.2, 0.72) },
    },
    {
      id: "holo-park",
      type: "fill",
      source: "ofm",
      "source-layer": "landcover",
      minzoom: 5,
      filter: ["in", ["get", "class"], ["literal", ["wood", "grass", "farmland"]]] as unknown as ExpressionSpecification,
      paint: { "fill-color": "#0c1c16", "fill-opacity": HOLO_FADE(6.6, 8.2, 14.6, 16, 0.55) },
    },
    {
      id: "holo-waterway",
      type: "line",
      source: "ofm",
      "source-layer": "waterway",
      minzoom: 6,
      paint: {
        "line-color": "#1c3c55",
        "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.6, 14, 2.4],
        "line-opacity": HOLO_FADE(6.8, 8.4, 14.8, 16.2, 0.8),
      },
    },
    {
      id: "holo-roads",
      type: "line",
      source: "ofm",
      "source-layer": "transportation",
      minzoom: 5,
      filter: [
        "all",
        ["in", ["get", "class"], ["literal", ROAD_CLASSES]],
        ["!=", ["get", "brunnel"], "tunnel"],
      ] as unknown as ExpressionSpecification,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "match",
          ["get", "class"],
          ["motorway", "trunk"],
          "#8d93a0",
          ["primary", "secondary"],
          "#6d7482",
          "#4e5562",
        ] as unknown as ExpressionSpecification,
        "line-width": [
          "interpolate",
          ["linear"],
          ["zoom"],
          5.5,
          ["match", ["get", "class"], ["motorway", "trunk"], 0.7, ["primary", "secondary"], 0.45, 0.25],
          8.5,
          ["match", ["get", "class"], ["motorway", "trunk"], 1.6, ["primary", "secondary"], 1.05, 0.55],
          13,
          ["match", ["get", "class"], ["motorway", "trunk"], 3.4, ["primary", "secondary"], 2.4, 1.2],
        ] as unknown as ExpressionSpecification,
        "line-blur": 0.35,
        "line-opacity": HOLO_FADE(5.4, 7.2, 15.0, 16.4, 0.92),
      },
    },
    {
      id: "holo-rail",
      type: "line",
      source: "ofm",
      "source-layer": "transportation",
      minzoom: 6,
      filter: ["==", ["get", "class"], "rail"] as unknown as ExpressionSpecification,
      paint: {
        "line-color": "#7d7568",
        "line-width": ["interpolate", ["linear"], ["zoom"], 9.5, 0.6, 13, 1.6],
        "line-dasharray": [3, 2],
        "line-opacity": HOLO_FADE(7.2, 8.8, 14.8, 16.2, 0.7),
      },
    },
  ] as StyleSpecification["layers"];
}

const HOLO_NATIVE_IDS = ["holo-bg", "holo-water", "holo-park", "holo-waterway", "holo-roads", "holo-rail"];

/** The picture is the hologram. These layers stay on. */
export function applyCityStyle(map: MapLibreMap) {
  for (const id of HOLO_NATIVE_IDS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", "visible");
  }
}

/**
 * Prefer feature-state so a ticking sim can recolor dots without rebuilding tiles.
 * The GeoJSON property is the fallback before the first state write.
 */
function liveMetric(name: string): ExpressionSpecification {
  return ["coalesce", ["feature-state", name], ["get", name]] as ExpressionSpecification;
}

/** Operational symbols fade out as the city hologram takes over. */
function liftAway(paint: ExpressionSpecification | number): ExpressionSpecification {
  return ["interpolate", ["linear"], ["zoom"], 8.2, paint, 12.2, 0] as ExpressionSpecification;
}

/** City markers stay off the full globe (it belongs to country names and population), then fade in. */
function cityBand(paint: ExpressionSpecification | number): ExpressionSpecification {
  return ["interpolate", ["linear"], ["zoom"], 2.4, 0, 3.6, paint, 7.6, paint, 12.2, 0] as ExpressionSpecification;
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
  "circle-opacity": liftAway([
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
  ]),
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
  "circle-opacity": liftAway(0.98),
};

export const SUPPLY_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 0, 3.5, 4, 6, 8, 9],
  "circle-color": "#60a5fa",
  "circle-opacity": liftAway(0.85),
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
  "circle-opacity": cityBand(0.9),
  "circle-stroke-opacity": cityBand(1),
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
    "interpolate",
    ["linear"],
    ["zoom"],
    2.4,
    0,
    3.6,
    ["case", ["==", ["get", "focused"], 1], 0.28, 0.12],
    7.6,
    ["case", ["==", ["get", "focused"], 1], 0.28, 0.12],
    11.5,
    0,
  ] as ExpressionSpecification,
  "circle-blur": 0.6,
  "circle-pitch-alignment": "map",
};

/**
 * Label tiers by zoom: countries (0-5), then drill regions (3-9), then cities (4.2 and up).
 * Labels sit above every bubble layer, are placed beside their marker, and the biggest
 * city wins when two collide.
 */
export const CITY_LABEL_LAYOUT: SymbolLayerSpecification["layout"] = {
  "text-field": ["get", "name"],
  "text-font": ["Noto Sans Regular"],
  "text-size": ["interpolate", ["linear"], ["zoom"], 4, 10, 6, 11, 10, 13],
  "text-variable-anchor": ["top", "bottom", "right", "left"],
  "text-radial-offset": 1.3,
  "text-justify": "auto",
  "text-optional": true,
  "text-allow-overlap": false,
  "symbol-sort-key": ["*", -1, ["get", "population"]],
};

export const CITY_LABEL_PAINT: SymbolLayerSpecification["paint"] = {
  "text-opacity": ["interpolate", ["linear"], ["zoom"], 4.2, 0, 5.2, 1, 7.6, 1, 11.5, 0],
  "text-color": "rgba(168, 220, 210, 0.9)",
  "text-halo-color": "rgba(4, 6, 10, 0.85)",
  "text-halo-width": 1.3,
};

export const REGION_LABEL_LAYOUT: SymbolLayerSpecification["layout"] = {
  "text-field": ["get", "name"],
  "text-font": ["Noto Sans Regular"],
  "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 6, 12, 9, 13],
  "text-variable-anchor": ["top", "bottom", "right", "left"],
  "text-radial-offset": 2.6,
  "text-justify": "auto",
  "text-optional": true,
  "text-allow-overlap": false,
};

export const REGION_LABEL_PAINT: SymbolLayerSpecification["paint"] = {
  "text-opacity": ["interpolate", ["linear"], ["zoom"], 2.8, 0, 3.6, 1, 8, 1, 10, 0],
  "text-color": "rgba(252, 211, 140, 0.9)",
  "text-halo-color": "rgba(4, 6, 10, 0.85)",
  "text-halo-width": 1.3,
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
  "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.9, 10.4, 0.28, 12.3, 0],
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
  "circle-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.95, 10.4, 0.3, 12.3, 0],
  "circle-stroke-color": "#042f2e",
  "circle-stroke-width": 1.4,
  "circle-pitch-alignment": "map",
};
