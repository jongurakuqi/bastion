// Maritime chokepoint status — deviation from 30-day baselines using Brent,
// RSS disruption signals, and adsb.lol corridor traffic proxies.

import { aisConfigured, type ZoneVesselSnapshot } from "@/lib/ais-fleet";
import type { MaritimeContext } from "@/lib/maritime-snapshot";
import {
  evaluateMaritimeZone,
  fetchNewsHits,
  statusColor,
  type MaritimeStatus,
} from "@/lib/maritime-eval";
import { MOCK_DRAFT_RESTRICTION } from "@/lib/climate";

export type ChokepointStatus = MaritimeStatus;
export type ChokepointId =
  | "hormuz"
  | "malacca"
  | "suez"
  | "panama"
  | "bab"
  | "danish"
  | "good_hope"
  | "gibraltar"
  | "turkish";

export type ChokepointReading = {
  id: ChokepointId;
  name: string;
  lat: number;
  lng: number;
  status: ChokepointStatus;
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
  /** Canal draft / gauge restriction 0–100 — mock until authority feeds. */
  draftRestrictionPct?: number;
};

export type ChokepointBoard = {
  chokepoints: ChokepointReading[];
  brentToday: number | null;
  brentBaseline30: number | null;
  generatedAt: string;
};

export type ChokepointDef = {
  id: ChokepointId;
  name: string;
  lat: number;
  lng: number;
  corridor: { lat: number; lng: number }[];
  keywords: string[];
  criticalKeywords: string[];
  trafficBaseline: { mean: number; std: number };
  vesselBaseline: { mean: number; std: number };
  weights: { oil: number; news: number; traffic: number };
  draftRestrictionPct?: number;
};

