/** Optical imagery provider contract. Tile URLs are BASTION proxy paths, never upstream hosts. */

export type OpticalCoverage = "global" | "us" | "event" | "licensed";

export type OpticalTileSource = {
  template: string;
  maxZoom: number;
  resolutionM: number;
};

export type OpticalProvider = {
  id: "gibs" | "sentinel-2" | "naip" | "vantor-open-data" | "licensed";
  resolutionM: number;
  coverage: OpticalCoverage;
  licence: string;
  enabled: boolean;
  getTiles(): OpticalTileSource | null;
  getAcquisitionDate(input: { date: string; west?: number; south?: number; east?: number; north?: number }): Promise<string | null>;
};
