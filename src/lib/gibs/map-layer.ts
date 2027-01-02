/** Add or replace the GIBS raster on the 2D map. The camera is not moved here. */

import type { Map as MapLibreMap } from "maplibre-gl";

import { GEO_LAND_LAYER } from "@/lib/geo/geo-style";
import { radarLookFromMap, restyleRadarPixels } from "@/lib/satellite/radar-look";

export const GIBS_SOURCE = "gibs-imagery";
export const GIBS_LAYER = "gibs-imagery";

export type GibsMapView = {
  layerId: string;
  date: string;
  maxZoom: number;
  look?: "radar" | "radar-raw" | "true-colour";
};

const landOpacity = new Map<string, unknown>();
const applied = new WeakMap<MapLibreMap, string>();
const pendingGibs = new WeakMap<MapLibreMap, GibsMapView | null>();
const waitingGibs = new WeakSet<MapLibreMap>();

let staleSeen = false;

export function gibsTileUrl(
  layerId: string,
  date: string,
  look: "radar" | "radar-raw" | "true-colour" = "true-colour",
): string {
  return `bastiongibs://tile/{z}/{x}/{y}?layer=${encodeURIComponent(layerId)}&date=${encodeURIComponent(date)}&look=${look}`;
}

let radarPictureTiles = 0;

function emptyTile(): ArrayBuffer {
  const png = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGNgAAIAAAUAAXpeqz8AAAAASUVORK5CYII="),
    (char) => char.charCodeAt(0),
  );
  return png.buffer;
}

export function takeRadarPictureCount(): number {
  const count = radarPictureTiles;
  radarPictureTiles = 0;
  return count;
}

function radarTileHasBytes(buffer: ArrayBuffer): boolean {
  return buffer.byteLength >= 2000;
}

