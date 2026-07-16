import type { Map as MapLibreMap, CircleLayerSpecification, SymbolLayerSpecification } from "maplibre-gl";
import {
  ALL_SHIP_CATEGORIES,
  type ShipCategory,
} from "@/lib/ship-categories";
import { drawCategoryShipIcon, type ShipIconStyle } from "@/lib/ship-icon-draw";

export const SHIP_ICON_PREFIX = "ship-ax-";
export const SHIP_CORRIDOR_ICON_PREFIX = "ship-axc-";
export const VESSEL_LAYER_IDS = ["vessels-layer", "vessels-pick"] as const;
export const CORRIDOR_VESSEL_LAYER_IDS = ["vessel-ships", "vessel-ships-pick"] as const;

export const VESSEL_DOT_COLOR = "#6ec6e0";
export const VESSEL_DOT_OUTLINE = "rgba(2, 6, 23, 0)";
export const VESSEL_DOT_SELECTED = "rgba(125, 211, 252, 0)";
export const VESSEL_DOT_SHINE = "rgba(125, 211, 252, 0)";

/**
 * Zoomed-out Axiom look: tiny solid pixels, category color, zero stroke / glow.
 * Radius is in screen px — keep ≤ ~2 at continental zoom to match Overwatch.
 */
export const SHIP_DOT_OVERVIEW_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    0.5,
    1.05,
    1.5,
    1.15,
    2.5,
    1.35,
    4,
    1.6,
    5.5,
    2.0,
    7,
    2.6,
    10,
    3.4,
    14,
    4.2,
  ],
  "circle-color": ["coalesce", ["get", "color"], VESSEL_DOT_COLOR],
  "circle-opacity": 1,
  "circle-stroke-width": 0,
  "circle-stroke-opacity": 0,
  "circle-pitch-alignment": "map",
  "circle-pitch-scale": "viewport",
};

export const SHIP_DOT_CORRIDOR_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    4,
    3,
    8,
    3.8,
    12,
    4.6,
    16,
    5.4,
  ],
  "circle-color": ["coalesce", ["get", "color"], VESSEL_DOT_COLOR],
  "circle-opacity": [
    "case",
    ["any", ["==", ["get", "pinned"], true], ["==", ["get", "selected"], true]],
    0.96,
    0.9,
  ],
  "circle-stroke-width": 0,
  "circle-stroke-opacity": 0,
};

/** Kept inert — no shine / selection rings. */
export const SHIP_DOT_SHINE_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": 0,
  "circle-opacity": 0,
  "circle-stroke-width": 0,
};
export const SHIP_DOT_SELECTED_PAINT = SHIP_DOT_SHINE_PAINT;
export const SHIP_DOT_CORRIDOR_SELECTED_PAINT = SHIP_DOT_SHINE_PAINT;

export function shipIconId(category: ShipCategory, style: ShipIconStyle = "overview"): string {
  const prefix = style === "corridor" ? SHIP_CORRIDOR_ICON_PREFIX : SHIP_ICON_PREFIX;
  return `${prefix}${category}`;
}

export function shipIconImageData(
  category: ShipCategory,
  pixelRatio = 2,
  style: ShipIconStyle = "overview"
): { width: number; height: number; data: Uint8Array } {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) throw new Error("Canvas 2D unavailable");
  drawCategoryShipIcon(ctx, category, size, style);
  const img = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: new Uint8Array(img.data) };
}

function registerIconsForStyle(map: MapLibreMap, style: ShipIconStyle): void {
  if (typeof document === "undefined") return;
  for (const category of ALL_SHIP_CATEGORIES) {
    const id = shipIconId(category, style);
    try {
      const data = shipIconImageData(category, 2, style);
      if (map.hasImage(id)) map.removeImage(id);
      map.addImage(id, data, { pixelRatio: 2, sdf: false });
    } catch {
      /* keep dots visible even if a sprite fails */
    }
  }
}

export function registerShipIconsOnMap(map: MapLibreMap): void {
  registerIconsForStyle(map, "overview");
}

export function registerCorridorShipIconsOnMap(map: MapLibreMap): void {
  registerIconsForStyle(map, "corridor");
}

/** Optional heading triangles (used when symbol layer is active). */
export const SHIP_OVERVIEW_LAYOUT: SymbolLayerSpecification["layout"] = {
  "icon-image": ["get", "icon"],
  "icon-size": ["interpolate", ["linear"], ["zoom"], 1, 0.45, 8, 0.6, 14, 0.75],
  "icon-rotate": ["to-number", ["get", "heading"], 0],
  "icon-rotation-alignment": "map",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
  "icon-padding": 0,
};

