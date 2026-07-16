import type { Map as MapLibreMap, CircleLayerSpecification, SymbolLayerSpecification } from "maplibre-gl";
import {
  ALL_SHIP_CATEGORIES,
  type ShipCategory,
} from "@/lib/ship-categories";
import { drawCategoryShipIcon, type ShipIconStyle } from "@/lib/ship-icon-draw";

export const SHIP_ICON_PREFIX = "ship-icon-";
export const SHIP_CORRIDOR_ICON_PREFIX = "ship-corridor-";
export const VESSEL_LAYER_IDS = ["vessels-shine", "vessels-layer", "vessels-selected", "vessels-pick"] as const;
export const CORRIDOR_VESSEL_LAYER_IDS = ["vessel-ships", "vessel-ships-selected", "vessel-ships-pick"] as const;

/** Muted steel-cyan — readable, not luminous. */
export const VESSEL_DOT_COLOR = "#6aa6bd";
export const VESSEL_DOT_OUTLINE = "rgba(2, 6, 23, 0.55)";
export const VESSEL_DOT_SELECTED = "rgba(125, 211, 252, 0.85)";
export const VESSEL_DOT_SHINE = "rgba(125, 211, 252, 1)";

/** Shine disabled — Axiom-style flat dots only (kept for layer id compatibility). */
export const SHIP_DOT_SHINE_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": 0,
  "circle-color": VESSEL_DOT_SHINE,
  "circle-opacity": 0,
  "circle-blur": 0,
};

/** Globe / overview — flat Axiom-style dots, category color, no bloom. */
export const SHIP_DOT_OVERVIEW_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    1.4,
    4,
    2,
    8,
    2.6,
    12,
    3.2,
    16,
    3.8,
  ],
  "circle-color": ["coalesce", ["get", "color"], VESSEL_DOT_COLOR],
  "circle-opacity": [
    "case",
    ["==", ["get", "selected"], true],
    0.92,
    0.78,
  ],
  "circle-stroke-width": 0.6,
  "circle-stroke-color": VESSEL_DOT_OUTLINE,
  "circle-stroke-opacity": 0.35,
};

/** Selection ring (overview) — only shows for selected vessel; soft at distance. */
export const SHIP_DOT_SELECTED_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    4,
    4,
    5.5,
    8,
    8,
    12,
    10,
    16,
    12,
  ],
  "circle-color": "transparent",
  "circle-opacity": 1,
  "circle-stroke-width": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    1,
    8,
    1.5,
    14,
    2,
  ],
  "circle-stroke-color": VESSEL_DOT_SELECTED,
  "circle-stroke-opacity": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    0.15,
    6,
    0.28,
    12,
    0.4,
    16,
    0.45,
  ],
};

/** Live corridor — flat category dots (Axiom-style). */
export const SHIP_DOT_CORRIDOR_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    4,
    2.4,
    8,
    3.2,
    12,
    4,
    16,
    4.8,
  ],
  "circle-color": ["coalesce", ["get", "color"], VESSEL_DOT_COLOR],
  "circle-opacity": [
    "case",
    ["==", ["get", "pinned"], true],
    0.95,
    ["==", ["get", "selected"], true],
    0.9,
    0.8,
  ],
  "circle-stroke-width": 0.7,
  "circle-stroke-color": VESSEL_DOT_OUTLINE,
  "circle-stroke-opacity": 0.35,
};

/** Selection ring (corridor) — only shows for pinned/selected vessel. */
export const SHIP_DOT_CORRIDOR_SELECTED_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    4,
    10,
    8,
    13,
    12,
    16,
    16,
    18,
  ],
  "circle-color": "transparent",
  "circle-opacity": 1,
  "circle-stroke-width": 2.4,
  "circle-stroke-color": VESSEL_DOT_SELECTED,
  "circle-stroke-opacity": 0.55,
};

export function shipIconId(category: ShipCategory, style: ShipIconStyle = "overview"): string {
  const prefix = style === "corridor" ? SHIP_CORRIDOR_ICON_PREFIX : SHIP_ICON_PREFIX;
  return `${prefix}${category}`;
}

