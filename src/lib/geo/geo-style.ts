/**
 * Far-zoom geography: sources and layers.
 *
 * Natural Earth at three scales (1:110m full globe, 1:50m mid, 1:10m close), cross-faded so a
 * border never pops. Thin luminous coastlines, softer internal borders, land a little darker than
 * the ocean glow, a faint graticule, and labels in a strict hierarchy:
 *
 *   continents + the 30 largest countries   (full globe)
 *   more countries fade in while zooming    (ranks 31-70, 71-140, the rest)
 *   regions (admin-1), then cities
 *
 * Labels are one point per country, on its largest polygon (see scripts/build-geo.mjs), so a
 * country with several polygons or overseas territories never gets a second label. MapLibre's
 * collision engine keeps labels off each other and off scenario markers and cluster bubbles.
 * Pure data; no map instance in here.
 */

import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  SourceSpecification,
  SymbolLayerSpecification,
} from "maplibre-gl";

const DIR = "/data/geo";

export const GEO_COLORS = {
  ocean: "#082433",
  land: "#050d14",
  landHover: "rgba(94, 234, 212, 0.14)",
  landSelect: "rgba(94, 234, 212, 0.26)",
  coast: "rgba(122, 244, 228, 0.86)",
  coastGlow: "rgba(94, 234, 212, 0.16)",
  border: "rgba(110, 238, 220, 0.4)",
  graticule: "rgba(94, 234, 212, 0.085)",
  text: "rgba(188, 222, 232, 0.88)",
  textDim: "rgba(150, 190, 204, 0.72)",
  halo: "rgba(3, 8, 12, 0.9)",
} as const;

export type Res = 110 | 50 | 10;

/** Zoom windows: [fade in start, fully in, fade out start, fully out]. */
const WINDOW: Record<Res, [number, number, number, number]> = {
  110: [-1, 0, 2.6, 3.4],
  50: [2.6, 3.4, 7.4, 8.6],
  10: [5.2, 6.6, 13.4, 15.0],
};

/**
 * Land stays up through the next scale. The 1:50m set holds until the 1:10m set is in,
 * and that set holds until the city hologram has taken the picture.
 */
const LAND_WINDOW: Record<Res, [number, number, number, number]> = {
  110: [-1, 0, 2.6, 3.4],
  50: [2.6, 3.4, 7.4, 8.6],
  // The close land stays as the ground under the streets. It lets go only once a
  // neighbourhood is in frame, so the picture never opens onto an empty ocean.
  10: [5.2, 6.6, 15.2, 16.6],
};

type Stop = [number, number];

function windowStops([a, b, c, d]: [number, number, number, number], peak: number): Stop[] {
  const stops: Stop[] = [];
  if (a >= 0) stops.push([a, 0]);
  stops.push([Math.max(b, 0), peak]);
  if (c < 18) stops.push([c, peak], [d, 0]);
  return dedupe(stops);
}

function dedupe(stops: Stop[]): Stop[] {
  const out: Stop[] = [];
  for (const s of stops) if (!out.length || s[0] > out[out.length - 1]![0]) out.push(s);
  return out;
}

function zoomExpr(stops: Stop[]): ExpressionSpecification {
  if (stops.length === 1) return stops[0]![1] as unknown as ExpressionSpecification;
  return ["interpolate", ["linear"], ["zoom"], ...stops.flat()] as unknown as ExpressionSpecification;
}

/** Same zoom curve, but each stop is multiplied by a feature-state flag (selected outlines). */
function gatedZoomExpr(stops: Stop[], flag: string): ExpressionSpecification {
  const on = ["boolean", ["feature-state", flag], false];
  return [
    "interpolate",
    ["linear"],
    ["zoom"],
    ...stops.flatMap(([z, v]) => [z, ["case", on, v, 0]]),
  ] as unknown as ExpressionSpecification;
}

const geojson = (file: string, extra: Record<string, unknown> = {}): SourceSpecification =>
  ({ type: "geojson", data: `${DIR}/${file}`, ...extra }) as SourceSpecification;

export const GEO_SRC = {
  c110: "geo-c110",
  c50: "geo-c50",
  c10: "geo-c10",
  coast110: "geo-coast110",
  coast50: "geo-coast50",
  coast10: "geo-coast10",
  border110: "geo-border110",
  border50: "geo-border50",
  border10: "geo-border10",
  graticule: "geo-graticule",
  continents: "geo-lbl-continents",
  countries: "geo-lbl-countries",
  regions: "geo-lbl-regions",
  places: "geo-lbl-places",
} as const;