export const CHOKEPOINT_DEFS: ChokepointDef[] = [
  {
    id: "hormuz",
    name: "Hormuz",
    lat: 26.56,
    lng: 56.25,
    corridor: [
      { lat: 27.2, lng: 55.4 },
      { lat: 26.8, lng: 55.9 },
      { lat: 26.56, lng: 56.25 },
      { lat: 26.2, lng: 56.7 },
      { lat: 25.6, lng: 57.4 },
    ],
    keywords: ["hormuz", "strait of hormuz", "persian gulf", "oman gulf"],
    criticalKeywords: ["block", "attack", "seizure", "mine", "closure", "iran navy"],
    trafficBaseline: { mean: 12, std: 4 },
    vesselBaseline: { mean: 32, std: 10 },
    weights: { oil: 0.45, news: 0.35, traffic: 0.2 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.hormuz,
  },
  {
    id: "malacca",
    name: "Malacca",
    lat: 2.5,
    lng: 101.0,
    corridor: [
      { lat: 1.2, lng: 100.0 },
      { lat: 2.0, lng: 100.6 },
      { lat: 2.5, lng: 101.0 },
      { lat: 3.2, lng: 101.6 },
      { lat: 4.0, lng: 102.2 },
    ],
    keywords: ["malacca", "strait of malacca", "singapore strait"],
    criticalKeywords: ["collision", "block", "closure", "piracy", "grounded"],
    trafficBaseline: { mean: 28, std: 8 },
    vesselBaseline: { mean: 95, std: 25 },
    weights: { oil: 0.15, news: 0.35, traffic: 0.5 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.malacca,
  },
  {
    id: "suez",
    name: "Suez",
    lat: 30.45,
    lng: 32.35,
    corridor: [
      { lat: 31.25, lng: 32.3 },
      { lat: 30.75, lng: 32.34 },
      { lat: 30.45, lng: 32.35 },
      { lat: 30.05, lng: 32.45 },
      { lat: 29.55, lng: 32.75 },
    ],
    keywords: ["suez", "suez canal", "red sea shipping"],
    criticalKeywords: ["block", "attack", "houthi", "closure", "ever given", "stranded"],
    trafficBaseline: { mean: 10, std: 3 },
    vesselBaseline: { mean: 28, std: 8 },
    weights: { oil: 0.3, news: 0.4, traffic: 0.3 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.suez,
  },
  {
    id: "panama",
    name: "Panama",
    lat: 9.08,
    lng: -79.68,
    corridor: [
      { lat: 9.38, lng: -79.95 },
      { lat: 9.2, lng: -79.82 },
      { lat: 9.08, lng: -79.68 },
      { lat: 8.95, lng: -79.58 },
      { lat: 8.85, lng: -79.52 },
    ],
    keywords: ["panama canal", "panama transit", "cocoli", "gatun"],
    criticalKeywords: ["drought", "closure", "restrict", "congestion", "transit delay", "lock"],
    trafficBaseline: { mean: 6, std: 2 },
    vesselBaseline: { mean: 18, std: 6 },
    weights: { oil: 0.1, news: 0.45, traffic: 0.45 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.panama,
  },
  {
    id: "bab",
    name: "Bab-el-Mandeb",
    lat: 12.58,
    lng: 43.33,
    corridor: [
      { lat: 13.4, lng: 42.6 },
      { lat: 12.9, lng: 43.0 },
      { lat: 12.58, lng: 43.33 },
      { lat: 12.1, lng: 43.8 },
      { lat: 11.6, lng: 44.4 },
    ],
    keywords: ["bab el-mandeb", "bab el mandeb", "mandeb", "red sea corridor", "gulf of aden"],
    criticalKeywords: ["houthi", "attack", "missile", "block", "strike", "drone"],
    trafficBaseline: { mean: 8, std: 3 },
    vesselBaseline: { mean: 22, std: 7 },
    weights: { oil: 0.35, news: 0.45, traffic: 0.2 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.bab,
  },
  {
    id: "danish",
    name: "Danish Straits",
    lat: 55.45,
    lng: 11.05,
    corridor: [
      { lat: 57.2, lng: 10.5 },
      { lat: 56.4, lng: 10.8 },
      { lat: 55.45, lng: 11.05 },
      { lat: 54.9, lng: 11.8 },
      { lat: 54.5, lng: 12.6 },
    ],
    keywords: ["danish straits", "great belt", "oresund", "kattegat", "belt transit"],
    criticalKeywords: ["block", "closure", "collision", "grounded", "strike", "congestion"],
    trafficBaseline: { mean: 16, std: 5 },
    vesselBaseline: { mean: 48, std: 14 },
    weights: { oil: 0.12, news: 0.38, traffic: 0.5 },
  },
  {
    id: "good_hope",
    name: "Cape of Good Hope",
    lat: -34.36,
    lng: 18.47,
    corridor: [
      { lat: -33.2, lng: 17.8 },
      { lat: -33.8, lng: 18.1 },
      { lat: -34.36, lng: 18.47 },
      { lat: -35.0, lng: 18.9 },
      { lat: -35.8, lng: 19.6 },
    ],
    keywords: ["cape of good hope", "good hope route", "cape route", "southern africa shipping"],
    criticalKeywords: ["storm", "collision", "piracy", "grounded", "block", "weather"],
    trafficBaseline: { mean: 14, std: 5 },
    vesselBaseline: { mean: 42, std: 12 },
    weights: { oil: 0.2, news: 0.35, traffic: 0.45 },
  },
  {
    id: "gibraltar",
    name: "Gibraltar",
    lat: 35.97,
    lng: -5.5,
    corridor: [
      { lat: 36.3, lng: -5.9 },
      { lat: 36.1, lng: -5.65 },
      { lat: 35.97, lng: -5.5 },
      { lat: 35.8, lng: -5.35 },
      { lat: 35.6, lng: -5.2 },
    ],
    keywords: ["strait of gibraltar", "gibraltar strait", "gibraltar transit", "alboran"],
    criticalKeywords: ["collision", "block", "closure", "grounded", "strike", "congestion"],
    trafficBaseline: { mean: 20, std: 6 },
    vesselBaseline: { mean: 72, std: 20 },
    weights: { oil: 0.18, news: 0.32, traffic: 0.5 },
  },
  {
    id: "turkish",
    name: "Turkish Straits",
    lat: 41.12,
    lng: 29.05,
    corridor: [
      { lat: 41.45, lng: 29.0 },
      { lat: 41.25, lng: 29.04 },
      { lat: 41.12, lng: 29.05 },
      { lat: 40.75, lng: 28.95 },
      { lat: 40.2, lng: 26.45 },
    ],
    keywords: ["turkish straits", "bosphorus", "dardanelles", "istanbul strait", "marmara"],
    criticalKeywords: ["block", "collision", "closure", "grounded", "transit delay", "strike"],
    trafficBaseline: { mean: 11, std: 4 },
    vesselBaseline: { mean: 38, std: 11 },
    weights: { oil: 0.22, news: 0.38, traffic: 0.4 },
    draftRestrictionPct: MOCK_DRAFT_RESTRICTION.turkish,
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

async function evaluateChokepoint(
  def: ChokepointDef,
  oilZ: number | null,
  hits: Awaited<ReturnType<typeof fetchNewsHits>>,
  trafficCount: number,
  vesselSnap?: ZoneVesselSnapshot
): Promise<ChokepointReading> {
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
    draftRestrictionPct: def.draftRestrictionPct ?? 0,
  };
}

export async function buildChokepointBoard(ctx: MaritimeContext): Promise<ChokepointBoard> {
  const chokepoints = await Promise.all(
    CHOKEPOINT_DEFS.map((def) => {
      const vesselSnap = ctx.fleet.byZone[def.id];
      const adsbCount = aisConfigured() ? 0 : ctx.adsbByZone[def.id] ?? 0;
      return evaluateChokepoint(def, ctx.oilZ, ctx.hits, adsbCount, vesselSnap);
    })
  );

  return {
    chokepoints,
    brentToday: ctx.brent.today,
    brentBaseline30: ctx.brent.baseline,
    generatedAt: new Date().toISOString(),
  };
}

export async function getChokepointBoard(): Promise<ChokepointBoard> {
  const { getMaritimeContext } = await import("@/lib/maritime-snapshot");
  const ctx = await getMaritimeContext();
  return buildChokepointBoard(ctx);
}

export function getChokepointById(
  board: ChokepointBoard,
  id: string
): ChokepointReading | null {
  return board.chokepoints.find((c) => c.id === id) ?? null;
}

export const CHOKEPOINT_HUB_ARCS: Record<
  ChokepointId,
  { lat: number; lng: number; label: string }[]
> = {
  hormuz: [
    { lat: 25.2, lng: 55.27, label: "Dubai" },
    { lat: 1.35, lng: 103.82, label: "Singapore" },
    { lat: 51.5, lng: -0.13, label: "London" },
  ],
  malacca: [
    { lat: 1.35, lng: 103.82, label: "Singapore" },
    { lat: 22.32, lng: 114.17, label: "Hong Kong" },
    { lat: 31.23, lng: 121.47, label: "Shanghai" },
  ],
  suez: [
    { lat: 51.5, lng: -0.13, label: "London" },
    { lat: 40.71, lng: -74.01, label: "New York" },
    { lat: 25.2, lng: 55.27, label: "Dubai" },
  ],
  panama: [
    { lat: 40.71, lng: -74.01, label: "New York" },
    { lat: -23.55, lng: -46.63, label: "São Paulo" },
    { lat: 33.87, lng: -118.25, label: "Los Angeles" },
  ],
  bab: [
    { lat: 25.2, lng: 55.27, label: "Dubai" },
    { lat: 51.5, lng: -0.13, label: "London" },
    { lat: 1.35, lng: 103.82, label: "Singapore" },
  ],
  danish: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 53.55, lng: 9.99, label: "Hamburg" },
    { lat: 59.33, lng: 18.07, label: "Stockholm" },
  ],
  good_hope: [
    { lat: 1.264, lng: 103.82, label: "Singapore" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 25.0, lng: 55.06, label: "Jebel Ali" },
  ],
  gibraltar: [
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 37.94, lng: 23.64, label: "Piraeus" },
    { lat: 40.67, lng: -74.04, label: "New York" },
  ],
  turkish: [
    { lat: 46.49, lng: 30.74, label: "Odessa" },
    { lat: 51.95, lng: 4.1, label: "Rotterdam" },
    { lat: 30.45, lng: 32.35, label: "Suez" },
  ],
};

export { statusColor };
