/** Nexus / globe rendering flags. */

import type { MapViewMode } from "@/components/NexusPanel.types";
import type { OsirisLayerState } from "@/lib/osiris-layers";

export type { MapViewMode };

export type GlobeLayerFlags = {
  mapMode: MapViewMode;
  showSatellites: boolean;
  showConflicts: boolean;
  imageryMode: "dark" | "satellite";
  showEarthEvents: boolean;
  /** USGS M2.5+ seismic layer (OSIRIS HAZARD / Seismic). */
  showEarthquakes: boolean;
  /** Curated trade routes + choke/port overlays (no AIS icons). */
  showMaritime: boolean;
  /** Live AIS ship icons on the map. */
  showShips: boolean;
  /** Submarine cable GeoJSON (OSIRIS NETWORK). */
  showCables: boolean;
  /** GDELT geo events (OSIRIS THREAT / global_incidents). */
  showGlobalIncidents: boolean;
  /** Solar terminator night fill (OSIRIS DISPLAY). */
  showDayNight: boolean;
  showWaterLevels: boolean;
  showHeatAnomaly: boolean;
  showIceFog: boolean;
  showCyclones: boolean;
};

export function globeFlagsFromOsirisLayers(
  mapMode: MapViewMode,
  showSatellites: boolean,
  osiris: OsirisLayerState
): GlobeLayerFlags {
  return {
    mapMode,
    showSatellites,
    showConflicts: true,
    imageryMode: "dark",
    showEarthEvents: true,
    showEarthquakes: osiris.earthquakes,
    showMaritime: osiris.maritime,
    showShips: osiris.ships,
    showCables: osiris.cables,
    showGlobalIncidents: osiris.global_incidents,
    showDayNight: osiris.day_night,
    showWaterLevels: false,
    showHeatAnomaly: false,
    showIceFog: false,
    showCyclones: false,
  };
}

/** @deprecated Use globeFlagsFromOsirisLayers */
export function globeFlagsFromNexus(
  mapMode: MapViewMode,
  showSatellites: boolean,
  showEarthquakes = true
): GlobeLayerFlags {
  return globeFlagsFromOsirisLayers(mapMode, showSatellites, {
    maritime: true,
    ships: true,
    cables: false,
    earthquakes: showEarthquakes,
    global_incidents: true,
    day_night: true,
    cctv: false,
    live_news: false,
    news_feed: false,
    sdk_sea: false,
    sdk_air: false,
    sdk_naval: false,
  });
}
