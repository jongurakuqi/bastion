// Globe imagery modes — NASA GIBS + optional Google Earth Engine.

import { GIBS_BLUE_MARBLE } from "@/lib/nasa-earth";

export type ImageryMode = "blueMarble" | "modisSatellite" | "googleEarth";

export type VisualPreset = "standard" | "crt" | "nvg";

export const GIBS_MODIS_TRUE_COLOR =
  "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/?service=Wms&version=1.1.1&request=GetMap&layers=MODIS_Terra_CorrectedReflectance_TrueColor&width=4096&height=2048&bbox=-180,-90,180,90&srs=EPSG:4326&format=image/jpeg&TIME=default";

export const GIBS_LANDSAT_RGB =
  "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/?service=Wms&version=1.1.1&request=GetMap&layers=LC08_EMI_TrueColor&width=4096&height=2048&bbox=-180,-90,180,90&srs=EPSG:4326&format=image/jpeg&TIME=default";

export function globeTextureForMode(mode: ImageryMode, geeTileUrl?: string | null): string {
  switch (mode) {
    case "modisSatellite":
      return GIBS_MODIS_TRUE_COLOR;
    case "googleEarth":
      return geeTileUrl || GIBS_LANDSAT_RGB;
    default:
      return GIBS_BLUE_MARBLE;
  }
}

export type GeeStatus = {
  configured: boolean;
  project: string | null;
  message: string;
};

export function getGeeStatus(): GeeStatus {
  const email = process.env.GEE_SERVICE_ACCOUNT?.trim();
  const key = process.env.GEE_PRIVATE_KEY?.trim();
  if (email && key) {
    return {
      configured: true,
      project: process.env.GEE_PROJECT_ID?.trim() || null,
      message: "Google Earth Engine connected.",
    };
  }
  return {
    configured: false,
    project: null,
    message: "Using NASA Landsat imagery (add GEE keys for Google Earth tiles).",
  };
}

export async function getGeeGlobeTextureUrl(): Promise<string | null> {
  if (!getGeeStatus().configured) return null;
  return null;
}

export const IMAGERY_LABELS: Record<ImageryMode, string> = {
  blueMarble: "Blue Marble",
  modisSatellite: "Satellite · MODIS",
  googleEarth: "Google Earth · Landsat",
};

export const PRESET_LABELS: Record<VisualPreset, string> = {
  standard: "Standard",
  crt: "CRT",
  nvg: "NVG",
};
