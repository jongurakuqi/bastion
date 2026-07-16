export type MapViewMode = "2d" | "3d";

export type OsirisBasemap = "dark" | "satellite";

export type NexusState = {
  mapMode: MapViewMode;
  /** 2D only — CARTO vector (streets) vs Esri imagery (OSIRIS-style). */
  basemap: OsirisBasemap;
  showSatellites: boolean;
  /** USGS M2.5+ last 24h (OSIRIS Seismic layer). */
  showEarthquakes: boolean;
  /** Radius measurement overlay (RD). */
  showRadiusMeasure: boolean;
};
