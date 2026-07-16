"use client";

import { memo, useState } from "react";
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type { NexusState } from "@/components/NexusPanel.types";
import type { OsirisLayerId, OsirisLayerState } from "@/lib/osiris-layers";
import type { SatellitePosition } from "@/lib/satellites";
import type { GlobeLayerFlags } from "@/lib/globe-layer-flags";
import type { GlobePov } from "@/lib/globe-navigation";
import type { MapNode } from "@/lib/countries";
import type { Earthquake } from "@/lib/earthquakes";
import type { EonetEvent } from "@/lib/nasa-earth";
import type { VesselPosition } from "@/lib/marinetraffic";
import type { GdeltEvent } from "@/lib/gdelt-events";
import type { ChokepointBoard, ChokepointId } from "@/lib/chokepoints";
import type { PortBoard, PortId } from "@/lib/ports";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import type { CameraProximityPayload } from "@/lib/globe-proximity";

const FlatMapView = dynamic(() => import("@/components/FlatMapView"), { ssr: false });
const NexusPanel = dynamic(() => import("@/components/NexusPanel"), { ssr: false });

/** Page globe bag — FlatMapView fields plus selection/corridor props not rendered on the map. */
type GlobeProps = {
  layers: GlobeLayerFlags;
  selectedSatellite?: SatellitePosition | null;
  onSatelliteSelect?: (sat: SatellitePosition | null) => void;
  onSatelliteLiveUpdate?: (sat: SatellitePosition) => void;
  selectedCountryIso?: string | null;
  onSelect?: (node: MapNode | null) => void;
  earthEvents?: EonetEvent[];
  earthquakes?: Earthquake[];
  earthquakesLoading?: boolean;
  vessels?: VesselPosition[];
  selectedVesselId?: string | null;
  onVesselSelect?: (id: string | null) => void;
  gdeltEvents?: GdeltEvent[];
  onPovSnapshot?: (pov: GlobePov) => void;
  restorePov?: GlobePov | null;
  chokeBoard?: ChokepointBoard | null;
  portBoard?: PortBoard | null;
  navalIntel?: OsirisMaritimePayload | null;
  selectedChokepointId?: ChokepointId | null;
  selectedPortId?: PortId | null;
  onChokepointSelect?: (
    id: ChokepointId | null,
    opts?: { promptCorridor?: boolean }
  ) => void;
  onPortSelect?: (id: PortId | null, opts?: { promptCorridor?: boolean }) => void;
  onCameraProximity?: (payload: CameraProximityPayload) => void;
  suppressProximity?: boolean;
};
type NexusProps = ComponentProps<typeof NexusPanel>;

type Props = {
  globeProps: Omit<GlobeProps, "onSatelliteCount" | "onSatelliteLoading">;
  nexusProps: Omit<
    NexusProps,
    "satelliteCount" | "loading" | "earthquakeCount" | "earthquakesLoading"
  > & {
    mapLayers?: OsirisLayerState;
    onMapLayerToggle?: (id: OsirisLayerId) => void;
    layerCounts?: Partial<Record<OsirisLayerId, number>>;
  };
  scanlineHidden?: boolean;
  /** Hide globe under street overlay (keeps mount for POV restore). */
  mapHidden?: boolean;
  /** Hide left Nexus sidebar on mobile (bottom nav owns layers). */
  hideSidebar?: boolean;
  onSatelliteCountChange?: (count: number) => void;
  onSatelliteLoadingChange?: (loading: boolean) => void;
};

