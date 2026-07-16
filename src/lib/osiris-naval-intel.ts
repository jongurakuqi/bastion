/**
 * Osiris Static Naval Intel — ports, chokepoints, optional live AIS enrichment.
 * @see https://github.com/simplifaisoul/osiris
 */

import {
  OSIRIS_CHOKEPOINTS,
  OSIRIS_NAVAL_PORTS,
  type OsirisChokepointDef,
  type OsirisNavalPortDef,
  type OsirisPortType,
} from "@/lib/osiris-naval-intel-data";
import {
  getOsirisLiveShips,
  osirisLiveAisConfigured,
  type OsirisLiveShip,
} from "@/lib/osiris-maritime-live";

export type OsirisChokeRisk = OsirisChokepointDef["risk"];
export type OsirisCongestion = "NORMAL" | "CONGESTED" | "SEVERE";

export type OsirisNavalPort = OsirisNavalPortDef & {
  id: string;
  congestion: OsirisCongestion;
  dwell_time: string;
  liveNearby: number;
  liveWaiting: number;
};

export type OsirisChokepoint = OsirisChokepointDef & {
  id: string;
  liveNearby: number;
};

export type OsirisMaritimePayload = {
  ports: OsirisNavalPort[];
  chokepoints: OsirisChokepoint[];
  ships: OsirisLiveShip[];
  total_ports: number;
  total_chokepoints: number;
  total_ships: number;
  timestamp: string;
  source: "osiris-static-naval-intel";
  liveAis: boolean;
};

function slugId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dx = (lng1 - lng2) * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  const dy = lat1 - lat2;
  return Math.sqrt(dx * dx + dy * dy) * 111.32;
}

function enrichPorts(ports: OsirisNavalPortDef[], ships: OsirisLiveShip[]): OsirisNavalPort[] {
  return ports.map((port) => {
    let liveNearby = 0;
    let liveWaiting = 0;

    for (const ship of ships) {
      if (distanceKm(port.lat, port.lng, ship.lat, ship.lng) < 50) {
        liveNearby++;
        if (ship.speed < 0.5 && ship.type !== "military") liveWaiting++;
      }
    }

    const congestionRatio = liveNearby > 0 ? liveWaiting / liveNearby : 0;
    let congestion: OsirisCongestion = "NORMAL";
    let dwell_time = "1-2 Days";

    if (congestionRatio > 0.6 || liveWaiting > 30) {
      congestion = "SEVERE";
      dwell_time = "7+ Days";
    } else if (congestionRatio > 0.4 || liveWaiting > 15) {
      congestion = "CONGESTED";
      dwell_time = "3-5 Days";
    }

    const volumeBase = port.volume ?? port.fleet ?? "—";
    const volume =
      liveNearby > 0
        ? `${volumeBase} | LIVE: ${liveNearby} (WAITING: ${liveWaiting})`
        : volumeBase;

    return {
      ...port,
      id: slugId(port.name),
      volume,
      congestion,
      dwell_time,
      liveNearby,
      liveWaiting,
    };
  });
}

function enrichChokepoints(
  chokes: OsirisChokepointDef[],
  ships: OsirisLiveShip[]
): OsirisChokepoint[] {
  return chokes.map((choke) => {
    let liveNearby = 0;
    for (const ship of ships) {
      if (distanceKm(choke.lat, choke.lng, ship.lat, ship.lng) < 100) liveNearby++;
    }

    let risk = choke.risk;
    if (liveNearby > 50) risk = "CRITICAL";
    else if (liveNearby > 20 && risk !== "CRITICAL") risk = "HIGH";
    else if (liveNearby > 5 && risk === "LOW") risk = "ELEVATED";

    const traffic =
      liveNearby > 0 ? `${choke.traffic} | LIVE SHIPS: ${liveNearby}` : choke.traffic;

    return {
      ...choke,
      id: slugId(choke.name),
      traffic,
      risk,
      liveNearby,
    };
  });
}

export function buildOsirisMaritimePayload(): OsirisMaritimePayload {
  const ships = getOsirisLiveShips();
  const ports = enrichPorts(OSIRIS_NAVAL_PORTS, ships);
  const chokepoints = enrichChokepoints(OSIRIS_CHOKEPOINTS, ships);

  return {
    ports,
    chokepoints,
    ships,
    total_ports: ports.length,
    total_chokepoints: chokepoints.length,
    total_ships: ships.length,
    timestamp: new Date().toISOString(),
    source: "osiris-static-naval-intel",
    liveAis: osirisLiveAisConfigured(),
  };
}

export function osirisPortColor(type: OsirisPortType): string {
  if (type === "naval") return "#D32F2F";
  if (type === "energy") return "#E65100";
  return "#26C6DA";
}

export function osirisChokeRiskColor(risk: OsirisChokeRisk): string {
  switch (risk) {
    case "CRITICAL":
      return "#FF1744";
    case "HIGH":
      return "#FF5722";
    case "ELEVATED":
      return "#FF9500";
    case "MODERATE":
      return "#FFC107";
    default:
      return "#94a3b8";
  }
}

export function osirisPortsToGeoJson(payload: OsirisMaritimePayload | null): GeoJSON.FeatureCollection {
  if (!payload) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: payload.ports.map((p) => ({
      type: "Feature",
      id: p.id,
      properties: {
        id: p.id,
        name: p.name,
        country: p.country,
        type: p.type,
        volume: p.volume,
        fleet: p.fleet ?? "",
        rank: p.rank ?? 0,
        color: osirisPortColor(p.type),
        congestion: p.congestion,
        liveNearby: p.liveNearby,
      },
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
    })),
  };
}

export function osirisChokepointsToGeoJson(
  payload: OsirisMaritimePayload | null
): GeoJSON.FeatureCollection {
  if (!payload) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: payload.chokepoints.map((c) => ({
      type: "Feature",
      id: c.id,
      properties: {
        id: c.id,
        name: c.name,
        traffic: c.traffic,
        risk: c.risk,
        color: osirisChokeRiskColor(c.risk),
        liveNearby: c.liveNearby,
      },
      geometry: { type: "Point", coordinates: [c.lng, c.lat] },
    })),
  };
}

export function osirisShipsToGeoJson(payload: OsirisMaritimePayload | null): GeoJSON.FeatureCollection {
  if (!payload?.ships.length) return { type: "FeatureCollection", features: [] };
  return {
    type: "FeatureCollection",
    features: payload.ships.map((s) => ({
      type: "Feature",
      id: String(s.mmsi),
      properties: {
        id: String(s.mmsi),
        name: s.name ?? String(s.mmsi),
        type: s.type,
        speed: s.speed,
        heading: s.heading ?? 0,
        destination: s.destination ?? "",
        color: s.type === "military" ? "#FF3D3D" : s.type === "tanker" ? "#FF9500" : "#00BCD4",
      },
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
    })),
  };
}

export { OSIRIS_NAVAL_PORTS, OSIRIS_CHOKEPOINTS };