/** Sources declared in the style. The 1:10m set is added later by `addDetailGeometry`. */
export const GEO_SOURCES: Record<string, SourceSpecification> = {
  [GEO_SRC.c110]: geojson("countries-110.json", { promoteId: "iso" }),
  [GEO_SRC.c50]: geojson("countries-50.json", { promoteId: "iso" }),
  [GEO_SRC.coast110]: geojson("coast-110.json"),
  [GEO_SRC.coast50]: geojson("coast-50.json"),
  [GEO_SRC.border110]: geojson("borders-110.json"),
  [GEO_SRC.border50]: geojson("borders-50.json"),
  [GEO_SRC.graticule]: geojson("graticule.json"),
  [GEO_SRC.continents]: geojson("label-continents.json"),
  [GEO_SRC.countries]: geojson("label-countries.json"),
  [GEO_SRC.regions]: geojson("label-regions.json"),
  [GEO_SRC.places]: geojson("label-places.json"),
};

export const GEO_DETAIL_SOURCES: Record<string, SourceSpecification> = {
  [GEO_SRC.c10]: geojson("countries-10.json", { promoteId: "iso" }),
  [GEO_SRC.coast10]: geojson("coast-10.json"),
  [GEO_SRC.border10]: geojson("borders-10.json"),
};

const SOURCE_FOR: Record<Res, { country: string; coast: string; border: string }> = {
  110: { country: GEO_SRC.c110, coast: GEO_SRC.coast110, border: GEO_SRC.border110 },
  50: { country: GEO_SRC.c50, coast: GEO_SRC.coast50, border: GEO_SRC.border50 },
  10: { country: GEO_SRC.c10, coast: GEO_SRC.coast10, border: GEO_SRC.border10 },
};

export const GEO_LAND_LAYER: Record<Res, string> = {
  110: "geo-land-110",
  50: "geo-land-50",
  10: "geo-land-10",
};

const STATE_FILL = [
  "case",
  ["boolean", ["feature-state", "selected"], false],
  GEO_COLORS.landSelect,
  ["boolean", ["feature-state", "hover"], false],
  GEO_COLORS.landHover,
  GEO_COLORS.land,
] as unknown as ExpressionSpecification;

const LINE_WIDTH_COAST = ["interpolate", ["linear"], ["zoom"], 0, 0.7, 4, 1.0, 8, 1.4, 12, 1.8] as unknown as ExpressionSpecification;
const LINE_WIDTH_BORDER = ["interpolate", ["linear"], ["zoom"], 0, 0.5, 4, 0.9, 8, 1.5] as unknown as ExpressionSpecification;

/** Geometry layers for one scale: land, soft glow, coast, borders, selection outline. */
export function geometryLayers(res: Res): LayerSpecification[] {
  const src = SOURCE_FOR[res];
  const win = WINDOW[res];
  const land = LAND_WINDOW[res];
  return [
    {
      id: GEO_LAND_LAYER[res],
      type: "fill",
      source: src.country,
      paint: {
        "fill-color": STATE_FILL,
        "fill-opacity": zoomExpr(windowStops(land, 1)),
        "fill-antialias": true,
      },
    },
    {
      id: `geo-border-${res}`,
      type: "line",
      source: src.border,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": GEO_COLORS.border,
        "line-width": LINE_WIDTH_BORDER,
        "line-blur": 0.7,
        // Softer than the coast, and quieter still at full globe.
        "line-opacity": zoomExpr(windowStops(win, 1).map(([z, v]) => [z, v * (z < 1.5 && v > 0 ? 0.55 : 1)] as Stop)),
      },
    },
    {
      id: `geo-coast-glow-${res}`,
      type: "line",
      source: src.coast,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": GEO_COLORS.coastGlow,
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 5, 4, 7, 8, 9] as unknown as ExpressionSpecification,
        "line-blur": 5,
        "line-opacity": zoomExpr(windowStops(win, 1)),
      },
    },
    {
      id: `geo-coast-${res}`,
      type: "line",
      source: src.coast,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": GEO_COLORS.coast,
        "line-width": LINE_WIDTH_COAST,
        "line-blur": 0.3,
        "line-opacity": zoomExpr(windowStops(win, 0.95)),
      },
    },
    {
      id: `geo-select-${res}`,
      type: "line",
      source: src.country,
      layout: { "line-join": "round" },
      paint: {
        "line-color": "#5eead4",
        "line-width": ["interpolate", ["linear"], ["zoom"], 0, 1.2, 6, 2] as unknown as ExpressionSpecification,
        "line-blur": 0.4,
        "line-opacity": gatedZoomExpr(windowStops(land, 0.95), "selected"),
      },
    },
  ];
}

