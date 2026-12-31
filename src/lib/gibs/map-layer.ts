/** Add or replace the GIBS raster on the 2D map. The camera is not moved here. */

import type { Map as MapLibreMap } from "maplibre-gl";

import { GEO_LAND_LAYER } from "@/lib/geo/geo-style";

export const GIBS_SOURCE = "gibs-imagery";
export const GIBS_LAYER = "gibs-imagery";

export type GibsMapView = {
  layerId: string;
  date: string;
  maxZoom: number;
};

const landOpacity = new Map<string, unknown>();
const applied = new WeakMap<MapLibreMap, string>();

let staleSeen = false;

export function gibsTileUrl(layerId: string, date: string): string {
  return `bastiongibs://tile/{z}/{x}/{y}?layer=${encodeURIComponent(layerId)}&date=${encodeURIComponent(date)}`;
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
  const key = view ? `${view.layerId}|${view.date}|${view.maxZoom}` : "";
  if (applied.get(map) === key && Boolean(map.getLayer(GIBS_LAYER)) === Boolean(view)) return;
  removeGibs(map);
  applied.set(map, key);
  if (!view) {
    setLandVisible(map, false);
    return;
  }
  map.addSource(GIBS_SOURCE, {
    type: "raster",
    tiles: [gibsTileUrl(view.layerId, view.date)],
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
