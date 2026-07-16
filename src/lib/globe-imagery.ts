import { GIBS_BLUE_MARBLE_GLOBE } from "@/lib/nasa-earth";

export type GlobeImageryMode = "dark" | "satellite";

export const GLOBE_IMAGERY_LABELS: Record<GlobeImageryMode, string> = {
  dark: "Dark globe",
  satellite: "Satellite globe",
};

/** Dark console globe — NASA Blue Marble reads closer to OSIRIS globe than stock three-globe asset. */
const DARK_GLOBE = GIBS_BLUE_MARBLE_GLOBE;

export function globeImageUrlForMode(mode: GlobeImageryMode): string {
  return mode === "satellite" ? GIBS_BLUE_MARBLE_GLOBE : DARK_GLOBE;
}

export const GLOBE_BUMP_URL =
  "//unpkg.com/three-globe/example/img/earth-topology.png";
