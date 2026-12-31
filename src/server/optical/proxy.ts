/** Serve one optical tile from cache or from the matching provider. */

import { dateInRange, isIsoDate, utcToday } from "../../lib/gibs/dates";

import { readOpticalTile, writeOpticalTile } from "./cache";
import { opticalProvider } from "./registry";
import { SENTINEL_MAX_ZOOM } from "./sentinel-provider";
import { renderSentinelTile } from "./sentinel-tile";

export type OpticalTileResult =
  | { ok: true; bytes: Buffer; cache: "hit" | "miss"; acquired: string | null }
  | { ok: false; status: 400 | 404 | 502; message: string };

function intParam(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  return Number(value);
}

export async function serveOpticalTile(input: {
  provider: string;
  date: string;
  z: string;
  x: string;
  y: string;
}): Promise<OpticalTileResult> {
  const provider = opticalProvider(input.provider);
  if (!provider || !provider.enabled) {
    return { ok: false, status: 404, message: "That optical provider is not available." };
  }
  if (provider.id !== "sentinel-2") {
    return { ok: false, status: 400, message: "This provider uses its own tile route." };
  }

  const z = intParam(input.z);
  const x = intParam(input.x);
  const y = intParam(input.y);
  if (z == null || x == null || y == null) {
    return { ok: false, status: 400, message: "Tile coordinates must be whole numbers." };
  }
  const today = utcToday();
  if (!isIsoDate(input.date) || !dateInRange(input.date, today)) {
    return { ok: false, status: 400, message: "Date must be a UTC day from 2000-01-01 through today." };
  }
  if (z > SENTINEL_MAX_ZOOM) {
    return { ok: false, status: 400, message: "Zoom is past the Sentinel-2 10 m limit." };
  }
  const span = 2 ** z;
  if (x >= span || y >= span) {
    return { ok: false, status: 400, message: "Tile is outside this zoom." };
  }

  const cached = await readOpticalTile(provider.id, input.date, z, x, y);
  if (cached) return { ok: true, bytes: cached.bytes, cache: "hit", acquired: cached.acquired };

  try {
    const rendered = await renderSentinelTile(input.date, z, x, y);
    if (!rendered) return { ok: false, status: 404, message: "No Sentinel-2 scene for this tile and date." };
    await writeOpticalTile(provider.id, input.date, z, x, y, rendered.bytes, rendered.acquired);
    return { ok: true, bytes: rendered.bytes, cache: "miss", acquired: rendered.acquired };
  } catch {
    return { ok: false, status: 502, message: "Sentinel-2 imagery is unavailable." };
  }
}
