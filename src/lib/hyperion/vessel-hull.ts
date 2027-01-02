/** Oriented hull polygons for reported vessels. Empty when a source has not given a position. */

import type { ShipCategory, VesselRow } from "./catalog";

const DEFAULT_SIZE: Record<ShipCategory, { lengthM: number; beamM: number }> = {
  bulk: { lengthM: 229, beamM: 32 },
  product_tanker: { lengthM: 183, beamM: 32 },
  chemical_tanker: { lengthM: 144, beamM: 23 },
  crude_tanker: { lengthM: 274, beamM: 48 },
  container: { lengthM: 294, beamM: 42 },
  lng_lpg: { lengthM: 290, beamM: 45 },
  other: { lengthM: 120, beamM: 18 },
};

export type HullFeature = {
  type: "Feature";
  properties: {
    id: string;
    name: string;
    category: ShipCategory;
    matched: boolean;
  };
  geometry: {
    type: "Polygon";
    coordinates: [number, number][][];
  };
};

function sizeOf(vessel: VesselRow): { lengthM: number; beamM: number } {
  const fallback = DEFAULT_SIZE[vessel.category];
  return {
    lengthM: vessel.lengthM && vessel.lengthM > 8 ? vessel.lengthM : fallback.lengthM,
    beamM: vessel.beamM && vessel.beamM > 3 ? vessel.beamM : fallback.beamM,
  };
}

function offset(lon: number, lat: number, eastM: number, northM: number): [number, number] {
  const dLat = northM / 111_320;
  const dLon = eastM / (111_320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  return [lon + dLon, lat + dLat];
}

/** Local hull: pointed bow, parallel midbody, flat stern. Heading is degrees clockwise from north. */
export function vesselHullRing(vessel: VesselRow): [number, number][] {
  const { lengthM, beamM } = sizeOf(vessel);
  const heading = ((vessel.course ?? 0) * Math.PI) / 180;
  const halfL = lengthM / 2;
  const halfB = beamM / 2;
  const local: [number, number][] = [
    [0, halfL],
    [halfB * 0.72, halfL * 0.62],
    [halfB, halfL * 0.28],
    [halfB, -halfL * 0.78],
    [halfB * 0.55, -halfL],
    [-halfB * 0.55, -halfL],
    [-halfB, -halfL * 0.78],
    [-halfB, halfL * 0.28],
    [-halfB * 0.72, halfL * 0.62],
  ];
  const ring = local.map(([x, y]) => {
    const east = x * Math.cos(heading) + y * Math.sin(heading);
    const north = -x * Math.sin(heading) + y * Math.cos(heading);
    return offset(vessel.lon, vessel.lat, east, north);
  });
  ring.push(ring[0]!);
  return ring;
}

export function vesselHullCollection(vessels: VesselRow[]) {
  return {
    type: "FeatureCollection" as const,
    features: vessels
      .filter((vessel) => Number.isFinite(vessel.lat) && Number.isFinite(vessel.lon))
      .map(
        (vessel): HullFeature => ({
          type: "Feature",
          properties: {
            id: vessel.id,
            name: vessel.name,
            category: vessel.category,
            matched: true,
          },
          geometry: { type: "Polygon", coordinates: [vesselHullRing(vessel)] },
        }),
      ),
  };
}

export function hullPath(): string {
  return "M12 2 L16 7 L17 11 L17 20 L14 22 L10 22 L7 20 L7 11 L8 7 Z";
}