/** Hierarchy: [first rank, last rank, zoom the label starts to appear]. */
const COUNTRY_TIERS: [number, number, number][] = [
  [1, 30, 0],
  [31, 70, 2.1],
  [71, 140, 3.0],
  [141, 400, 4.2],
];

const LABEL_FONT = ["Noto Sans Regular"];

function countryLabel(id: string, filter: FilterSpecification, from: number): SymbolLayerSpecification {
  const k = ["get", "k"];
  return {
    id,
    type: "symbol",
    source: GEO_SRC.countries,
    minzoom: from,
    filter,
    layout: {
      "text-field": ["get", "name"],
      "text-font": LABEL_FONT,
      "text-size": [
        "interpolate",
        ["linear"],
        ["zoom"],
        0,
        ["*", 6.6, k],
        3,
        ["*", 9.4, k],
        6,
        ["*", 12.4, k],
      ] as unknown as ExpressionSpecification,
      "text-transform": "uppercase",
      "text-letter-spacing": ["get", "ls"] as unknown as ExpressionSpecification,
      "text-max-width": 7,
      // If a marker or another name sits on the anchor, slide to the nearest free side.
      "text-variable-anchor": ["center", "top", "bottom", "left", "right"],
      "text-radial-offset": 0.2,
      "text-justify": "auto",
      "text-padding": 3,
      "text-allow-overlap": false,
      "text-ignore-placement": false,
      "symbol-sort-key": ["get", "rank"] as unknown as ExpressionSpecification,
    },
    paint: {
      "text-color": GEO_COLORS.text,
      "text-halo-color": GEO_COLORS.halo,
      "text-halo-width": 1.2,
      // Fades in over a little more than half a zoom level; gives way to regions at close range.
      "text-opacity": zoomExpr(
        dedupe([
          [from, 0],
          [from + 0.7, 1],
          [5.6, 1],
          [7.0, 0],
        ]),
      ),
    },
  };
}

function regionLabel(id: string, minArea: number, maxArea: number, from: number): SymbolLayerSpecification {
  return {
    id,
    type: "symbol",
    source: GEO_SRC.regions,
    minzoom: from,
    filter: ["all", [">=", ["get", "area"], minArea], ["<", ["get", "area"], maxArea]] as FilterSpecification,
    layout: {
      "text-field": ["get", "name"],
      "text-font": LABEL_FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 4, 9, 8, 11.5, 11, 13] as unknown as ExpressionSpecification,
      "text-transform": "uppercase",
      "text-letter-spacing": 0.14,
      "text-max-width": 8,
      "text-variable-anchor": ["center", "top", "bottom", "left", "right"],
      "text-radial-offset": 0.2,
      "text-justify": "auto",
      "text-padding": 3,
      "text-allow-overlap": false,
      "symbol-sort-key": ["-", 0, ["get", "area"]] as unknown as ExpressionSpecification,
    },
    paint: {
      "text-color": GEO_COLORS.textDim,
      "text-halo-color": GEO_COLORS.halo,
      "text-halo-width": 1.1,
      "text-opacity": zoomExpr(
        dedupe([
          [from, 0],
          [from + 0.7, 0.95],
          [10, 0.95],
          [11.6, 0],
        ]),
      ),
    },
  };
}

function placeLabel(id: string, minPop: number, maxPop: number, from: number): SymbolLayerSpecification {
  return {
    id,
    type: "symbol",
    source: GEO_SRC.places,
    minzoom: from,
    filter: ["all", [">=", ["get", "pop"], minPop], ["<", ["get", "pop"], maxPop]] as FilterSpecification,
    layout: {
      "text-field": ["get", "name"],
      "text-font": LABEL_FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 3, 9.5, 8, 11.5, 12, 13] as unknown as ExpressionSpecification,
      "text-variable-anchor": ["top", "bottom", "left", "right"],
      "text-radial-offset": 0.6,
      "text-justify": "auto",
      "text-max-width": 8,
      "text-padding": 3,
      "text-allow-overlap": false,
      "text-optional": true,
      "symbol-sort-key": ["-", 0, ["get", "pop"]] as unknown as ExpressionSpecification,
    },
    paint: {
      "text-color": "rgba(214, 238, 244, 0.92)",
      "text-halo-color": GEO_COLORS.halo,
      "text-halo-width": 1.3,
      "text-opacity": zoomExpr(
        dedupe([
          [from, 0],
          [from + 0.7, 1],
          [11.5, 1],
          [13, 0],
        ]),
      ),
    },
  };
}

