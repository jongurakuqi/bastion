/** MapLibre config aligned with simplifaisoul/osiris (CARTO Dark Matter + Esri satellite). */

export const OSIRIS_MAP = {
  minZoom: 1.5,
  maxZoom: 18,
  /** Full vector style — streets, road names, buildings from z12+ (not nolabels). */
  darkStyle: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
  esriImagery:
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
} as const;

/** Hide CARTO place/country labels so we only show our custom country-labels layer.
 *  Road / street / building layers stay visible for detailed street context. */
export function hideBasemapCountryLabels(map: import("maplibre-gl").Map) {
  const style = map.getStyle();
  if (!style?.layers) return;
  for (const layer of style.layers) {
    if (layer.type !== "symbol") continue;
    const id = layer.id.toLowerCase();
    // Never hide road / street / highway label layers
    if (
      id.includes("road") ||
      id.includes("street") ||
      id.includes("highway") ||
      id.includes("bridge") ||
      id.includes("tunnel") ||
      id.includes("path")
    ) {
      continue;
    }
    const isCountryPlace =
      id.includes("place-country") ||
      id.includes("place_country") ||
      id.includes("place-continent") ||
      id.includes("place_continent") ||
      (id.includes("place") && id.includes("country")) ||
      (id.startsWith("place_") && (id.includes("country") || id.includes("continent")));
    if (!isCountryPlace) continue;
    try {
      map.setLayoutProperty(layer.id, "visibility", "none");
    } catch {
      /* layer may not support visibility */
    }
  }
}

export type OsirisBasemap = "dark" | "satellite";

export function satelliteRasterStyle(): import("maplibre-gl").StyleSpecification {
  return {
    version: 8,
    glyphs: "https://tiles.basemaps.cartocdn.com/fonts/{fontstack}/{range}.pbf",
    sources: {
      esri: {
        type: "raster",
        tiles: [OSIRIS_MAP.esriImagery],
        tileSize: 256,
        attribution: "Esri",
      },
    },
    layers: [
      {
        id: "esri-imagery",
        type: "raster",
        source: "esri",
        minzoom: 0,
        maxzoom: 22,
      },
    ],
  };
}
