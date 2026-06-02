import { NextResponse } from "next/server";
import { getGeeGlobeTextureUrl, getGeeStatus, GIBS_LANDSAT_RGB, GIBS_MODIS_TRUE_COLOR } from "@/lib/google-earth";

export const revalidate = 3600;
export const maxDuration = 15;

export async function GET() {
  const status = getGeeStatus();
  const geeTexture = await getGeeGlobeTextureUrl();
  return NextResponse.json({
    gee: status,
    textures: {
      modis: GIBS_MODIS_TRUE_COLOR,
      landsat: GIBS_LANDSAT_RGB,
      gee: geeTexture,
    },
    generatedAt: new Date().toISOString(),
  });
}
