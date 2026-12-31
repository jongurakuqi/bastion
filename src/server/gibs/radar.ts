import "server-only";

import { fallbackDates, utcToday } from "@/lib/gibs/dates";
import { RADAR_LAYER_ID, RADAR_MAX_ZOOM } from "@/lib/satellite/water-layers";

import { serveGibsTile } from "./proxy";

export type RadarScene = {
  id: string;
  title: string;
  date: string;
  maxZoom: number;
  source: "Sentinel-1";
};

const PROBES = [
  { z: 6, x: 33, y: 21 },
  { z: 6, x: 48, y: 27 },
  { z: 6, x: 32, y: 31 },
];

async function tileHasPicture(date: string): Promise<boolean> {
  for (const probe of PROBES) {
    const result = await serveGibsTile({
      layer: RADAR_LAYER_ID,
      date,
      z: String(probe.z),
      x: String(probe.x),
      y: String(probe.y),
    });
    if (result.ok && result.bytes.length > 2000) return true;
  }
  return false;
}

/** Newest Sentinel-1 radar day in the last 12 days that returned a picture tile. */
export async function latestRadarScene(): Promise<RadarScene | null> {
  const today = utcToday();
  for (const date of fallbackDates(today, 12)) {
    if (await tileHasPicture(date)) {
      return {
        id: RADAR_LAYER_ID,
        title: "Sentinel-1 radar backscatter",
        date,
        maxZoom: RADAR_MAX_ZOOM,
        source: "Sentinel-1",
      };
    }
  }
  return null;
}
