/** Hyperion catalog: ship classes, map layers, and the vessel row the tables read. */

export type ShipCategory =
  | "bulk"
  | "product_tanker"
  | "chemical_tanker"
  | "crude_tanker"
  | "container"
  | "lng_lpg"
  | "other";

export const SHIP_CATEGORIES: { id: ShipCategory; label: string; color: string }[] = [
  { id: "bulk", label: "Bulk carriers", color: "#e6c23a" },
  { id: "product_tanker", label: "Product tankers", color: "#6ec6e0" },
  { id: "chemical_tanker", label: "Chemical tankers", color: "#62bdd9" },
  { id: "crude_tanker", label: "Crude tankers", color: "#7bcfe6" },
  { id: "container", label: "Container ships", color: "#3dcf7a" },
  { id: "lng_lpg", label: "LNG / LPG", color: "#9b82e8" },
  { id: "other", label: "Other vessels", color: "#e2e5ea" },
];

export type HyperionLayerId = "ships" | "tracks" | "ports" | "chokepoints";

export const HYPERION_LAYERS: { id: HyperionLayerId; label: string; hint: string; color: string }[] = [
  { id: "ships", label: "Ships", hint: "Vessel positions when a source is connected", color: "#3dcf7a" },
  { id: "tracks", label: "Tracks", hint: "Recent courses, drawn only from reported positions", color: "#5eead4" },
  { id: "ports", label: "Ports", hint: "Major harbours", color: "#7dcea0" },
  { id: "chokepoints", label: "Chokepoints", hint: "Straits and canals", color: "#e6c23a" },
];

export const DEFAULT_HYPERION_LAYERS: Record<HyperionLayerId, boolean> = {
  ships: true,
  tracks: true,
  ports: true,
  chokepoints: true,
};

export type VesselRow = {
  id: string;
  name: string;
  category: ShipCategory;
  mmsi: string;
  imo: string | null;
  speedKn: number | null;
  course: number | null;
  lat: number;
  lon: number;
  seenAt: string | null;
  lengthM?: number | null;
  beamM?: number | null;
  cameFrom?: string | null;
  nextStop?: string | null;
};

export const VESSEL_SOURCE_NOTE =
  "Ship positions are not loaded. The previous public feed no longer shares positions, and no AIS key is configured.";
