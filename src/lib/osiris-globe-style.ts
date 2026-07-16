/** MapLibre globe + dot styling from simplifaisoul/osiris OsirisMap.tsx */

import type { Map as MapLibreMap } from "maplibre-gl";
import { zoomParamToAltitude } from "@/lib/globe-navigation";

export const OSIRIS_GLOBE_SKY = {
  "sky-color": "#04040A",
  "sky-horizon-blend": 0.5,
  "horizon-color": "#0a0a1a",
  "horizon-fog-blend": 0.3,
  "fog-color": "#04040A",
  "fog-ground-blend": 0.9,
} as const;

export const OSIRIS_GLOBE_PITCH = 20;

/** Map zoom → globe HUD altitude (inverse of URL zoom param). */
export function mapZoomToGlobeAltitude(zoom: number): number {
  return zoomParamToAltitude(zoom);
}

export function applyOsirisGlobeProjection(map: MapLibreMap): void {
  try {
    (map as MapLibreMap & { setProjection?: (p: { type: string }) => void }).setProjection?.({
      type: "globe",
    });
    map.easeTo({ pitch: OSIRIS_GLOBE_PITCH, duration: 900 });
    try {
      (map as MapLibreMap & { setSky?: (s: typeof OSIRIS_GLOBE_SKY) => void }).setSky?.(
        OSIRIS_GLOBE_SKY
      );
    } catch {
      /* setSky optional by MapLibre version */
    }
  } catch {
    /* globe projection requires recent maplibre */
  }
}

/** OSIRIS circle layer paints — glow + core dot pairs */
export const OSIRIS_LAYER_PAINT = {
  chokeGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 12, 5, 20, 10, 30],
    "circle-color": "#FF6B00",
    "circle-opacity": 0.14,
    "circle-blur": 1.2,
  },
  chokeDot: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 4, 5, 7, 10, 12],
    "circle-color": [
      "match",
      ["get", "risk"],
      "CRITICAL",
      "#FF1744",
      "HIGH",
      "#FF9500",
      "ELEVATED",
      "#FFD700",
      "#00E676",
    ],
    "circle-opacity": 0.9,
    "circle-stroke-width": 2,
    "circle-stroke-color": "#FF9500",
    "circle-stroke-opacity": 0.5,
  },
  portGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 8, 5, 14, 10, 22],
    "circle-color": "#00BCD4",
    "circle-opacity": 0.1,
    "circle-blur": 1,
  },
  portDot: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 3, 5, 5, 10, 8],
    "circle-color": "#00BCD4",
    "circle-opacity": 0.85,
    "circle-stroke-width": 2,
    "circle-stroke-color": "#00BCD4",
    "circle-stroke-opacity": 0.5,
  },
  shipGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 3, 5, 6, 10, 10],
    "circle-color": [
      "match",
      ["get", "kind"],
      "tanker",
      "#FF9500",
      "lng",
      "#22d3ee",
      "container",
      "#60a5fa",
      "cargo",
      "#4ade80",
      "#00E5FF",
    ],
    "circle-opacity": 0.3,
    "circle-blur": 1,
  },
  shipDot: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.5, 5, 3, 10, 5],
    "circle-color": [
      "match",
      ["get", "kind"],
      "tanker",
      "#FF9500",
      "lng",
      "#22d3ee",
      "container",
      "#60a5fa",
      "cargo",
      "#4ade80",
      "#00E5FF",
    ],
    "circle-opacity": 1,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#ffffff",
    "circle-stroke-opacity": 0.4,
  },
  eqGlow: {
    "circle-radius": [
      "interpolate",
      ["linear"],
      ["get", "magnitude"],
      2.5,
      4,
      5,
      12,
      7,
      24,
    ],
    "circle-color": [
      "interpolate",
      ["linear"],
      ["get", "magnitude"],
      2.5,
      "#FFD700",
      4,
      "#FF9500",
      6,
      "#FF1744",
    ],
    "circle-opacity": 0.6,
    "circle-blur": 0.3,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#FFD700",
    "circle-stroke-opacity": 0.3,
  },
  eqDot: {
    "circle-radius": [
      "interpolate",
      ["linear"],
      ["get", "magnitude"],
      2.5,
      2.5,
      5,
      6,
      7,
      10,
    ],
    "circle-color": [
      "interpolate",
      ["linear"],
      ["get", "magnitude"],
      2.5,
      "#FFD700",
      4,
      "#FF9500",
      6,
      "#FF1744",
    ],
    "circle-opacity": 0.95,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#FFD700",
    "circle-stroke-opacity": 0.5,
  },
  gdeltGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 7, 5, 11, 10, 16],
    "circle-color": "#FF3D3D",
    "circle-opacity": 0.22,
    "circle-blur": 0.6,
  },
  gdeltDot: {
    "circle-radius": 4,
    "circle-color": "#FF3D3D",
    "circle-opacity": 0.5,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#FF3D3D",
    "circle-stroke-opacity": 0.3,
  },
  satGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 3, 5, 6, 10, 10],
    "circle-color": "#00E5FF",
    "circle-opacity": 0.3,
    "circle-blur": 1,
  },
  satDot: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.5, 5, 3, 10, 5],
    "circle-color": "#00E5FF",
    "circle-opacity": 1,
    "circle-stroke-width": 1,
    "circle-stroke-color": "#00E5FF",
    "circle-stroke-opacity": 0.4,
  },
  /** Invisible pick targets on the MapLibre globe (3D meshes render in overlay). */
  satHitTarget: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 10, 5, 14, 10, 18],
    "circle-color": "#00E5FF",
    "circle-opacity": 0,
    "circle-stroke-width": 0,
    "circle-stroke-opacity": 0,
  },
  earthEventGlow: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 8, 5, 14, 10, 20],
    "circle-color": "#FF6B00",
    "circle-opacity": 0.12,
    "circle-blur": 1,
  },
  earthEventDot: {
    "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 4, 5, 6, 10, 10],
    "circle-color": "#FF6B00",
    "circle-opacity": 0.8,
    "circle-stroke-width": 2,
    "circle-stroke-color": "#FF6B00",
    "circle-stroke-opacity": 0.5,
  },
};

export function chokeStatusToOsirisRisk(
  status: string
): "CRITICAL" | "HIGH" | "ELEVATED" | "NORMAL" {
  if (status === "ALERT") return "CRITICAL";
  if (status === "WATCH") return "HIGH";
  return "ELEVATED";
}
