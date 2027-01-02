/** Disk cache for rendered optical tiles. */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = path.join(process.cwd(), ".data", "optical-cache");
const SAFE = /^[a-z0-9-]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function readOpticalTile(
  provider: string,
  date: string,
  z: number,
  x: number,
  y: number,
): Promise<{ bytes: Buffer; acquired: string | null } | null> {
  const file = fileFor(provider, date, z, x, y);
  try {
    const bytes = await readFile(file);
    if (bytes.length <= 16) return null;
    let acquired: string | null = null;
    try {
      acquired = (await readFile(`${file}.date`, "utf8")).trim() || null;
    } catch {
      acquired = null;
    }
    return { bytes, acquired };
  } catch {
    return null;
  }
}

export async function writeOpticalTile(
  provider: string,
  date: string,
  z: number,
  x: number,
  y: number,
  bytes: Buffer,
  acquired: string,
): Promise<void> {
  const file = fileFor(provider, date, z, x, y);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
  await writeFile(`${file}.date`, acquired);
}

function fileFor(provider: string, date: string, z: number, x: number, y: number): string {
  if (!SAFE.test(provider) || !DATE.test(date)) throw new Error("bad optical cache key");
  if (![z, x, y].every((n) => Number.isInteger(n) && n >= 0)) throw new Error("bad optical cache key");
  const full = path.join(ROOT, provider, date, String(z), String(x), `${y}.png`);
  if (!full.startsWith(ROOT)) throw new Error("bad optical cache path");
  return full;
}
