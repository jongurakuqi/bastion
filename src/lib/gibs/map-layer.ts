/** Add or replace the GIBS raster on the 2D map. The camera is not moved here. */

import type { Map as MapLibreMap } from "maplibre-gl";

import { GEO_LAND_LAYER } from "@/lib/geo/geo-style";
import { radarPixel, radarTileHasPicture } from "@/lib/satellite/radar-look";

export const GIBS_SOURCE = "gibs-imagery";
export const GIBS_LAYER = "gibs-imagery";

export type GibsMapView = {
  layerId: string;
  date: string;
  maxZoom: number;
  look?: "radar" | "true-colour";
};

const landOpacity = new Map<string, unknown>();
const applied = new WeakMap<MapLibreMap, string>();

let staleSeen = false;

export function gibsTileUrl(layerId: string, date: string, look: "radar" | "true-colour" = "true-colour"): string {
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

async function recolorRadarTile(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  if (buffer.byteLength < 2000) return emptyTile();
  try {
    return await paintRadarTile(buffer);
  } catch {
    return emptyTile();
  }
}

async function paintRadarTile(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(new Blob([buffer]));
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) return emptyTile();
  ctx.drawImage(bitmap, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  if (radarTileHasPicture(image.data)) radarPictureTiles += 1;
  for (let i = 0; i < image.data.length; i += 4) {
    const next = radarPixel(image.data[i] ?? 0, image.data[i + 1] ?? 0, image.data[i + 2] ?? 0, image.data[i + 3] ?? 0);
    image.data[i] = next[0];
    image.data[i + 1] = next[1];
    image.data[i + 2] = next[2];
    image.data[i + 3] = next[3];
  }
  ctx.putImageData(image, 0, 0);
  const blob = await canvas.convertToBlob({ type: "image/png" });
  return blob.arrayBuffer();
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
    const response = await fetch(`/api/tiles/gibs/${encodeURIComponent(layer)}/${encodeURIComponent(date)}/${z}/${x}/${y}`);
    if (response.headers.get("X-Bastion-Tile") === "stale") staleSeen = true;
    if (!response.ok) {
      if (look === "radar") return { data: emptyTile() };
      throw new Error(`tile ${response.status}`);
    }
    const data = await response.arrayBuffer();
    if (look === "radar") return { data: await recolorRadarTile(data) };
    return { data };
  });
}

function firstLabelId(map: MapLibreMap): string | undefined {
  const layers = map.getStyle()?.layers ?? [];
  return layers.find((layer) => layer.type === "symbol")?.id;
}

function setLandVisible(map: MapLibreMap, imageryOn: boolean) {
  for (const id of Object.values(GEO_LAND_LAYER)) {
    if (!map.getLayer(id)) continue;
    if (imageryOn) {
      if (!landOpacity.has(id)) landOpacity.set(id, map.getPaintProperty(id, "fill-opacity"));
      map.setPaintProperty(id, "fill-opacity", 0.04);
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
  if (!map.isStyleLoaded()) {
    map.once("idle", () => syncGibsLayer(map, view));
    return;
  }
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
      paint: { "raster-opacity": 1, "raster-fade-duration": 0 },
    },
    firstLabelId(map),
  );
  setLandVisible(map, true);
}

const savedPaint = new WeakMap<MapLibreMap, Map<string, unknown>>();

function styleHasLayers(map: MapLibreMap): boolean {
  return (map.getStyle()?.layers?.length ?? 0) > 0;
}

/** Dark land and hidden simulation labels while Satellite mode is on. */
export function syncSatelliteBasemap(map: MapLibreMap, on: boolean) {
  if (!styleHasLayers(map)) {
    map.once("idle", () => syncSatelliteBasemap(map, on));
    map.once("load", () => syncSatelliteBasemap(map, on));
    return;
  }
  const landIds = Object.values(GEO_LAND_LAYER);
  let saved = savedPaint.get(map);
  if (!saved) {
    saved = new Map();
    savedPaint.set(map, saved);
  }
  for (const id of landIds) {
    if (!map.getLayer(id)) continue;
    if (on) {
      if (!saved.has(`${id}:color`)) saved.set(`${id}:color`, map.getPaintProperty(id, "fill-color"));
      if (map.getPaintProperty(id, "fill-color") !== "#24302c") map.setPaintProperty(id, "fill-color", "#24302c");
      if (map.getPaintProperty(id, "fill-opacity") !== 1) map.setPaintProperty(id, "fill-opacity", 1);
    } else if (saved.has(`${id}:color`)) {
      map.setPaintProperty(id, "fill-color", saved.get(`${id}:color`) as never);
    }
  }
  for (const layer of map.getStyle()?.layers ?? []) {
    if (layer.type !== "symbol") continue;
    if (!layer.id.startsWith("pp-") && !layer.id.startsWith("holo-")) continue;
    const next = on ? "none" : "visible";
    if (map.getLayoutProperty(layer.id, "visibility") === next) continue;
    map.setLayoutProperty(layer.id, "visibility", next);
  }
  const simulationLayers = [
    "pp-region-heat",
    "pp-supplies",
    "pp-hospitals",
    "pp-city-halo",
    "pp-cities",
    "pp-region-labels",
    "pp-city-labels",
    "pp-cluster-blockers",
    "pp-city-blockers",
    "pp-region-blockers",
    "pp-hospital-blockers",
    "pp-supply-blockers",
    "pp-mobility-corridors",
    "pp-mobility-hubs",
    "pp-hologram-city",
    "pp-street-people",
    "holo-bg",
    "holo-park",
    "holo-water",
    "holo-waterway",
    "holo-roads",
    "holo-rail",
  ];
  for (const id of simulationLayers) {
    if (!map.getLayer(id)) continue;
    const next = on ? "none" : "visible";
    if (map.getLayoutProperty(id, "visibility") === next) continue;
    map.setLayoutProperty(id, "visibility", next);
  }
  if (map.getLayer("background")) {
    if (on) {
      if (!saved.has("background:color")) saved.set("background:color", map.getPaintProperty("background", "background-color"));
      map.setPaintProperty("background", "background-color", "#000000");
    } else if (saved.has("background:color")) {
      map.setPaintProperty("background", "background-color", saved.get("background:color") as never);
    }
  }
  for (const res of ["110", "50", "10"]) {
    const coast = `geo-coast-${res}`;
    const glow = `geo-coast-glow-${res}`;
    if (map.getLayer(coast)) {
      if (on) {
        if (!saved.has(`${coast}:color`)) saved.set(`${coast}:color`, map.getPaintProperty(coast, "line-color"));
        map.setPaintProperty(coast, "line-color", "#7dba8e");
      } else if (saved.has(`${coast}:color`)) {
        map.setPaintProperty(coast, "line-color", saved.get(`${coast}:color`) as never);
      }
    }
    if (map.getLayer(glow) && on) map.setPaintProperty(glow, "line-opacity", 0);
  }
  if (map.getLayer("holo-roads")) {
    if (on) {
      if (!saved.has("holo-roads:opacity")) saved.set("holo-roads:opacity", map.getPaintProperty("holo-roads", "line-opacity"));
      map.setPaintProperty("holo-roads", "line-opacity", 0);
    } else if (saved.has("holo-roads:opacity")) {
      map.setPaintProperty("holo-roads", "line-opacity", saved.get("holo-roads:opacity") as never);
    }
  }
}
