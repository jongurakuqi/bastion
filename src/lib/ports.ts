// Major port status — congestion & disruption signals (AIS + news + Brent proxy).

import { aisConfigured, type ZoneVesselSnapshot } from "@/lib/ais-fleet";
import type { MaritimeContext } from "@/lib/maritime-snapshot";
import {
  evaluateMaritimeZone,
  fetchNewsHits,
  harborCorridor,
  statusColor,
  type MaritimeStatus,
} from "@/lib/maritime-eval";

export type PortStatus = MaritimeStatus;
export type PortId =
  | "shanghai"
  | "singapore"
  | "rotterdam"
  | "antwerp"
  | "los_angeles"
  | "busan"
  | "new_york"
  | "hong_kong"
  | "port_klang"
  | "tangier"
  | "jebel_ali"
  | "hamburg"
  | "houston"
  | "piraeus"
  | "odessa";

export type PortReading = {
  id: PortId;
  name: string;
  lat: number;
  lng: number;
  status: PortStatus;
  stress: number;
  metrics: {
    oilZ: number | null;
    newsZ: number;
    trafficZ: number;
  };
  detail: {
    trafficCount: number;
    trafficBaselineMean: number;
    trafficBaselineStd: number;
    newsMentions72h: number;
    criticalNews: boolean;
    matchedHeadlines: string[];
    vessels: {
      count: number;
      anchoredCount: number;
      tankerCount: number;
      avgSpeedKn: number | null;
      available: boolean;
    };
  };
  vesselBaseline: { mean: number; std: number };
  corridor: { lat: number; lng: number }[];
  cycloneAlert?: boolean;
};

export type PortBoard = {
  ports: PortReading[];
  brentToday: number | null;
  brentBaseline30: number | null;
  generatedAt: string;
};

export type PortDef = {
  id: PortId;
  name: string;
  lat: number;
  lng: number;
  corridor: { lat: number; lng: number }[];
  keywords: string[];
  criticalKeywords: string[];
  trafficBaseline: { mean: number; std: number };
  vesselBaseline: { mean: number; std: number };
  weights: { oil: number; news: number; traffic: number };
};

