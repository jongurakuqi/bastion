import type { ClimateAreaPolygon, CycloneSystem } from "@/lib/climate/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ClimateGlobeFeature = any;

export function climatePolygonToFeature(p: ClimateAreaPolygon): ClimateGlobeFeature {
  return {
    type: "Feature",
    properties: { _climateLayer: p.kind, climateId: p.id },
    geometry: { type: "Polygon", coordinates: [p.ring] },
  };
}

export function cycloneConeToFeature(cyclone: CycloneSystem): ClimateGlobeFeature {
  return {
    type: "Feature",
    properties: { _climateLayer: "cycloneCone", climateId: cyclone.id },
    geometry: { type: "Polygon", coordinates: [cyclone.coneRing] },
  };
}

export function isClimateFeature(f: ClimateGlobeFeature): boolean {
  return Boolean(f?.properties?._climateLayer);
}

export function climateCapColor(layer: string): string {
  if (layer === "ice") return "rgba(210, 228, 248, 0.32)";
  if (layer === "fog") return "rgba(148, 158, 172, 0.36)";
  if (layer === "cycloneCone") return "rgba(249, 115, 22, 0.2)";
  return "rgba(80, 100, 130, 0.2)";
}
