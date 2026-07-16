/** Globe LOD thresholds — fewer animated layers when zoomed out. */

export const LOD = {
  /** Show animated trade / maritime arcs when pulled back (OSIRIS overview). */
  hubArcsMinAltitude: 0.95,
  /** Show all corridor paths when closer than this. */
  allCorridorsMaxAltitude: 1.38,
  /** Hide city nodes when zoomed out. */
  citiesMaxAltitude: 1.55,
  /** Hide chokepoint / port markers when zoomed out. */
  maritimeMarkersMaxAltitude: 1.48,
  /** Hide conflict name labels when zoomed out. */
  conflictLabelsMaxAltitude: 2.05,
  /** Show choke/port corridors and markers on overview. */
  overviewDetailMaxAltitude: 1.95,
  /** Subsample heatmap when zoomed out (0–1 keep ratio). */
  heatSparseMinAltitude: 1.6,
  /** Hide extruded country polygons above this — huge GPU win when orbiting. */
  countryPolygonsMaxAltitude: 1.92,
  /** Hide 3D satellite meshes when pulled back. */
  satelliteMeshesMaxAltitude: 2.15,
  /** Hide 3D vessel meshes when pulled back (same band as satellites). */
  vesselMeshesMaxAltitude: 2.15,
  /** Hide country name labels when very far out. */
  countryLabelsMaxAltitude: 2.4,
} as const;

export const GLOBE_PERF = {
  /** Hard cap when merging zone AIS on the map. */
  maxVesselsOnMap: 3_500,
  /** Overview globe vessel icons — zone-scoped AIS only. */
  maxVessels: 3_000,
  vesselTickMs: 1500,
  pointResolution: 5,
  pathsTransitionMs: 0,
  pointsTransitionMs: 0,
  heatmapsTransitionMs: 0,
  cycloneAnimMs: 400,
  satelliteTickMs: 18_000,
  satelliteLiveNotifyMs: 2500,
  /** Camera/proximity work while orbiting (not every control frame). */
  proximityMs: 280,
  hudUpdateMs: 160,
  cursorUpdateMs: 72,
  heatStrideFar: 2,
  /** Globe sphere segments — 3 is the perf sweet spot for react-globe.gl. */
  globeCurvatureResolution: 3,
} as const;

export function shouldShowCountryPolygons(altitude: number): boolean {
  return altitude <= LOD.countryPolygonsMaxAltitude;
}

export function shouldShowSatelliteMeshes(altitude: number): boolean {
  return altitude <= LOD.satelliteMeshesMaxAltitude;
}

export function shouldShowVesselMeshes(altitude: number): boolean {
  return altitude <= LOD.vesselMeshesMaxAltitude;
}

export function shouldShowHubArcs(altitude: number, hasFocus: boolean): boolean {
  return !hasFocus && altitude >= LOD.hubArcsMinAltitude;
}

export function shouldShowAllCorridors(altitude: number): boolean {
  return altitude <= LOD.overviewDetailMaxAltitude;
}

export function shouldShowCityNodes(altitude: number): boolean {
  return altitude <= LOD.citiesMaxAltitude;
}

export function shouldShowMaritimeMarkers(altitude: number): boolean {
  return altitude <= LOD.overviewDetailMaxAltitude;
}

export function heatSampleStride(altitude: number): number {
  return altitude >= LOD.heatSparseMinAltitude ? GLOBE_PERF.heatStrideFar : 1;
}

/**
 * Discrete LOD bucket — only changes when a layer threshold is crossed.
 * Used to avoid React re-renders on every orbit control tick.
 */
export function cameraLodBucket(altitude: number): number {
  if (altitude > 2.35) return 0;
  if (altitude > 1.92) return 1;
  if (altitude > 1.58) return 2;
  if (altitude > LOD.heatSparseMinAltitude) return 3;
  if (altitude > LOD.citiesMaxAltitude) return 4;
  if (altitude > LOD.overviewDetailMaxAltitude) return 5;
  if (altitude > LOD.allCorridorsMaxAltitude) return 6;
  if (altitude > LOD.hubArcsMinAltitude) return 7;
  if (altitude > 1.12) return 8;
  return 9;
}