export const PORT_DEFS: PortDef[] = [
  {
    id: "shanghai",
    name: "Shanghai",
    lat: 31.08,
    lng: 121.75,
    corridor: harborCorridor(31.23, 121.47, 0.4),
    keywords: ["shanghai port", "yangshan", "port of shanghai", "shanghai container"],
    criticalKeywords: ["strike", "closure", "congestion", "lockdown", "typhoon", "backlog"],
    trafficBaseline: { mean: 18, std: 6 },
    vesselBaseline: { mean: 85, std: 22 },
    weights: { oil: 0.08, news: 0.42, traffic: 0.5 },
  },
  {
    id: "singapore",
    name: "Singapore",
    lat: 1.264,
    lng: 103.82,
    corridor: harborCorridor(1.264, 103.82, 0.28),
    keywords: ["port of singapore", "singapore port", "psa singapore", "singapore anchorage"],
    criticalKeywords: ["collision", "congestion", "strike", "closure", "spill", "grounded"],
    trafficBaseline: { mean: 22, std: 7 },
    vesselBaseline: { mean: 110, std: 28 },
    weights: { oil: 0.1, news: 0.38, traffic: 0.52 },
  },
  {
    id: "rotterdam",
    name: "Rotterdam",
    lat: 51.95,
    lng: 4.1,
    corridor: harborCorridor(51.95, 4.1, 0.32),
    keywords: ["port of rotterdam", "rotterdam port", "europort", "maasvlakte"],
    criticalKeywords: ["strike", "congestion", "closure", "blockade", "drought", "low water"],
    trafficBaseline: { mean: 14, std: 5 },
    vesselBaseline: { mean: 62, std: 18 },
    weights: { oil: 0.12, news: 0.4, traffic: 0.48 },
  },
  {
    id: "antwerp",
    name: "Antwerp",
    lat: 51.28,
    lng: 4.42,
    corridor: harborCorridor(51.28, 4.42, 0.28),
    keywords: ["port of antwerp", "antwerp port", "antwerp-bruges", "zeebrugge"],
    criticalKeywords: ["strike", "congestion", "closure", "blockade", "flood"],
    trafficBaseline: { mean: 12, std: 4 },
    vesselBaseline: { mean: 48, std: 14 },
    weights: { oil: 0.1, news: 0.42, traffic: 0.48 },
  },
  {
    id: "los_angeles",
    name: "Los Angeles",
    lat: 33.74,
    lng: -118.27,
    corridor: harborCorridor(33.74, -118.27, 0.35),
    keywords: ["port of los angeles", "port of long beach", "la/lb", "san pedro bay"],
    criticalKeywords: ["strike", "congestion", "backlog", "closure", "labor", "slowdown"],
    trafficBaseline: { mean: 16, std: 5 },
    vesselBaseline: { mean: 55, std: 16 },
    weights: { oil: 0.08, news: 0.45, traffic: 0.47 },
  },
  {
    id: "busan",
    name: "Busan",
    lat: 35.1,
    lng: 129.04,
    corridor: harborCorridor(35.1, 129.04, 0.3),
    keywords: ["busan port", "port of busan", "busan new port", "korea container"],
    criticalKeywords: ["strike", "typhoon", "congestion", "closure", "collision"],
    trafficBaseline: { mean: 14, std: 5 },
    vesselBaseline: { mean: 58, std: 16 },
    weights: { oil: 0.08, news: 0.4, traffic: 0.52 },
  },
  {
    id: "new_york",
    name: "New York",
    lat: 40.67,
    lng: -74.04,
    corridor: harborCorridor(40.67, -74.04, 0.32),
    keywords: ["port of new york", "new york port", "port newark", "ny/nj port", "elizabeth port"],
    criticalKeywords: ["strike", "congestion", "closure", "labor", "storm", "backlog"],
    trafficBaseline: { mean: 15, std: 5 },
    vesselBaseline: { mean: 58, std: 16 },
    weights: { oil: 0.08, news: 0.42, traffic: 0.5 },
  },
  {
    id: "hong_kong",
    name: "Hong Kong",
    lat: 22.31,
    lng: 114.12,
    corridor: harborCorridor(22.31, 114.12, 0.28),
    keywords: ["port of hong kong", "hong kong port", "kwai chung", "victoria harbour port"],
    criticalKeywords: ["typhoon", "congestion", "strike", "closure", "collision", "backlog"],
    trafficBaseline: { mean: 16, std: 5 },
    vesselBaseline: { mean: 72, std: 18 },
    weights: { oil: 0.08, news: 0.4, traffic: 0.52 },
  },
  {
    id: "port_klang",
    name: "Port Klang",
    lat: 3.0,
    lng: 101.4,
    corridor: harborCorridor(3.0, 101.4, 0.3),
    keywords: ["port klang", "pelabuhan klang", "westport malaysia", "northport klang"],
    criticalKeywords: ["congestion", "strike", "closure", "collision", "flood", "backlog"],
    trafficBaseline: { mean: 13, std: 4 },
    vesselBaseline: { mean: 52, std: 15 },
    weights: { oil: 0.08, news: 0.4, traffic: 0.52 },
  },
  {
    id: "tangier",
    name: "Tanger Med",
    lat: 35.88,
    lng: -5.51,
    corridor: harborCorridor(35.88, -5.51, 0.3),
    keywords: ["tanger med", "tangier med", "port of tangier", "tangier port morocco"],
    criticalKeywords: ["congestion", "strike", "closure", "weather", "collision", "backlog"],
    trafficBaseline: { mean: 11, std: 4 },
    vesselBaseline: { mean: 44, std: 13 },
    weights: { oil: 0.1, news: 0.4, traffic: 0.5 },
  },
  {
    id: "jebel_ali",
    name: "Jebel Ali",
    lat: 25.0,
    lng: 55.06,
    corridor: harborCorridor(25.0, 55.06, 0.32),
    keywords: ["jebel ali", "dp world dubai", "port of dubai", "dubai port"],
    criticalKeywords: ["attack", "congestion", "closure", "fire", "strike", "blockade"],
    trafficBaseline: { mean: 12, std: 4 },
    vesselBaseline: { mean: 45, std: 14 },
    weights: { oil: 0.15, news: 0.4, traffic: 0.45 },
  },
  {
    id: "hamburg",
    name: "Hamburg",
    lat: 53.55,
    lng: 9.99,
    corridor: harborCorridor(53.55, 9.99, 0.28),
    keywords: ["port of hamburg", "hamburg port", "hhla", "elbe port"],
    criticalKeywords: ["strike", "congestion", "low water", "drought", "closure"],
    trafficBaseline: { mean: 10, std: 4 },
    vesselBaseline: { mean: 38, std: 12 },
    weights: { oil: 0.1, news: 0.42, traffic: 0.48 },
  },
  {
    id: "houston",
    name: "Houston",
    lat: 29.73,
    lng: -95.27,
    corridor: harborCorridor(29.73, -95.27, 0.38),
    keywords: ["port of houston", "houston ship channel", "houston port", "galveston bay"],
    criticalKeywords: ["hurricane", "fog", "collision", "closure", "strike", "spill"],
    trafficBaseline: { mean: 14, std: 5 },
    vesselBaseline: { mean: 52, std: 16 },
    weights: { oil: 0.25, news: 0.35, traffic: 0.4 },
  },
  {
    id: "piraeus",
    name: "Piraeus",
    lat: 37.94,
    lng: 23.64,
    corridor: harborCorridor(37.94, 23.64, 0.25),
    keywords: ["port of piraeus", "piraeus port", "piraeus container", "athens port"],
    criticalKeywords: ["strike", "congestion", "closure", "blockade", "fire"],
    trafficBaseline: { mean: 8, std: 3 },
    vesselBaseline: { mean: 32, std: 10 },
    weights: { oil: 0.1, news: 0.42, traffic: 0.48 },
  },
  {
    id: "odessa",
    name: "Odessa",
    lat: 46.49,
    lng: 30.74,
    corridor: harborCorridor(46.49, 30.74, 0.3),
    keywords: ["port of odessa", "odesa port", "ukraine grain", "black sea port odessa"],
    criticalKeywords: ["attack", "missile", "blockade", "mine", "closure", "war", "strike"],
    trafficBaseline: { mean: 4, std: 2 },
    vesselBaseline: { mean: 12, std: 6 },
    weights: { oil: 0.12, news: 0.48, traffic: 0.4 },
  },
];