export function shipIconImageData(
  category: ShipCategory,
  pixelRatio = 2,
  style: ShipIconStyle = "overview"
): ImageData {
  const size = (style === "corridor" ? 48 : 40) * pixelRatio;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  drawCategoryShipIcon(ctx, category, size, style);
  return ctx.getImageData(0, 0, size, size);
}

function registerIconsForStyle(map: MapLibreMap, style: ShipIconStyle): void {
  if (typeof document === "undefined") return;
  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 2;
  for (const category of ALL_SHIP_CATEGORIES) {
    const id = shipIconId(category, style);
    const data = shipIconImageData(category, dpr, style);
    if (map.hasImage(id)) map.removeImage(id);
    map.addImage(id, data, { pixelRatio: dpr });
  }
}

export function registerShipIconsOnMap(map: MapLibreMap): void {
  registerIconsForStyle(map, "overview");
}

export function registerCorridorShipIconsOnMap(map: MapLibreMap): void {
  registerIconsForStyle(map, "corridor");
}

/** Globe / world map — Osiris chevrons, smaller/matte when zoomed out. */
export const SHIP_OVERVIEW_LAYOUT: SymbolLayerSpecification["layout"] = {
  "icon-image": ["get", "icon"],
  "icon-size": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    0.18,
    3,
    0.24,
    5,
    0.34,
    8,
    0.46,
    12,
    0.58,
    16,
    0.7,
  ],
  "icon-rotate": ["get", "heading"],
  "icon-rotation-alignment": "map",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
};

export const SHIP_OVERVIEW_PAINT: SymbolLayerSpecification["paint"] = {
  "icon-opacity": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    0.42,
    4,
    0.55,
    8,
    0.72,
    12,
    0.85,
    16,
    0.92,
  ],
};

/** Live corridor — slightly larger, still directional chevrons. */
export const SHIP_CORRIDOR_LAYOUT: SymbolLayerSpecification["layout"] = {
  "icon-image": ["get", "icon"],
  "icon-size": [
    "interpolate",
    ["linear"],
    ["zoom"],
    4,
    0.48,
    7,
    0.58,
    10,
    0.7,
    13,
    0.82,
    16,
    0.92,
  ],
  "icon-rotate": ["get", "heading"],
  "icon-rotation-alignment": "map",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
};

export const SHIP_CORRIDOR_PAINT: SymbolLayerSpecification["paint"] = {
  "icon-opacity": [
    "case",
    ["==", ["get", "pinned"], true],
    1,
    ["==", ["get", "selected"], true],
    0.98,
    0.88,
  ],
};

/** @deprecated Use SHIP_OVERVIEW_LAYOUT */
export const SHIP_SYMBOL_LAYOUT = SHIP_OVERVIEW_LAYOUT;
/** @deprecated Use SHIP_OVERVIEW_PAINT */
export const SHIP_SYMBOL_PAINT = SHIP_OVERVIEW_PAINT;

export const SHIP_PICK_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    1,
    12,
    4,
    16,
    8,
    22,
    12,
    28,
    16,
    34,
  ],
  "circle-color": "#ffffff",
  "circle-opacity": 0.015,
  "circle-stroke-width": 0,
};

export const SHIP_CORRIDOR_PICK_PAINT: CircleLayerSpecification["paint"] = {
  "circle-radius": [
    "interpolate",
    ["linear"],
    ["zoom"],
    6,
    18,
    10,
    24,
    14,
    30,
    16,
    36,
  ],
  "circle-color": "#ffffff",
  "circle-opacity": 0.02,
  "circle-stroke-width": 0,
};

export function pinVesselLayersOnTop(map: MapLibreMap): void {
  for (const id of [...VESSEL_LAYER_IDS].reverse()) {
    if (!map.getLayer(id)) continue;
    try {
      map.moveLayer(id);
    } catch {
      /* layer order race during style rebuild */
    }
  }
}