function GlobeNexusSlot({
  globeProps,
  nexusProps,
  scanlineHidden,
  mapHidden,
  hideSidebar,
  onSatelliteCountChange,
  onSatelliteLoadingChange,
}: Props) {
  const [satelliteCount, setSatelliteCount] = useState(0);
  const [satelliteLoading, setSatelliteLoading] = useState(false);
  const earthquakeCount = globeProps.earthquakes?.length ?? 0;
  const mapMode = nexusProps.state.mapMode;

  return (
    <>
      {!hideSidebar && (
        <NexusPanel
          {...nexusProps}
          satelliteCount={satelliteCount}
          loading={satelliteLoading}
          earthquakeCount={earthquakeCount}
          earthquakesLoading={globeProps.earthquakesLoading}
        />
      )}
      <div
        className={`globe-console ${mapMode === "3d" ? "globe-console--3d scanline" : "scanline"} absolute inset-0 transition-opacity duration-500 ${
          scanlineHidden || mapHidden ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <FlatMapView
          key={mapMode}
          projection={mapMode === "3d" ? "globe" : "mercator"}
          layers={globeProps.layers}
          showRadiusMeasure={nexusProps.state.showRadiusMeasure}
          basemap={
            mapMode === "3d"
              ? globeProps.layers.imageryMode === "satellite"
                ? "satellite"
                : "dark"
              : nexusProps.state.basemap
          }
          onSelect={globeProps.onSelect}
          onSatelliteCount={(n) => {
            setSatelliteCount(n);
            onSatelliteCountChange?.(n);
          }}
          onSatelliteLoading={(loading) => {
            setSatelliteLoading(loading);
            onSatelliteLoadingChange?.(loading);
          }}
          selectedSatellite={globeProps.selectedSatellite}
          onSatelliteSelect={globeProps.onSatelliteSelect}
          onSatelliteLiveUpdate={globeProps.onSatelliteLiveUpdate}
          earthEvents={globeProps.earthEvents}
          earthquakes={globeProps.earthquakes}
          vessels={globeProps.vessels}
          selectedVesselId={globeProps.selectedVesselId}
          onVesselSelect={globeProps.onVesselSelect}
          gdeltEvents={globeProps.gdeltEvents}
          onPovSnapshot={mapMode === "3d" ? globeProps.onPovSnapshot : undefined}
          restorePov={mapMode === "3d" ? globeProps.restorePov : null}
          chokeBoard={globeProps.chokeBoard}
          portBoard={globeProps.portBoard}
          navalIntel={globeProps.navalIntel}
          selectedChokepointId={globeProps.selectedChokepointId}
          selectedPortId={globeProps.selectedPortId}
          onChokepointSelect={globeProps.onChokepointSelect}
          onPortSelect={globeProps.onPortSelect}
          onCameraProximity={globeProps.onCameraProximity}
          suppressProximity={globeProps.suppressProximity}
          selectedCountryIso={globeProps.selectedCountryIso ?? null}
        />
      </div>
    </>
  );
}

function nexusStateEqual(a: NexusState, b: NexusState): boolean {
  return (
    a.showSatellites === b.showSatellites &&
    a.showEarthquakes === b.showEarthquakes &&
    a.mapMode === b.mapMode &&
    a.basemap === b.basemap
  );
}

function satHudEqual(a: SatellitePosition | null, b: SatellitePosition | null): boolean {
  if (a === b) return true;
  if (!a || !b) return !a && !b;
  return (
    a.noradId === b.noradId &&
    Math.abs(a.lat - b.lat) < 0.02 &&
    Math.abs(a.lng - b.lng) < 0.02 &&
    Math.abs(a.altKm - b.altKm) < 2 &&
    a.velocityKmS === b.velocityKmS
  );
}

function slotEqual(prev: Props, next: Props): boolean {
  return (
    prev.globeProps === next.globeProps &&
    prev.scanlineHidden === next.scanlineHidden &&
    prev.mapHidden === next.mapHidden &&
    nexusStateEqual(prev.nexusProps.state, next.nexusProps.state) &&
    prev.nexusProps.collapsed === next.nexusProps.collapsed &&
    satHudEqual(prev.nexusProps.selectedSatellite, next.nexusProps.selectedSatellite) &&
    prev.nexusProps.onChange === next.nexusProps.onChange &&
    prev.nexusProps.onClearSatellite === next.nexusProps.onClearSatellite &&
    prev.nexusProps.onToggleCollapse === next.nexusProps.onToggleCollapse
  );
}

export default memo(GlobeNexusSlot, slotEqual);