/** Lowest label layer (MapLibre places the top-most layer first). The night shadow sits just under it. */
export const GEO_LABEL_BOTTOM = "geo-lbl-continents";

export function labelLayers(): LayerSpecification[] {
  const layers: LayerSpecification[] = [];
  // Order: lowest priority first (MapLibre places the top-most layer first). Country names are
  // never displaced by a continent name; a continent shows where it fits.
  layers.push({
    id: GEO_LABEL_BOTTOM,
    type: "symbol",
    source: GEO_SRC.continents,
    maxzoom: 3.4,
    layout: {
      "text-field": ["get", "name"],
      "text-font": LABEL_FONT,
      "text-size": ["interpolate", ["linear"], ["zoom"], 0, 11, 3, 15] as unknown as ExpressionSpecification,
      "text-transform": "uppercase",
      "text-letter-spacing": 0.42,
      "text-max-width": 10,
      "text-variable-anchor": ["center", "top", "bottom", "left", "right"],
      "text-radial-offset": 0.8,
      "text-justify": "auto",
      "text-allow-overlap": false,
      "symbol-sort-key": 0,
    },
    paint: {
      "text-color": "rgba(122, 244, 228, 0.78)",
      "text-halo-color": GEO_COLORS.halo,
      "text-halo-width": 1.4,
      "text-opacity": zoomExpr([
        [0, 0.95],
        [2.2, 0.95],
        [3.2, 0],
      ]),
    },
  });

  layers.push(placeLabel("geo-lbl-places-5", 20000, 100000, 7.2));
  layers.push(placeLabel("geo-lbl-places-4", 100000, 300000, 6.2));
  layers.push(placeLabel("geo-lbl-places-3", 300000, 1000000, 5.2));
  layers.push(placeLabel("geo-lbl-places-2", 1000000, 3000000, 4.2));
  layers.push(placeLabel("geo-lbl-places-1", 3000000, 1e12, 3.0));
  layers.push(regionLabel("geo-lbl-regions-5", 0, 5000, 7.6));
  layers.push(regionLabel("geo-lbl-regions-4", 5000, 25000, 6.6));
  layers.push(regionLabel("geo-lbl-regions-3", 25000, 100000, 5.6));
  layers.push(regionLabel("geo-lbl-regions-2", 100000, 400000, 4.6));
  layers.push(regionLabel("geo-lbl-regions-1", 400000, 1e12, 3.6));
  for (const [lo, hi, from] of [...COUNTRY_TIERS].reverse()) {
    const dep = lo > 140;
    layers.push(
      countryLabel(
        `geo-lbl-countries-${lo}`,
        ["all", [">=", ["get", "rank"], lo], ["<=", ["get", "rank"], hi]] as FilterSpecification,
        dep ? from : from,
      ),
    );
  }
  return layers;
}

export function graticuleLayer(): LayerSpecification {
  return {
    id: "geo-graticule",
    type: "line",
    source: GEO_SRC.graticule,
    paint: {
      "line-color": GEO_COLORS.graticule,
      "line-width": ["case", ["==", ["get", "major"], 1], 0.8, 0.5] as unknown as ExpressionSpecification,
      "line-opacity": zoomExpr([
        [0, 1],
        [4, 1],
        [6, 0],
      ]),
    },
  };
}

/** Land, coasts and the graticule. Streets are drawn above this, names above the streets. */
export function groundLayers(): LayerSpecification[] {
  return [
    ...geometryLayers(110),
    ...geometryLayers(50),
    graticuleLayer(),
    // 1:10m layers come in later (they sit before the graticule so lines stay on top).
  ];
}

/** Everything that goes into the style between the background and the operational layers. */
export function geoStyleLayers(): LayerSpecification[] {
  return [...groundLayers(), ...labelLayers()];
}

/** Layers the 1:10m set adds once it is loaded. Inserted before the graticule. */
export function detailLayers(): LayerSpecification[] {
  return geometryLayers(10);
}

/** The land layers a pointer should be tested against at this zoom. */
export function hitLayerFor(zoom: number, hasDetail: boolean): string {
  if (zoom < 3.0) return GEO_LAND_LAYER[110];
  if (zoom < 5.4 || !hasDetail) return GEO_LAND_LAYER[50];
  return GEO_LAND_LAYER[10];
}
