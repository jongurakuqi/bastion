import type { VesselKind } from "@/lib/marinetraffic";
import {
  SHIP_CATEGORY_COLORS,
  type ShipCategory,
} from "@/lib/ship-categories";

/** Legacy kind palette — prefer SHIP_CATEGORY_COLORS for map display. */
export const VESSEL_KIND_COLORS: Record<VesselKind, string> = {
  cargo: SHIP_CATEGORY_COLORS.bulk,
  tanker: SHIP_CATEGORY_COLORS.crude_tanker,
  container: SHIP_CATEGORY_COLORS.container,
  lng: SHIP_CATEGORY_COLORS.lng_lpg,
  other: SHIP_CATEGORY_COLORS.other,
};

export const VESSEL_KIND_LABELS: Record<VesselKind, string> = {
  tanker: "Tanker",
  cargo: "Cargo",
  container: "Container",
  lng: "LNG",
  other: "Other",
};

export const VESSEL_KIND_HEX: Record<VesselKind, number> = {
  cargo: 0x8b5cf6,
  tanker: 0xeab308,
  container: 0xf97316,
  lng: 0x22d3ee,
  other: 0x64748b,
};

export function vesselCategoryColor(category: ShipCategory | undefined): string {
  return SHIP_CATEGORY_COLORS[category ?? "other"];
}

export function vesselCategoryHex(category: ShipCategory | undefined): number {
  const hex = SHIP_CATEGORY_COLORS[category ?? "other"].replace("#", "");
  return parseInt(hex, 16);
}

export function vesselKindColor(kind: VesselKind | undefined): string {
  return VESSEL_KIND_COLORS[kind ?? "other"];
}

export function vesselKindLabel(kind: VesselKind | undefined): string {
  return VESSEL_KIND_LABELS[kind ?? "other"];
}
