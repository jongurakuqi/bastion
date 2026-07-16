import { CHOKEPOINT_DEFS, type ChokepointBoard } from "@/lib/chokepoints";
import { PORT_DEFS, type PortBoard } from "@/lib/ports";
import { statusColor, type MaritimeStatus } from "@/lib/maritime-eval";
import { CHOKE_ICON_ID } from "@/lib/choke-map-icons";
import { PORT_ICON_ID } from "@/lib/port-map-icons";

function zoneProps(
  kind: "choke" | "port",
  id: string,
  name: string,
  status: MaritimeStatus,
  extras: Record<string, string | number> = {}
) {
  return {
    id,
    name,
    kind,
    status,
    color: statusColor(status),
    iconId: kind === "choke" ? CHOKE_ICON_ID : PORT_ICON_ID,
    ...extras,
  };
}

export function chokepointsToGeoJson(board: ChokepointBoard | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: CHOKEPOINT_DEFS.map((cp) => {
      const reading = board?.chokepoints.find((r) => r.id === cp.id);
      const status = reading?.status ?? "NORMAL";
      return {
        type: "Feature",
        id: cp.id,
        properties: zoneProps("choke", cp.id, cp.name, status, {
          stress: reading?.stress ?? 0,
          vesselCount: reading?.detail.vessels.count ?? 0,
          trafficCount: reading?.detail.trafficCount ?? 0,
          news72h: reading?.detail.newsMentions72h ?? 0,
          draftRestrictionPct: reading?.draftRestrictionPct ?? cp.draftRestrictionPct ?? 0,
        }),
        geometry: { type: "Point", coordinates: [cp.lng, cp.lat] },
      };
    }),
  };
}

export function portsToGeoJson(board: PortBoard | null): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: PORT_DEFS.map((p) => {
      const reading = board?.ports.find((r) => r.id === p.id);
      const status = reading?.status ?? "NORMAL";
      return {
        type: "Feature",
        id: p.id,
        properties: zoneProps("port", p.id, p.name, status, {
          stress: reading?.stress ?? 0,
          vesselCount: reading?.detail.vessels.count ?? 0,
          trafficCount: reading?.detail.trafficCount ?? 0,
          news72h: reading?.detail.newsMentions72h ?? 0,
        }),
        geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      };
    }),
  };
}
