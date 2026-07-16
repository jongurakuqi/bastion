import type { VesselKind } from "@/lib/marinetraffic";

/** Supply-chain ship classes — matches corridor legend / Kpler-style taxonomy. */
export type ShipCategory =
  | "bulk"
  | "product_tanker"
  | "chemical_tanker"
  | "crude_tanker"
  | "container"
  | "lng_lpg"
  | "other";

export const ALL_SHIP_CATEGORIES: ShipCategory[] = [
  "bulk",
  "product_tanker",
  "chemical_tanker",
  "crude_tanker",
  "container",
  "lng_lpg",
  "other",
];

/** Axiom Overwatch legend palette (zoomed-out dots). */
export const SHIP_CATEGORY_COLORS: Record<ShipCategory, string> = {
  bulk: "#e6c23a",
  product_tanker: "#6ec6e0",
  chemical_tanker: "#62bdd9",
  crude_tanker: "#7bcfe6",
  container: "#3dcf7a",
  lng_lpg: "#9b82e8",
  other: "#e2e5ea",
};

export const SHIP_CATEGORY_LABELS: Record<ShipCategory, string> = {
  bulk: "Bulk carriers",
  product_tanker: "Product tankers",
  chemical_tanker: "Chemical tankers",
  crude_tanker: "Crude tankers",
  container: "Container ships",
  lng_lpg: "LNG / LPG",
  other: "Other",
};

export const SHIP_CATEGORY_CARGO: Record<ShipCategory, string> = {
  bulk: "Dry bulk — ore, grain, coal, aggregates",
  product_tanker: "Refined petroleum products",
  chemical_tanker: "Chemicals & IMO-classified liquids",
  crude_tanker: "Crude oil & unrefined petroleum",
  container: "Containerised general cargo",
  lng_lpg: "Liquefied natural gas / LPG",
  other: "Mixed / unspecified cargo",
};

/** ITU-R M.1371 AIS ship-type label (abbreviated). */
export function aisTypeLabel(code: number | null | undefined): string {
  if (code == null) return "Vessel";
  if (code >= 70 && code <= 79) return "Cargo";
  if (code >= 80 && code <= 89) return "Tanker";
  if (code === 30) return "Fishing";
  if (code >= 60 && code <= 69) return "Passenger";
  if (code === 52) return "Tug";
  return `AIS type ${code}`;
}

export function inferShipCategory(
  typeName: string,
  aisType?: number | null,
  kind?: VesselKind
): ShipCategory {
  const t = typeName.toLowerCase();

  if (
    t.includes("lng") ||
    t.includes("lpg") ||
    t.includes("gas carrier") ||
    t.includes("gas tanker")
  ) {
    return "lng_lpg";
  }
  if (t.includes("container") || t.includes("containership")) return "container";
  if (t.includes("bulk") || t.includes("dry cargo") || t.includes("ore carrier")) {
    return "bulk";
  }

  const isTanker =
    kind === "tanker" ||
    kind === "lng" ||
    (aisType != null && aisType >= 80 && aisType <= 89) ||
    t.includes("tanker");

  if (isTanker) {
    if (
      t.includes("chemical") ||
      t.includes("imo") ||
      (aisType != null && aisType >= 81 && aisType <= 84)
    ) {
      return "chemical_tanker";
    }
    if (t.includes("product") || t.includes("products") || t.includes("clean")) {
      return "product_tanker";
    }
    if (t.includes("crude") || t.includes("oil") || t.includes("vlcc") || t.includes("suezmax")) {
      return "crude_tanker";
    }
    if (kind === "lng") return "lng_lpg";
    return "crude_tanker";
  }

  if (kind === "container") return "container";
  if (kind === "cargo") return "bulk";

  return "other";
}

/** Map fine category back to legacy VesselKind for filters that still use it. */
export function categoryToVesselKind(category: ShipCategory): VesselKind {
  switch (category) {
    case "bulk":
      return "cargo";
    case "product_tanker":
    case "chemical_tanker":
    case "crude_tanker":
      return "tanker";
    case "container":
      return "container";
    case "lng_lpg":
      return "lng";
    default:
      return "other";
  }
}

export function shipCategoryColor(category: ShipCategory | undefined): string {
  return SHIP_CATEGORY_COLORS[category ?? "other"];
}

export function shipCategoryLabel(category: ShipCategory | undefined): string {
  return SHIP_CATEGORY_LABELS[category ?? "other"];
}

export function shipCategoryCargo(category: ShipCategory | undefined): string {
  return SHIP_CATEGORY_CARGO[category ?? "other"];
}
