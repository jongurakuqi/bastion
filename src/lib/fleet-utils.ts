import {
  summarizeVessels,
  type VesselFleetSnapshot,
  type VesselPosition,
  type ZoneVesselSnapshot,
} from "@/lib/marinetraffic";
import {
  filterVesselsNearMaritimeZones,
} from "@/lib/maritime-zone-filter";
import {
  filterVesselsWithinRadius,
  MARITIME_AIS_RADIUS_KM,
} from "@/lib/maritime-zones";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import { PORT_DEFS } from "@/lib/ports";

const MARITIME_ZONE_BY_ID = new Map<string, { lat: number; lng: number }>(
  [
    ...CHOKEPOINT_DEFS.map((d) => [d.id, { lat: d.lat, lng: d.lng }] as const),
    ...PORT_DEFS.map((d) => [d.id, { lat: d.lat, lng: d.lng }] as const),
  ]
);

/** Re-apply the zone radius before storing or transmitting fleet data. */
export function enforceZoneRadiusFleet(
  byZone: Record<string, ZoneVesselSnapshot>,
  radiusKm = MARITIME_AIS_RADIUS_KM
): Record<string, ZoneVesselSnapshot> {
  const out: Record<string, ZoneVesselSnapshot> = {};
  for (const [zoneId, snap] of Object.entries(byZone)) {
    const def = MARITIME_ZONE_BY_ID.get(zoneId);
    if (!def) continue;
    const vessels = filterVesselsWithinRadius(snap.vessels, def.lat, def.lng, radiusKm);
    out[zoneId] = summarizeVessels(zoneId, vessels, snap.error, snap.source);
  }
  return out;
}

/** Merge zone snapshots into a deduped vessel list (globe / map layers). */
export function vesselsFromFleetByZone(
  byZone: Record<string, Pick<ZoneVesselSnapshot, "vessels">>
): VesselPosition[] {
  const seen = new Set<string>();
  const all: VesselPosition[] = [];
  for (const snap of Object.values(byZone)) {
    for (const v of snap.vessels) {
      const key = v.mmsi || v.id;
      if (seen.has(key)) continue;
      seen.add(key);
      all.push(v);
    }
  }
  return all;
}

export function sanitizeFleetSnapshot(
  fleet: VesselFleetSnapshot,
  radiusKm = MARITIME_AIS_RADIUS_KM
): VesselFleetSnapshot & { radiusKm: number } {
  const byZone = enforceZoneRadiusFleet(fleet.byZone, radiusKm);
  const all = vesselsFromFleetByZone(byZone);
  return { ...fleet, byZone, all, radiusKm };
}

type GlobeVesselOpts = {
  showShips?: boolean;
  fleetAvailable?: boolean;
};

/** Vessels within 200 km of any chokepoint/port — no subsampling. */
export function vesselsForGlobeDisplay(
  byZone: Record<string, ZoneVesselSnapshot>,
  { showShips = true, fleetAvailable = true }: GlobeVesselOpts = {}
): VesselPosition[] {
  if (!showShips) return [];
  const sanitized = enforceZoneRadiusFleet(byZone);
  const list = filterVesselsNearMaritimeZones(vesselsFromFleetByZone(sanitized));
  if (!fleetAvailable && list.length === 0) return [];
  return list;
}
