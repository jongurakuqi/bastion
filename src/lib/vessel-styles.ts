import type { VesselKind } from "@/lib/marinetraffic";

/** Kpler / Flashpoint reference palette — one ship model, color by kind. */
export const VESSEL_KIND_COLORS: Record<VesselKind, string> = {
  cargo: "#4ade80",
  tanker: "#ef4444",
  container: "#60a5fa",
  lng: "#22d3ee",
  other: "#e5e7eb",
};

export const VESSEL_KIND_LABELS: Record<VesselKind, string> = {
  tanker: "Tanker",
  cargo: "Cargo",
  container: "Container",
  lng: "LNG",
  other: "Other",
};

export const VESSEL_KIND_HEX: Record<VesselKind, number> = {
  cargo: 0x4ade80,
  tanker: 0xef4444,
  container: 0x60a5fa,
  lng: 0x22d3ee,
  other: 0xe5e7eb,
};

export function vesselKindColor(kind: VesselKind | undefined): string {
  return VESSEL_KIND_COLORS[kind ?? "other"];
}

export function vesselKindLabel(kind: VesselKind | undefined): string {
  return VESSEL_KIND_LABELS[kind ?? "other"];
}
