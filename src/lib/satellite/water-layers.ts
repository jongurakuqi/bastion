/** Satellite water-layer chips. True colour stays optional and starts off. */

export type WaterLayerId = "radar" | "water-index" | "flood" | "change" | "water-points" | "exposure" | "true-colour";

export const WATER_CHIPS: { id: WaterLayerId; label: string }[] = [
  { id: "radar", label: "Radar water" },
  { id: "water-index", label: "Water index" },
  { id: "flood", label: "Flood extent" },
  { id: "change", label: "Change" },
  { id: "water-points", label: "Water points" },
  { id: "exposure", label: "Exposure" },
  { id: "true-colour", label: "True colour" },
];

export const RADAR_LAYER_ID = "OPERA_L2_Radiometric_Terrain_Corrected_SAR_Sentinel-1";
export const RADAR_MAX_ZOOM = 12;
