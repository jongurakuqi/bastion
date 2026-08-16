/**
 * MapLibre style + layer specs for the wargame operational picture.
 *
 * Basemap: CARTO Dark Matter *without* baked-in labels (those dominate the
 * picture and read as consumer-map, not C2). Street depth remains at high
 * zoom. Country names are drawn as a separate, deliberately small symbol
 * layer for strategic orientation only.
 */

import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  LineLayerSpecification,
  StyleSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";
import { NATION_COLOR } from "./nations";

export const WARGAME_STYLE: StyleSpecification = {
  version: 8,
  name: "Wargame Dark C2",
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
      paint: {
        "background-color": "#04060a",
      },
    },
    {
      id: "carto-dark-raster",
      type: "raster",
      source: "carto-dark",
      paint: {
        "raster-opacity": 1,
        "raster-saturation": -0.12,
        "raster-contrast": 0.06,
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
        "text-size": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          7,
          2,
          8,
          4,
          9,
        ],
        "text-transform": "uppercase",
        "text-letter-spacing": 0.08,
        "text-max-width": 8,
        "text-allow-overlap": false,
        "text-ignore-placement": false,
        "symbol-sort-key": ["length", ["coalesce", ["get", "NAME"], ""]],
      },
      paint: {
        "text-color": "rgba(168, 184, 204, 0.55)",
        "text-halo-color": "rgba(4, 6, 10, 0.75)",
        "text-halo-width": 1,
        "text-opacity": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          0.45,
          3,
          0.55,
          5,
          0.25,
        ],
      },
    } satisfies SymbolLayerSpecification,
  ],
} as StyleSpecification;

export function nationColorExpr(kind: "primary" | "glow"): ExpressionSpecification {
  const cases: unknown[] = ["match", ["get", "nation"]];
  for (const [nation, colors] of Object.entries(NATION_COLOR)) {
    cases.push(nation);
    cases.push(colors[kind]);
  }
  cases.push("#a1a5b7");
  return cases as unknown as ExpressionSpecification;
}

const launcherRadius = (
  atZ0: Record<string, number>,
  atZ4: Record<string, number>,
  atZ8: Record<string, number>
): ExpressionSpecification => {
  const kindMatch = (m: Record<string, number>) => [
    "match",
    ["get", "kind"],
    "silo",
    m.silo,
    "ssbn_base",
    m.ssbn_base,
    "ssbn_patrol_zone",
    m.ssbn_patrol_zone,
    "bomber_base",
    m.bomber_base,
    "mobile",
    m.mobile,
    m.other,
  ];
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    kindMatch(atZ0),
    4,
    kindMatch(atZ4),
    8,
    kindMatch(atZ8),
  ] as unknown as ExpressionSpecification;
};

export const LAUNCHER_GLOW_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": launcherRadius(
    { silo: 6, ssbn_base: 7, ssbn_patrol_zone: 18, bomber_base: 7, mobile: 6, other: 5 },
    { silo: 10, ssbn_base: 12, ssbn_patrol_zone: 32, bomber_base: 11, mobile: 10, other: 8 },
    { silo: 16, ssbn_base: 18, ssbn_patrol_zone: 48, bomber_base: 16, mobile: 14, other: 12 }
  ),
  "circle-color": nationColorExpr("glow"),
  "circle-opacity": [
    "match",
    ["get", "kind"],
    "ssbn_patrol_zone",
    0.08,
    0.22,
  ],
  "circle-blur": 0.8,
  "circle-pitch-alignment": "map",
};

export const LAUNCHER_DOT_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": launcherRadius(
    { silo: 2.2, ssbn_base: 2.6, ssbn_patrol_zone: 0, bomber_base: 2.4, mobile: 2, other: 2 },
    { silo: 3.4, ssbn_base: 4, ssbn_patrol_zone: 0, bomber_base: 3.6, mobile: 3, other: 3 },
    { silo: 5, ssbn_base: 6, ssbn_patrol_zone: 0, bomber_base: 5.5, mobile: 4.5, other: 4.5 }
  ),
  "circle-color": nationColorExpr("primary"),
  "circle-opacity": 0.95,
  "circle-stroke-color": "#0b1218",
  "circle-stroke-width": 1,
  "circle-stroke-opacity": 0.8,
  "circle-pitch-alignment": "map",
};

