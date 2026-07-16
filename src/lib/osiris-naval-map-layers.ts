import type { Map as MapLibreMap, Popup } from "maplibre-gl";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";

export const OSIRIS_NAVAL_INFRA_LAYER_IDS = [
  "osiris-choke-glow",
  "osiris-choke-dots",
  "osiris-naval-glow",
  "osiris-naval-dots",
] as const;

export const OSIRIS_SHIP_LAYER_IDS = ["osiris-ship-dots"] as const;

export const OSIRIS_NAVAL_LAYER_IDS = [
  ...OSIRIS_NAVAL_INFRA_LAYER_IDS,
  ...OSIRIS_SHIP_LAYER_IDS,
] as const;

type CirclePaint = Record<string, unknown>;

export function ensureOsirisNavalLayers(map: MapLibreMap): void {
  if (!map.getSource("osiris-choke")) {
    map.addSource("osiris-choke", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "osiris-choke-glow",
      type: "circle",
      source: "osiris-choke",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 10, 6, 18, 12, 28],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.2,
        "circle-blur": 1.2,
      } as CirclePaint,
    });
    map.addLayer({
      id: "osiris-choke-dots",
      type: "circle",
      source: "osiris-choke",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 3, 8, 5, 14, 7],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.85,
        "circle-stroke-width": 1,
        "circle-stroke-color": ["get", "color"],
        "circle-stroke-opacity": 0.35,
      } as CirclePaint,
    });
  }

  if (!map.getSource("osiris-naval")) {
    map.addSource("osiris-naval", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "osiris-naval-glow",
      type: "circle",
      source: "osiris-naval",
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 8, 6, 14, 12, 22],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.18,
        "circle-blur": 1,
      } as CirclePaint,
    });
    map.addLayer({
      id: "osiris-naval-dots",
      type: "circle",
      source: "osiris-naval",
      paint: {
        "circle-radius": [
          "interpolate",
          ["linear"],
          ["zoom"],
          2,
          ["match", ["get", "type"], "naval", 4, "energy", 3.5, 3],
          8,
          ["match", ["get", "type"], "naval", 5.5, "energy", 4.5, 4],
          14,
          ["match", ["get", "type"], "naval", 7, "energy", 5.5, 5],
        ],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.9,
        "circle-stroke-width": 1.2,
        "circle-stroke-color": ["get", "color"],
        "circle-stroke-opacity": 0.35,
      } as CirclePaint,
    });
  }

  if (!map.getSource("osiris-ships")) {
    map.addSource("osiris-ships", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    map.addLayer({
      id: "osiris-ship-dots",
      type: "circle",
      source: "osiris-ships",
      minzoom: 4,
      paint: {
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 2, 10, 4, 14, 5],
        "circle-color": ["get", "color"],
        "circle-opacity": 0.75,
      } as CirclePaint,
    });
  }
}

export function setOsirisNavalLayerData(
  map: MapLibreMap,
  chokeGeo: GeoJSON.FeatureCollection,
  portGeo: GeoJSON.FeatureCollection,
  shipGeo: GeoJSON.FeatureCollection
): void {
  const choke = map.getSource("osiris-choke") as import("maplibre-gl").GeoJSONSource | undefined;
  const ports = map.getSource("osiris-naval") as import("maplibre-gl").GeoJSONSource | undefined;
  const ships = map.getSource("osiris-ships") as import("maplibre-gl").GeoJSONSource | undefined;
  choke?.setData(chokeGeo as never);
  ports?.setData(portGeo as never);
  ships?.setData(shipGeo as never);
}

export function setOsirisNavalLayersVisible(
  map: MapLibreMap,
  flags: { showMaritime: boolean; showShips: boolean }
): void {
  const infraVis = flags.showMaritime ? "visible" : "none";
  const shipVis = flags.showShips ? "visible" : "none";
  for (const id of OSIRIS_NAVAL_INFRA_LAYER_IDS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", infraVis);
  }
  for (const id of OSIRIS_SHIP_LAYER_IDS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", shipVis);
  }
}

export function osirisNavalPopupHtml(props: Record<string, string | number>): string {
  const name = String(props.name ?? "Maritime node");
  const type = String(props.type ?? props.risk ?? "");
  const detail = String(props.volume ?? props.traffic ?? props.fleet ?? "");
  const live =
    props.liveNearby != null && Number(props.liveNearby) > 0
      ? `<div style="margin-top:6px;font-size:10px;color:#94a3b8">Live nearby: ${props.liveNearby}</div>`
      : "";
  return `<div style="font-family:system-ui,sans-serif;padding:2px 0;max-width:220px">
    <div style="font-size:12px;font-weight:600;color:#e2e8f0">${name}</div>
    <div style="margin-top:4px;font-size:10px;color:#64748b;text-transform:uppercase;letter-spacing:0.06em">${type}</div>
    ${detail ? `<div style="margin-top:6px;font-size:10px;line-height:1.4;color:#94a3b8">${detail}</div>` : ""}
    ${live}
  </div>`;
}

export function bindOsirisNavalPopups(map: MapLibreMap, popup: Popup): () => void {
  const onPick = (e: { lngLat: { lng: number; lat: number }; features?: GeoJSON.Feature[] }) => {
    const f = e.features?.[0];
    if (!f?.properties) return;
    popup.setLngLat(e.lngLat).setHTML(osirisNavalPopupHtml(f.properties as Record<string, string | number>)).addTo(map);
  };

  for (const layer of ["osiris-choke-dots", "osiris-naval-dots"] as const) {
    map.on("click", layer, onPick);
    map.on("mouseenter", layer, () => {
      map.getCanvas().style.cursor = "pointer";
    });
    map.on("mouseleave", layer, () => {
      map.getCanvas().style.cursor = "";
    });
  }

  return () => {
    for (const layer of ["osiris-choke-dots", "osiris-naval-dots"] as const) {
      map.off("click", layer, onPick);
    }
  };
}

export type { OsirisMaritimePayload };
