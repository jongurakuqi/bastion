/** GIBS true-colour provider for globe and continent views. Tiles stay on the existing GIBS proxy. */

import type { OpticalProvider } from "../../lib/optical/provider";
import { buildCatalog } from "../gibs/upstream";

export const gibsOpticalProvider: OpticalProvider = {
  id: "gibs",
  resolutionM: 250,
  coverage: "global",
  licence: "NASA GIBS. Acknowledgement required. Commercial-use terms unverified.",
  enabled: true,
  getTiles() {
    return {
      template: "/api/tiles/gibs/{layer}/{date}/{z}/{x}/{y}",
      maxZoom: 9,
      resolutionM: 250,
    };
  },
  async getAcquisitionDate() {
    const catalog = await buildCatalog();
    const dated = catalog.layers.filter((layer) => layer.role === "modis" || layer.role === "viirs");
    dated.sort((a, b) => b.date.localeCompare(a.date));
    return dated[0]?.date ?? null;
  },
};