async function restyleRadarTile(buffer: ArrayBuffer, look: "radar" | "radar-raw"): Promise<ArrayBuffer> {
  // Developer raw keeps the source tile so speckle and interference stay visible.
  if (radarLookFromMap(look) === "raw") return buffer;
  const bitmap = await createImageBitmap(new Blob([buffer]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return buffer;
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  restyleRadarPixels(image.data, canvas.width, canvas.height, "clean");
  ctx.putImageData(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return blob.arrayBuffer();
}

async function loadRadarTile(
  layer: string,
  date: string,
  z: string,
  x: string,
  y: string,
  look: "radar" | "radar-raw",
): Promise<ArrayBuffer> {
  const response = await fetch(`/api/tiles/gibs/${encodeURIComponent(layer)}/${encodeURIComponent(date)}/${z}/${x}/${y}`);
  if (response.headers.get("X-Bastion-Tile") === "stale") staleSeen = true;
  if (!response.ok) return emptyTile();
  const data = await response.arrayBuffer();
  // Keep every real Sentinel-1 tile. Dark water still belongs in the SAR picture.
  if (radarTileHasBytes(data)) {
    radarPictureTiles += 1;
    return restyleRadarTile(data, look);
  }
  return emptyTile();
}

export function takeStaleFlag(): boolean {
  const seen = staleSeen;
  staleSeen = false;
  return seen;
}

export function registerGibsProtocol(addProtocol: (name: string, load: (params: { url: string }) => Promise<{ data: ArrayBuffer }>) => void) {
  addProtocol("bastiongibs", async (params) => {
    const url = new URL(params.url.replace("bastiongibs://", "https://bastion.local/"));
    const parts = url.pathname.split("/").filter(Boolean);
    const z = parts[1] ?? "";
    const x = parts[2] ?? "";
    const y = parts[3] ?? "";
    const layer = url.searchParams.get("layer") ?? "";
    const date = url.searchParams.get("date") ?? "";
    const look = url.searchParams.get("look") ?? "true-colour";
    if (look === "radar" || look === "radar-raw") return { data: await loadRadarTile(layer, date, z, x, y, look) };
    const response = await fetch(`/api/tiles/gibs/${encodeURIComponent(layer)}/${encodeURIComponent(date)}/${z}/${x}/${y}`);
    if (response.headers.get("X-Bastion-Tile") === "stale") staleSeen = true;
    if (!response.ok) throw new Error(`tile ${response.status}`);
    return { data: await response.arrayBuffer() };
  });
}

function firstLabelId(map: MapLibreMap): string | undefined {
  const layers = map.getStyle()?.layers ?? [];
  return layers.find((layer) => layer.type === "symbol")?.id;
}

/** Keep Simulation coasts, borders, streets, and labels above the SAR picture. */
function sarBeforeId(map: MapLibreMap): string | undefined {
  const layers = map.getStyle()?.layers ?? [];
  const coast = layers.find((layer) => layer.id.startsWith("geo-coast-") && !layer.id.includes("glow"));
  return coast?.id ?? firstLabelId(map);
}

function setLandVisible(map: MapLibreMap, imageryOn: boolean) {
  for (const id of Object.values(GEO_LAND_LAYER)) {
    if (!map.getLayer(id)) continue;
    if (imageryOn) {
      if (!landOpacity.has(id)) landOpacity.set(id, map.getPaintProperty(id, "fill-opacity"));
      map.setPaintProperty(id, "fill-opacity", 0.18);
    } else if (landOpacity.has(id)) {
      map.setPaintProperty(id, "fill-opacity", landOpacity.get(id) as never);
    }
  }
}

function removeGibs(map: MapLibreMap) {
  if (map.getLayer(GIBS_LAYER)) map.removeLayer(GIBS_LAYER);
  if (map.getSource(GIBS_SOURCE)) map.removeSource(GIBS_SOURCE);
}

export function syncGibsLayer(map: MapLibreMap, view: GibsMapView | null) {
  pendingGibs.set(map, view);
  // Tile loads keep isStyleLoaded() false. The layer list is enough to add or remove SAR.
  if (!styleHasLayers(map)) {
    if (!waitingGibs.has(map)) {
      waitingGibs.add(map);
      const resume = () => {
        waitingGibs.delete(map);
        syncGibsLayer(map, pendingGibs.get(map) ?? null);
      };
      map.once("idle", resume);
      map.once("load", resume);
    }
    return;
  }
  const latest = pendingGibs.get(map) ?? null;
  view = latest;
  const key = view ? `${view.layerId}|${view.date}|${view.maxZoom}|${view.look ?? "true-colour"}` : "";
  if (applied.get(map) === key && Boolean(map.getLayer(GIBS_LAYER)) === Boolean(view)) return;
  removeGibs(map);
  applied.set(map, key);
  if (!view) {
    setLandVisible(map, false);
    return;
  }
  map.addSource(GIBS_SOURCE, {
    type: "raster",
    tiles: [gibsTileUrl(view.layerId, view.date, view.look ?? "true-colour")],
    tileSize: 256,
    maxzoom: view.maxZoom,
    attribution: "Imagery: NASA GIBS / EOSDIS",
  });
  map.addLayer(
    {
      id: GIBS_LAYER,
      type: "raster",
      source: GIBS_SOURCE,
      paint: {
        "raster-opacity": ["interpolate", ["linear"], ["zoom"], 9, 0.18, 9.7, 0.86],
        "raster-fade-duration": 120,
      },
    },
    sarBeforeId(map),
  );
  setLandVisible(map, true);
}

function styleHasLayers(map: MapLibreMap): boolean {
  return (map.getStyle()?.layers?.length ?? 0) > 0;
}

const OUTBREAK_LAYERS = [
  "pp-region-heat",
  "pp-supplies",
  "pp-hospitals",
  "pp-city-halo",
  "pp-cities",
  "pp-region-labels",
  "pp-cluster-blockers",
  "pp-city-blockers",
  "pp-region-blockers",
  "pp-hospital-blockers",
  "pp-supply-blockers",
  "pp-mobility-corridors",
  "pp-mobility-hubs",
  "pp-street-people",
];

const CLOSE_MAP_LAYERS = [
  "pp-hologram-city",
  "pp-city-labels",
  "holo-bg",
  "holo-park",
  "holo-water",
  "holo-waterway",
  "holo-roads",
  "holo-rail",
];

function setLayerVisible(map: MapLibreMap, id: string, visible: boolean) {
  if (!map.getLayer(id)) return;
  const next = visible ? "visible" : "none";
  if (map.getLayoutProperty(id, "visibility") === next) return;
  map.setLayoutProperty(id, "visibility", next);
}

/**
 * Satellite mode keeps the Bastion map.
 * Outbreak layers stay off. Streets, coasts, and labels stay on while SAR is showing.
 */
export function syncSatelliteBasemap(map: MapLibreMap, on: boolean, sar = false) {
  if (!styleHasLayers(map)) {
    map.once("idle", () => syncSatelliteBasemap(map, on, sar));
    map.once("load", () => syncSatelliteBasemap(map, on, sar));
    return;
  }
  for (const id of OUTBREAK_LAYERS) setLayerVisible(map, id, !on);
  // Page 3: zoom in and out keep Simulation detail. Only the SAR picture changes.
  for (const id of CLOSE_MAP_LAYERS) setLayerVisible(map, id, true);
  // Land fills sit above the radar raster. Fade them while SAR is showing.
  // Optical sits above the land fill, so the Bastion land stays visible in scene gaps.
  if (!on) setLandVisible(map, false);
  else setLandVisible(map, sar);
}
