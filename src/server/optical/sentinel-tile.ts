/** Render one Web Mercator tile from a Sentinel-2 visual COG. Nearest source pixel, no sharpening. */

import { fromUrl } from "geotiff";

import { tileBounds } from "../../lib/optical/mercator";
import { encodePngRgba } from "../../lib/optical/png";
import { epsgToUtm, lonLatToUtm } from "../../lib/optical/utm";

import { searchSentinelScene, type SentinelScene } from "./sentinel-search";

const TILE = 256;
const sceneCache = new Map<string, Promise<SentinelScene | null>>();
const tiffCache = new Map<string, ReturnType<typeof fromUrl>>();

export async function renderSentinelTile(date: string, z: number, x: number, y: number): Promise<{ bytes: Buffer; acquired: string } | null> {
  const bounds = tileBounds(z, x, y);
  const scene = await sceneFor(date, bounds);
  if (!scene) return null;
  const utm = epsgToUtm(scene.epsg);
  if (!utm) return null;

  const tiff = await tiffFor(scene.visualHref);
  const image = await tiff.getImage();
  const origin = image.getOrigin();
  const resolution = image.getResolution();
  const width = image.getWidth();
  const height = image.getHeight();

  const corners = [
    lonLatToUtm(bounds.west, bounds.north, utm.zone, utm.north),
    lonLatToUtm(bounds.east, bounds.north, utm.zone, utm.north),
    lonLatToUtm(bounds.west, bounds.south, utm.zone, utm.north),
    lonLatToUtm(bounds.east, bounds.south, utm.zone, utm.north),
  ];
  const eastings = corners.map((corner) => corner.easting);
  const northings = corners.map((corner) => corner.northing);
  const minE = Math.min(...eastings);
  const maxE = Math.max(...eastings);
  const minN = Math.min(...northings);
  const maxN = Math.max(...northings);

  const left = Math.max(0, Math.floor((minE - origin[0]!) / resolution[0]!) - 1);
  const right = Math.min(width, Math.ceil((maxE - origin[0]!) / resolution[0]!) + 1);
  const top = Math.max(0, Math.floor((origin[1]! - maxN) / Math.abs(resolution[1]!)) - 1);
  const bottom = Math.min(height, Math.ceil((origin[1]! - minN) / Math.abs(resolution[1]!)) + 1);
  if (right <= left || bottom <= top) return null;

  const bands = await image.readRGB({ window: [left, top, right, bottom] });
  const red = bands[0];
  const green = bands[1];
  const blue = bands[2];
  if (!red || !green || !blue) return null;
  const windowWidth = right - left;
  const rgba = Buffer.alloc(TILE * TILE * 4);

  for (let row = 0; row < TILE; row++) {
    const lat = bounds.north + ((bounds.south - bounds.north) * (row + 0.5)) / TILE;
    for (let col = 0; col < TILE; col++) {
      const lon = bounds.west + ((bounds.east - bounds.west) * (col + 0.5)) / TILE;
      const point = lonLatToUtm(lon, lat, utm.zone, utm.north);
      const px = Math.floor((point.easting - origin[0]!) / resolution[0]!) - left;
      const py = Math.floor((origin[1]! - point.northing) / Math.abs(resolution[1]!)) - top;
      const out = (row * TILE + col) * 4;
      if (px < 0 || py < 0 || px >= windowWidth || py >= bottom - top) {
        rgba[out + 3] = 0;
        continue;
      }
      const src = py * windowWidth + px;
      const r = red[src] ?? 0;
      const g = green[src] ?? 0;
      const b = blue[src] ?? 0;
      if (r === 0 && g === 0 && b === 0) {
        rgba[out + 3] = 0;
        continue;
      }
      rgba[out] = r;
      rgba[out + 1] = g;
      rgba[out + 2] = b;
      rgba[out + 3] = 255;
    }
  }

  return { bytes: encodePngRgba(rgba, TILE, TILE), acquired: scene.date };
}

async function sceneFor(date: string, bounds: { west: number; south: number; east: number; north: number }) {
  const key = `${date}/${bounds.west.toFixed(3)}/${bounds.south.toFixed(3)}/${bounds.east.toFixed(3)}/${bounds.north.toFixed(3)}`;
  const cached = sceneCache.get(key);
  if (cached) return cached;
  const pending = searchSentinelScene({ date, ...bounds });
  sceneCache.set(key, pending);
  return pending;
}

async function tiffFor(href: string) {
  const cached = tiffCache.get(href);
  if (cached) return cached;
  const pending = fromUrl(href);
  tiffCache.set(href, pending);
  return pending;
}
