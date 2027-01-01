/** Port and chokepoint markers for Hyperion. Vessel layers stay empty until a source reports positions. */

import type { Map as MapLibreMap } from "maplibre-gl";

import { CHOKEPOINTS, PORTS } from "@/data/places";
import type { HyperionLayerId } from "@/lib/hyperion/catalog";

const PORT_SOURCE = "hyp-ports";
const CHOKE_SOURCE = "hyp-chokepoints";
const PORT_LAYER = "hyp-ports";
const PORT_LABEL = "hyp-port-labels";
const CHOKE_LAYER = "hyp-chokepoints";
const CHOKE_LABEL = "hyp-chokepoint-labels";

function collection(places: { id: string; name: string; lon: number; lat: number }[]) {
  return {
    type: "FeatureCollection" as const,
    features: places.map((place) => ({
      type: "Feature" as const,
      properties: { id: place.id, name: place.name },
      geometry: { type: "Point" as const, coordinates: [place.lon, place.lat] },
    })),
  };
}

function ensure(map: MapLibreMap) {
  if (!map.getSource(PORT_SOURCE)) {
    map.addSource(PORT_SOURCE, { type: "geojson", data: collection(PORTS) });
  }
  if (!map.getSource(CHOKE_SOURCE)) {
    map.addSource(CHOKE_SOURCE, { type: "geojson", data: collection(CHOKEPOINTS) });
  }
  if (!map.getLayer(PORT_LAYER)) {
    map.addLayer({
      id: PORT_LAYER,
      type: "circle",
      source: PORT_SOURCE,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 3, 8, 6],
        "circle-color": "#7dcea0",
        "circle-stroke-width": 1,
        "circle-stroke-color": "#04140c",
      },
    });
  }
  if (!map.getLayer(PORT_LABEL)) {
    map.addLayer({
      id: PORT_LABEL,
      type: "symbol",
      source: PORT_SOURCE,
      minzoom: 4,
      layout: {
        "text-field": ["get", "name"],
        "text-size": 11,
        "text-offset": [0, 1.1],
        "text-anchor": "top",
      },
      paint: {
        "text-color": "#d7f5e4",
        "text-halo-color": "#020806",
        "text-halo-width": 1.2,
      },
    });
  }
  if (!map.getLayer(CHOKE_LAYER)) {
    map.addLayer({
      id: CHOKE_LAYER,
      type: "circle",
      source: CHOKE_SOURCE,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 4, 8, 7],
        "circle-color": "#e6c23a",
        "circle-stroke-width": 1,
        "circle-stroke-color": "#1a1404",
      },
    });
  }
  if (!map.getLayer(CHOKE_LABEL)) {
    map.addLayer({
      id: CHOKE_LABEL,
      type: "symbol",
      source: CHOKE_SOURCE,
      minzoom: 3,
      layout: {
        "text-field": ["get", "name"],
        "text-size": 11,
        "text-offset": [0, 1.15],
        "text-anchor": "top",
      },
      paint: {
        "text-color": "#f3e6b0",
        "text-halo-color": "#020806",
        "text-halo-width": 1.2,
      },
    });
  }
}

function setVisible(map: MapLibreMap, id: string, on: boolean) {
  if (!map.getLayer(id)) return;
  const next = on ? "visible" : "none";
  if (map.getLayoutProperty(id, "visibility") === next) return;
  map.setLayoutProperty(id, "visibility", next);
}

export function syncHyperionLayers(
  map: MapLibreMap,
  on: boolean,
  layers: Record<HyperionLayerId, boolean>,
) {
  if (!map.isStyleLoaded() && !map.getStyle()?.layers?.length) {
    map.once("idle", () => syncHyperionLayers(map, on, layers));
    return;
  }
  if (!on) {
    for (const id of [PORT_LAYER, PORT_LABEL, CHOKE_LAYER, CHOKE_LABEL]) setVisible(map, id, false);
    return;
  }
  ensure(map);
  setVisible(map, PORT_LAYER, layers.ports);
  setVisible(map, PORT_LABEL, layers.ports);
  setVisible(map, CHOKE_LAYER, layers.chokepoints);
  setVisible(map, CHOKE_LABEL, layers.chokepoints);
}