function snapToMetrics(snap?: ZoneVesselSnapshot) {
  if (!snap) return undefined;
  return {
    count: snap.count,
    anchoredCount: snap.anchoredCount,
    tankerCount: snap.tankerCount,
    avgSpeedKn: snap.avgSpeedKn,
    available: snap.available,
  };
}

async function evaluatePort(
  def: PortDef,
  oilZ: number | null,
  hits: Awaited<ReturnType<typeof fetchNewsHits>>,
  trafficCount: number,
  vesselSnap?: ZoneVesselSnapshot
): Promise<PortReading> {
  const ev = evaluateMaritimeZone(def, oilZ, hits, trafficCount, snapToMetrics(vesselSnap));
  return {
    id: def.id,
    name: def.name,
    lat: def.lat,
    lng: def.lng,
    status: ev.status,
    stress: ev.stress,
    metrics: ev.metrics,
    detail: ev.detail,
    vesselBaseline: def.vesselBaseline,
    corridor: def.corridor,
  };
}

export async function buildPortBoard(ctx: MaritimeContext): Promise<PortBoard> {
  const ports = await Promise.all(
    PORT_DEFS.map((def) => {
      const vesselSnap = ctx.fleet.byZone[def.id];
      const adsbCount = aisConfigured() ? 0 : ctx.adsbByZone[def.id] ?? 0;
      return evaluatePort(def, ctx.oilZ, ctx.hits, adsbCount, vesselSnap);
    })
  );

  return {
    ports,
    brentToday: ctx.brent.today,
    brentBaseline30: ctx.brent.baseline,
    generatedAt: new Date().toISOString(),
  };
}

export async function getPortBoard(): Promise<PortBoard> {
  const { getMaritimeContext } = await import("@/lib/maritime-snapshot");
  const ctx = await getMaritimeContext();
  return buildPortBoard(ctx);
}

export function getPortById(board: PortBoard, id: string): PortReading | null {
  return board.ports.find((p) => p.id === id) ?? null;
}

export const PORT_HUB_ARCS: Record<
  PortId,
  { lat: number; lng: number; label: string }[]
> = {
  shanghai: [
    { lat: 33.74, lng: -118.27, label: "Los Angeles" },
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
  ],
  singapore: [
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
    { lat: 35.1, lng: 129.04, label: "Busan" },
    { lat: 25.0, lng: 55.06, label: "Jebel Ali" },
  ],
  rotterdam: [
    { lat: 51.28, lng: 4.42, label: "Antwerp" },
    { lat: 53.55, lng: 9.99, label: "Hamburg" },
    { lat: 37.94, lng: 23.64, label: "Piraeus" },
  ],
  antwerp: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 51.5, lng: -0.13, label: "London" },
    { lat: 37.94, lng: 23.64, label: "Piraeus" },
  ],
  los_angeles: [
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
    { lat: 29.73, lng: -95.27, label: "Houston" },
    { lat: 9.08, lng: -79.68, label: "Panama" },
  ],
  busan: [
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 33.74, lng: -118.27, label: "Los Angeles" },
  ],
  new_york: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 35.97, lng: -5.5, label: "Gibraltar" },
    { lat: 33.74, lng: -118.27, label: "Los Angeles" },
  ],
  hong_kong: [
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 35.1, lng: 129.04, label: "Busan" },
  ],
  port_klang: [
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
    { lat: 22.31, lng: 114.12, label: "Hong Kong" },
  ],
  tangier: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 35.97, lng: -5.5, label: "Gibraltar" },
    { lat: 37.94, lng: 23.64, label: "Piraeus" },
  ],
  jebel_ali: [
    { lat: 26.56, lng: 56.25, label: "Hormuz" },
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
  ],
  hamburg: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 51.28, lng: 4.42, label: "Antwerp" },
    { lat: 37.94, lng: 23.64, label: "Piraeus" },
  ],
  houston: [
    { lat: 33.74, lng: -118.27, label: "Los Angeles" },
    { lat: 29.73, lng: -95.27, label: "Gulf" },
    { lat: 9.08, lng: -79.68, label: "Panama" },
  ],
  piraeus: [
    { lat: 30.45, lng: 32.35, label: "Suez" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
  ],
  odessa: [
    { lat: 46.49, lng: 30.74, label: "Black Sea" },
    { lat: 41.01, lng: 28.98, label: "Bosphorus" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
  ],
};

export { statusColor };
