/** Validate a tile request, serve cache, and fall back to the last good tile. */

import { cacheFresh, tileTtlMs } from "../../lib/gibs/cache-key";
import { dateInRange, isIsoDate, utcToday } from "../../lib/gibs/dates";
import { layerById } from "../../lib/gibs/wmts";

import { readCachedTile, writeCachedTile } from "./cache";
import { fetchUpstreamTile, loadCapabilities } from "./upstream";
import { noteHit, noteMiss, noteReject, noteStale } from "./stats";

export type TileResult =
  | { ok: true; status: 200; bytes: Buffer; contentType: string; cache: "hit" | "miss" | "stale" }
  | { ok: false; status: 400 | 404 | 429 | 502; message: string };

function intParam(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  return Number(value);
}

export async function serveGibsTile(input: {
  layer: string;
  date: string;
  z: string;
  x: string;
  y: string;
}): Promise<TileResult> {
  const z = intParam(input.z);
  const x = intParam(input.x);
  const y = intParam(input.y);
  if (z == null || x == null || y == null) {
    noteReject();
    return { ok: false, status: 400, message: "Tile coordinates must be whole numbers." };
  }

  let layers;
  try {
    layers = await loadCapabilities();
  } catch {
    noteReject();
    return { ok: false, status: 502, message: "The imagery catalogue is unavailable." };
  }

  const layer = layerById(layers, input.layer);
  if (!layer) {
    noteReject();
    return { ok: false, status: 400, message: "That layer is not in the current GIBS catalogue." };
  }

  const today = utcToday();
  if (layer.hasTime) {
    if (!isIsoDate(input.date) || !dateInRange(input.date, today)) {
      noteReject();
      return { ok: false, status: 400, message: "Date must be a UTC day from 2000-01-01 through today." };
    }
  } else if (input.date !== "default") {
    noteReject();
    return { ok: false, status: 400, message: "This layer has no daily date. Use default." };
  }

  if (z > layer.maxZoom) {
    noteReject();
    return { ok: false, status: 400, message: "Zoom is past this layer's native limit." };
  }
  const span = 2 ** z;
  if (x >= span || y >= span) {
    noteReject();
    return { ok: false, status: 400, message: "Tile is outside this zoom." };
  }

  const cached = await readCachedTile(layer.id, input.date, z, x, y);
  const ttl = tileTtlMs(input.date, today);
  if (cached && cacheFresh(cached.storedAt, ttl, Date.now())) {
    noteHit();
    return { ok: true, status: 200, bytes: cached.bytes, contentType: cached.contentType, cache: "hit" };
  }

  noteMiss();
  try {
    const fresh = await fetchUpstreamTile(layer, input.date, z, x, y);
    if (!fresh) {
      if (cached) {
        noteStale();
        return { ok: true, status: 200, bytes: cached.bytes, contentType: cached.contentType, cache: "stale" };
      }
      return { ok: false, status: 404, message: "No tile for this date." };
    }
    await writeCachedTile(layer.id, input.date, z, x, y, fresh.bytes, fresh.contentType);
    return { ok: true, status: 200, bytes: fresh.bytes, contentType: fresh.contentType, cache: "miss" };
  } catch {
    if (cached) {
      noteStale();
      return { ok: true, status: 200, bytes: cached.bytes, contentType: cached.contentType, cache: "stale" };
    }
    return { ok: false, status: 502, message: "Imagery provider failed and no cached tile is available." };
  }
}
