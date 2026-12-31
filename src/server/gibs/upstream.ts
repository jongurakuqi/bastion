/** Server-side GIBS fetches. The browser never calls NASA directly. */

import { parseCapabilities, type GibsLayer } from "../../lib/gibs/wmts";
import { jpegHasPicture } from "../../lib/gibs/picture";
import { chooseNewestDate, utcToday, type DateChoice } from "../../lib/gibs/dates";
import { readFileSync } from "node:fs";
import path from "node:path";

import { familyLayers, preferBlueMarble, type GibsRole } from "../../lib/gibs/roles";

import { noteUpstream } from "./stats";
import { withUpstreamSlot } from "./limit";

export const GIBS_CAPABILITIES_URL = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/1.0.0/WMTSCapabilities.xml";
export const GIBS_USER_AGENT = "Bastion/0.1 (+https://bastionsimulation.com; security@bastionsimulation.com)";

/** Land sample used only to see whether a daily composite has picture content. */
const PROBE = { z: 4, y: 7, x: 8 };

let capsCache: { at: number; layers: GibsLayer[] } | null = null;
const dateCache = new Map<string, { at: number; choice: DateChoice | null }>();

export function upstreamBlocked(): boolean {
  return process.env.GIBS_UPSTREAM_BLOCK === "1";
}

function tilesBlocked(): boolean {
  return upstreamBlocked() || process.env.GIBS_TILE_BLOCK === "1";
}

async function gibsFetch(url: string): Promise<Response> {
  if (upstreamBlocked()) throw new Error("upstream blocked");
  const started = Date.now();
  try {
    const response = await withUpstreamSlot(() =>
      fetch(url, {
        headers: { "User-Agent": GIBS_USER_AGENT, Accept: "*/*" },
        cache: "no-store",
      }),
    );
    noteUpstream(Date.now() - started, response.ok ? null : `HTTP ${response.status}`);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : "upstream failed";
    noteUpstream(Date.now() - started, message);
    throw error;
  }
}

function readSnapshot(): GibsLayer[] {
  const file = path.join(process.cwd(), "src/lib/gibs/capabilities.snapshot.json");
  const parsed = JSON.parse(readFileSync(file, "utf8")) as { layers?: GibsLayer[] };
  return parsed.layers ?? [];
}

export async function loadCapabilities(force = false): Promise<GibsLayer[]> {
  if (!force && capsCache && Date.now() - capsCache.at < 30 * 60 * 1000) return capsCache.layers;
  try {
    const response = await gibsFetch(GIBS_CAPABILITIES_URL);
    if (!response.ok) throw new Error(`capabilities HTTP ${response.status}`);
    const xml = await response.text();
    const layers = parseCapabilities(xml);
    if (layers.length === 0) throw new Error("capabilities contained no Web Mercator layers");
    capsCache = { at: Date.now(), layers };
    return layers;
  } catch (error) {
    const fallback = readSnapshot();
    if (fallback.length === 0) throw error;
    capsCache = { at: Date.now(), layers: fallback };
    return fallback;
  }
}

export function tileUrl(layer: GibsLayer, date: string, z: number, x: number, y: number): string {
  const time = layer.hasTime ? date : "default";
  return layer.template
    .replace("{Time}", time)
    .replace("{TileMatrixSet}", layer.tileMatrixSet)
    .replace("{TileMatrix}", String(z))
    .replace("{TileRow}", String(y))
    .replace("{TileCol}", String(x));
}

export async function fetchUpstreamTile(layer: GibsLayer, date: string, z: number, x: number, y: number): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (tilesBlocked()) throw new Error("tile upstream blocked");
  const response = await gibsFetch(tileUrl(layer, date, z, x, y));
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`tile HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const contentType = response.headers.get("content-type") ?? layer.format;
  if (!contentType.includes("image")) return null;
  return { bytes, contentType };
}

async function dateHasPicture(layer: GibsLayer, date: string): Promise<boolean> {
  const tile = await fetchUpstreamTile(layer, date, PROBE.z, PROBE.x, PROBE.y);
  if (!tile) return false;
  return jpegHasPicture(tile.bytes);
}

export async function newestPictureDate(layer: GibsLayer, today = utcToday()): Promise<DateChoice | null> {
  if (!layer.hasTime) return { date: "default", probed: ["default"], windowMissed: false };
  const cached = dateCache.get(layer.id);
  if (cached && Date.now() - cached.at < 30 * 60 * 1000) return cached.choice;
  const choice = await chooseNewestDate(today, (date) => dateHasPicture(layer, date));
  dateCache.set(layer.id, { at: Date.now(), choice });
  return choice;
}

export type CatalogLayer = {
  role: GibsRole;
  id: string;
  title: string;
  maxZoom: number;
  date: string;
  windowMissed: boolean;
  probed: string[];
};

export async function buildCatalog(): Promise<{ layers: CatalogLayer[]; checkedAt: string }> {
  const caps = await loadCapabilities();
  const today = utcToday();
  const picked: CatalogLayer[] = [];

  for (const role of ["modis", "viirs"] as const) {
    const candidates = familyLayers(caps, role).sort((a, b) => (b.timeDefault ?? "").localeCompare(a.timeDefault ?? ""));
    let best: CatalogLayer | null = null;
    for (const layer of candidates) {
      const choice = await newestPictureDate(layer, today);
      if (!choice) continue;
      if (!best || choice.date > best.date) {
        best = {
          role,
          id: layer.id,
          title: layer.title,
          maxZoom: layer.maxZoom,
          date: choice.date,
          windowMissed: choice.windowMissed,
          probed: choice.probed,
        };
      }
      if (best && !best.windowMissed) break;
    }
    if (best) picked.push(best);
  }

  const blue = preferBlueMarble(caps);
  if (blue) {
    picked.push({
      role: "blue-marble",
      id: blue.id,
      title: blue.title,
      maxZoom: blue.maxZoom,
      date: "default",
      windowMissed: false,
      probed: ["default"],
    });
  }

  return { layers: picked, checkedAt: new Date().toISOString() };
}
