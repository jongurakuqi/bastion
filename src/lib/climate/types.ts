/** Swappable climate data contract — replace mock providers with live APIs later. */

export type TempAnomalyPoint = {
  lat: number;
  lng: number;
  tempAnomaly: number; // °C vs 30-day baseline
};

export type ClimatePolygonKind = "ice" | "fog";

export type ClimateAreaPolygon = {
  id: string;
  kind: ClimatePolygonKind;
  /** GeoJSON Polygon coordinates [lng, lat][] closed ring */
  ring: [number, number][];
};

export type CycloneTrackPoint = {
  lat: number;
  lng: number;
  t: number; // 0–1 along track
};

export type CycloneSystem = {
  id: string;
  name: string;
  source: "eonet" | "mock";
  track: CycloneTrackPoint[];
  /** Forecast cone as closed ring [lng, lat][] */
  coneRing: [number, number][];
};

export type ClimatePack = {
  tempAnomalies: TempAnomalyPoint[];
  areaPolygons: ClimateAreaPolygon[];
  cyclones: CycloneSystem[];
  generatedAt: string;
};
