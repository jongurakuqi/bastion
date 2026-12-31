/** Sentinel-2 L2A provider for region and city views. Resolution stays 10 m. */

import type { OpticalProvider } from "../../lib/optical/provider";

import { searchSentinelScene } from "./sentinel-search";

export const SENTINEL_MAX_ZOOM = 14;

export const sentinelOpticalProvider: OpticalProvider = {
  id: "sentinel-2",
  resolutionM: 10,
  coverage: "global",
  licence: "Contains modified Copernicus Sentinel data. Commercial use allowed with acknowledgement.",
  enabled: true,
  getTiles() {
    return {
      template: "/api/tiles/optical/sentinel-2/{date}/{z}/{x}/{y}",
      maxZoom: SENTINEL_MAX_ZOOM,
      resolutionM: 10,
    };
  },
  async getAcquisitionDate(input) {
    if (input.west == null || input.south == null || input.east == null || input.north == null) return null;
    const scene = await searchSentinelScene({
      date: input.date,
      west: input.west,
      south: input.south,
      east: input.east,
      north: input.north,
    });
    return scene?.date ?? null;
  },
};
