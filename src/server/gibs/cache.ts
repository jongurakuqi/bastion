/** Disk cache for GIBS tiles. Keys stay inside the cache directory. */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { tileCacheKey } from "../../lib/gibs/cache-key";

const ROOT = path.join(process.cwd(), ".data", "gibs-cache");

export type CachedTile = {
  bytes: Buffer;
  storedAt: number;
  contentType: string;
};

function fileFor(key: string): string {
  const full = path.join(ROOT, key);
  if (!full.startsWith(ROOT)) throw new Error("bad cache path");
  return full;
}

export async function readCachedTile(layer: string, date: string, z: number, x: number, y: number): Promise<CachedTile | null> {
  const file = fileFor(tileCacheKey(layer, date, z, x, y));
  try {
    const raw = await readFile(file);
    if (raw.length < 16) return null;
    const storedAt = raw.readDoubleBE(0);
    const typeLen = raw.readUInt16BE(8);
    const contentType = raw.subarray(10, 10 + typeLen).toString("utf8");
    const bytes = raw.subarray(10 + typeLen);
    return { bytes, storedAt, contentType };
  } catch {
    return null;
  }
}

export async function writeCachedTile(
  layer: string,
  date: string,
  z: number,
  x: number,
  y: number,
  bytes: Buffer,
  contentType: string,
  storedAt = Date.now(),
): Promise<void> {
  const file = fileFor(tileCacheKey(layer, date, z, x, y));
  await mkdir(path.dirname(file), { recursive: true });
  const type = Buffer.from(contentType, "utf8");
  const header = Buffer.alloc(10 + type.length);
  header.writeDoubleBE(storedAt, 0);
  header.writeUInt16BE(type.length, 8);
  type.copy(header, 10);
  await writeFile(file, Buffer.concat([header, bytes]));
}
