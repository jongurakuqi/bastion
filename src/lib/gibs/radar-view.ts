/** Pick one Sentinel-1 scene date for the current Hyperion view so neighbouring tiles match. */

import { fallbackDates } from "./dates";
import { RADAR_MAX_ZOOM } from "../satellite/water-layers";

export function tileXY(lon: number, lat: number, zoom: number): { z: number; x: number; y: number } {
  const z = Math.max(0, Math.min(RADAR_MAX_ZOOM, Math.floor(zoom)));
  const n = 2 ** z;
  const x = Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
  const latRad = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180;
  const y = Math.max(
    0,
    Math.min(n - 1, Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n)),
  );
  return { z, x, y };
}

export function radarTileLooksPresent(bytes: number): boolean {
  return bytes > 2000;
}

async function tilePresent(layerId: string, day: string, z: number, x: number, y: number): Promise<boolean> {
  const n = 2 ** z;
  if (x < 0 || y < 0 || x >= n || y >= n) return false;
  const response = await fetch(`/api/tiles/gibs/${encodeURIComponent(layerId)}/${encodeURIComponent(day)}/${z}/${x}/${y}`);
  if (!response.ok) return false;
  const data = await response.arrayBuffer();
  return radarTileLooksPresent(data.byteLength);
}

/** Newest day in the last 12 whose centre and neighbouring tiles have a radar picture. */
export async function radarDateForView(
  layerId: string,
  preferredDate: string,
  lon: number,
  lat: number,
  zoom: number,
): Promise<string | null> {
  const tile = tileXY(lon, lat, zoom);
  const offsets = [-2, -1, 0, 1, 2];
  for (const day of fallbackDates(preferredDate, 12)) {
    if (!(await tilePresent(layerId, day, tile.z, tile.x, tile.y))) continue;
    const checks = await Promise.all(
      offsets.flatMap((dx) => offsets.map((dy) => tilePresent(layerId, day, tile.z, tile.x + dx, tile.y + dy))),
    );
    const present = checks.filter(Boolean).length;
    if (present >= 20) return day;
  }
  // A coastal view can miss a few neighbour tiles and still have a usable centre scene.
  for (const day of fallbackDates(preferredDate, 12)) {
    if (await tilePresent(layerId, day, tile.z, tile.x, tile.y)) return day;
  }
  return null;
}