export const TRAJECTORY_PLAN_PAINT: LineLayerSpecification["paint"] = {
  "line-color": nationColorExpr("primary"),
  "line-width": 1.25,
  "line-opacity": 0.32,
  "line-dasharray": [2, 3],
};

export const TRAJECTORY_TRAIL_PAINT: LineLayerSpecification["paint"] = {
  "line-color": nationColorExpr("primary"),
  "line-width": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    1.6,
    4,
    2.4,
    8,
    3.2,
    12,
    4,
  ],
  "line-opacity": 0.92,
};

export const TRAJECTORY_GLOW_PAINT: LineLayerSpecification["paint"] = {
  "line-color": nationColorExpr("glow"),
  "line-width": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    4,
    4,
    7,
    8,
    10,
    12,
    14,
  ],
  "line-opacity": 0.35,
  "line-blur": 1.2,
};

const phaseRadius = (
  atZ0: { boost: number; terminal: number; coast: number },
  atZ4: { boost: number; terminal: number; coast: number },
  atZ8: { boost: number; terminal: number; coast: number }
): ExpressionSpecification => {
  const m = (v: { boost: number; terminal: number; coast: number }) => [
    "match",
    ["get", "phase"],
    "boost",
    v.boost,
    "terminal",
    v.terminal,
    v.coast,
  ];
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    m(atZ0),
    4,
    m(atZ4),
    8,
    m(atZ8),
  ] as unknown as ExpressionSpecification;
};

export const MISSILE_HEAD_GLOW_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": phaseRadius(
    { boost: 14, terminal: 16, coast: 10 },
    { boost: 22, terminal: 26, coast: 18 },
    { boost: 32, terminal: 40, coast: 26 }
  ),
  "circle-color": nationColorExpr("glow"),
  "circle-opacity": 0.55,
  "circle-blur": 1.2,
  "circle-pitch-alignment": "map",
};

export const MISSILE_HEAD_DOT_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": phaseRadius(
    { boost: 3.5, terminal: 4, coast: 2.6 },
    { boost: 5, terminal: 5.5, coast: 3.8 },
    { boost: 7, terminal: 8, coast: 5.4 }
  ),
  "circle-color": [
    "match",
    ["get", "phase"],
    "boost",
    "#ffe08a",
    "terminal",
    "#ffd0d0",
    "#ffffff",
  ],
  "circle-opacity": 1,
  "circle-stroke-color": nationColorExpr("primary"),
  "circle-stroke-width": 1.5,
  "circle-stroke-opacity": 1,
  "circle-pitch-alignment": "map",
};

export const MIRV_SPREAD_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    2,
    4,
    3,
    8,
    4.5,
  ],
  "circle-color": "#ffe08a",
  "circle-opacity": 0.9,
  "circle-stroke-color": nationColorExpr("primary"),
  "circle-stroke-width": 1,
  "circle-stroke-opacity": 1,
  "circle-blur": 0.2,
  "circle-pitch-alignment": "map",
};

export const IMPACT_BURST_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    8,
    4,
    16,
    8,
    28,
  ],
  "circle-color": nationColorExpr("glow"),
  "circle-opacity": 0.35,
  "circle-blur": 0.9,
  "circle-pitch-alignment": "map",
};

export const IMPACT_MARK_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0,
    3,
    4,
    5,
    8,
    7,
  ],
  "circle-color": nationColorExpr("primary"),
  "circle-opacity": 0.95,
  "circle-stroke-color": "#ffffff",
  "circle-stroke-width": 1,
  "circle-stroke-opacity": 0.7,
  "circle-pitch-alignment": "map",
};