export const SHIP_OVERVIEW_PAINT: SymbolLayerSpecification["paint"] = {
  "icon-opacity": 0.92,
};

export const SHIP_CORRIDOR_LAYOUT: SymbolLayerSpecification["layout"] = {
  "icon-image": ["get", "icon"],
  "icon-size": ["interpolate", ["linear"], ["zoom"], 4, 0.55, 10, 0.7, 16, 0.85],
  "icon-rotate": ["to-number", ["get", "heading"], 0],
  "icon-rotation-alignment": "map",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
  "icon-padding": 0,
};

export const SHIP_CORRIDOR_PAINT: SymbolLayerSpecification["paint"] = {
  "icon-opacity": 0.94,
};

export const SHIP_SYMBOL_LAYOUT = SHIP_OVERVIEW_LAYOUT;
export const SHIP_SYMBOL_PAINT = SHIP_OVERVIEW_PAINT;

/** Invisible hit target — must stay opacity 0. */
export const SHIP_PICK_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 10, 8, 16, 16, 22],
  "circle-color": "#000000",
  "circle-opacity": 0,
  "circle-stroke-width": 0,
};

export const SHIP_CORRIDOR_PICK_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, 14, 12, 20, 16, 26],
  "circle-color": "#000000",
  "circle-opacity": 0,
  "circle-stroke-width": 0,
};

const LEGACY_VESSEL_LAYER_IDS = [
  "vessels-shine",
  "vessels-selected",
  "vessels-glow",
  "vessel-ships-selected",
  "vessel-focus-ring",
] as const;

export function stripLegacyVesselGlow(map: MapLibreMap): void {
  for (const id of LEGACY_VESSEL_LAYER_IDS) {
    if (map.getLayer(id)) map.removeLayer(id);
  }
  if (map.getSource("vessel-focus")) {
    try {
      map.removeSource("vessel-focus");
    } catch {
      /* in use */
    }
  }
}

/** Ensure vessel source + visible circle layer + invisible pick layer. */
export function ensureVesselCircleLayers(
  map: MapLibreMap,
  opts: {
    sourceId: string;
    layerId: string;
    pickId: string;
    paint: CircleLayerSpecification["paint"];
    pickPaint: CircleLayerSpecification["paint"];
    emptyData?: GeoJSON.FeatureCollection;
  }
): void {
  stripLegacyVesselGlow(map);
  if (!map.getSource(opts.sourceId)) {
    map.addSource(opts.sourceId, {
      type: "geojson",
      data: opts.emptyData ?? { type: "FeatureCollection", features: [] },
    });
  }

  const existing = map.getLayer(opts.layerId);
  if (existing && existing.type !== "circle") {
    map.removeLayer(opts.layerId);
  }
  const paint = opts.paint ?? {};
  const pickPaint = opts.pickPaint ?? {};

  if (!map.getLayer(opts.layerId)) {
    map.addLayer({
      id: opts.layerId,
      type: "circle",
      source: opts.sourceId,
      paint,
    });
  } else {
    if (paint["circle-radius"] != null) {
      map.setPaintProperty(opts.layerId, "circle-radius", paint["circle-radius"] as never);
    }
    if (paint["circle-color"] != null) {
      map.setPaintProperty(opts.layerId, "circle-color", paint["circle-color"] as never);
    }
    if (paint["circle-opacity"] != null) {
      map.setPaintProperty(opts.layerId, "circle-opacity", paint["circle-opacity"] as never);
    }
    map.setPaintProperty(opts.layerId, "circle-stroke-width", 0);
    map.setPaintProperty(opts.layerId, "circle-stroke-opacity", 0);
  }

  if (!map.getLayer(opts.pickId)) {
    map.addLayer({
      id: opts.pickId,
      type: "circle",
      source: opts.sourceId,
      paint: pickPaint,
    });
  } else {
    map.setPaintProperty(opts.pickId, "circle-opacity", 0);
    map.setPaintProperty(opts.pickId, "circle-stroke-width", 0);
  }
}

export function pinVesselLayersOnTop(map: MapLibreMap): void {
  for (const id of [...VESSEL_LAYER_IDS].reverse()) {
    if (!map.getLayer(id)) continue;
    try {
      map.moveLayer(id);
    } catch {
      /* layer order race */
    }
  }
}
