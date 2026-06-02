// Maritime chokepoint status — deviation from 30-day baselines using Brent
// (Yahoo Finance), RSS disruption signals, and adsb.lol corridor traffic proxies.

import { getAdsbCountAt } from "@/lib/adsb";
import {
  getFleetNearChokepoints,
  aisConfigured,
  type ChokepointVesselSnapshot,
} from "@/lib/ais-fleet";

export type ChokepointStatus = "NORMAL" | "WATCH" | "ALERT";
export type ChokepointId = "hormuz" | "malacca" | "suez" | "panama" | "bab";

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
    /** MarineTraffic AIS within 50 km (when configured). */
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
  /** Typical ship count in 50 km (MarineTraffic AIS). */
  vesselBaseline: { mean: number; std: number };
  weights: { oil: number; news: number; traffic: number };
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
  },
];

const RSS_FEEDS = [
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://feeds.reuters.com/reuters/worldNews",
  "https://www.theguardian.com/world/rss",
];

const cacheOpts = { next: { revalidate: 60 * 15 } } as const;

function zScore(today: number, history: number[]): number {
  if (history.length < 5) return 0;
  const mean = history.reduce((a, b) => a + b, 0) / history.length;
  const variance =
    history.reduce((a, b) => a + (b - mean) ** 2, 0) / history.length;
  const std = Math.sqrt(variance) || 1;
  return (today - mean) / std;
}

function trafficStressZ(z: number): number {
  if (z < 0) return Math.abs(z);
  return z * 0.55;
}

function classifyStatus(stress: number, criticalNews: boolean): ChokepointStatus {
  if (criticalNews || stress >= 1.65) return "ALERT";
  if (stress >= 0.85) return "WATCH";
  return "NORMAL";
}

async function fetchBrent30d(): Promise<{
  today: number | null;
  history: number[];
  baseline: number | null;
}> {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/BZ%3DF?interval=1d&range=1mo";
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SovereignOracle/1.0)" },
      ...cacheOpts,
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return { today: null, history: [], baseline: null };
    const json = (await res.json()) as {
      chart?: {
        result?: {
          indicators?: { quote?: { close?: (number | null)[] }[] };
        }[];
      };
    };
    const closes = json?.chart?.result?.[0]?.indicators?.quote?.[0]?.close ?? [];
    const values = closes.filter(
      (v): v is number => typeof v === "number" && Number.isFinite(v)
    );
    if (!values.length) return { today: null, history: [], baseline: null };
    const today = values[values.length - 1];
    const history = values.slice(0, -1).slice(-30);
    const baseline =
      history.length > 0
        ? history.reduce((a, b) => a + b, 0) / history.length
        : null;
    return { today, history, baseline };
  } catch {
    return { today: null, history: [], baseline: null };
  }
}

type NewsHit = { text: string; title: string; hoursAgo: number };

async function fetchNewsHits(): Promise<NewsHit[]> {
  const hits: NewsHit[] = [];
  const now = Date.now();

  await Promise.all(
    RSS_FEEDS.map(async (feedUrl) => {
      try {
        const res = await fetch(feedUrl, {
          ...cacheOpts,
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) return;
        const xml = await res.text();
        const items = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
        for (const block of items.slice(0, 25)) {
          const titleRaw = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "";
          const title = titleRaw
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
            .replace(/<[^>]+>/g, "")
            .trim();
          const desc = (block.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] ?? "")
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
            .replace(/<[^>]+>/g, "")
            .trim();
          const pub = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i)?.[1] ?? "";
          const pubMs = pub ? Date.parse(pub) : now;
          const hoursAgo = Number.isFinite(pubMs)
            ? Math.max(0, (now - pubMs) / 3_600_000)
            : 24;
          hits.push({ text: `${title} ${desc}`.toLowerCase(), title, hoursAgo });
        }
      } catch {
        /* skip feed */
      }
    })
  );

  return hits;
}

function newsMetrics(
  def: ChokepointDef,
  hits: NewsHit[]
): {
  newsZ: number;
  criticalNews: boolean;
  mentions72h: number;
  matchedHeadlines: string[];
} {
  const recent = hits.filter((h) => h.hoursAgo <= 72);
  let mentionCount = 0;
  let criticalNews = false;
  const matchedHeadlines: string[] = [];

  for (const hit of recent) {
    const matched = def.keywords.some((k) => hit.text.includes(k));
    if (!matched) continue;
    mentionCount += hit.hoursAgo <= 24 ? 1 : 0.5;
    if (matchedHeadlines.length < 4 && hit.title) {
      matchedHeadlines.push(hit.title);
    }
    if (def.criticalKeywords.some((k) => hit.text.includes(k))) {
      criticalNews = true;
    }
  }

  const baselineDaily = 0.12;
  const newsZ = (mentionCount - baselineDaily) / Math.sqrt(baselineDaily);
  return {
    newsZ: Math.max(0, newsZ),
    criticalNews,
    mentions72h: Math.round(mentionCount * 10) / 10,
    matchedHeadlines,
  };
}

async function evaluateChokepoint(
  def: ChokepointDef,
  oilZ: number | null,
  hits: NewsHit[],
  trafficCount: number,
  vesselSnap?: ChokepointVesselSnapshot
): Promise<ChokepointReading> {
  const { newsZ, criticalNews, mentions72h, matchedHeadlines } = newsMetrics(def, hits);

  const useAis = vesselSnap?.available && aisConfigured();
  const trafficMean = useAis ? def.vesselBaseline.mean : def.trafficBaseline.mean;
  const trafficStd = useAis ? def.vesselBaseline.std : def.trafficBaseline.std;
  const effectiveCount = useAis ? vesselSnap!.count : trafficCount;

  const rawTrafficZ = (effectiveCount - trafficMean) / (trafficStd || 1);
  let tStress = trafficStressZ(rawTrafficZ);

  if (useAis && vesselSnap && vesselSnap.count > 0) {
    const anchoredRatio = vesselSnap.anchoredCount / vesselSnap.count;
    if (anchoredRatio > 0.35) tStress += (anchoredRatio - 0.35) * 1.8;
  }

  const oilTerm =
    oilZ !== null && def.weights.oil > 0 ? Math.abs(oilZ) * def.weights.oil : 0;
  const newsTerm = newsZ * def.weights.news;
  const trafficTerm = tStress * def.weights.traffic;
  const stress = oilTerm + newsTerm + trafficTerm;

  return {
    id: def.id,
    name: def.name,
    lat: def.lat,
    lng: def.lng,
    status: classifyStatus(stress, criticalNews),
    stress: Math.round(stress * 100) / 100,
    metrics: {
      oilZ: oilZ !== null && def.weights.oil > 0 ? Math.round(oilZ * 100) / 100 : null,
      newsZ: Math.round(newsZ * 100) / 100,
      trafficZ: Math.round(rawTrafficZ * 100) / 100,
    },
    detail: {
      trafficCount: effectiveCount,
      trafficBaselineMean: trafficMean,
      trafficBaselineStd: trafficStd,
      newsMentions72h: mentions72h,
      criticalNews,
      matchedHeadlines,
      vessels: {
        count: vesselSnap?.count ?? 0,
        anchoredCount: vesselSnap?.anchoredCount ?? 0,
        tankerCount: vesselSnap?.tankerCount ?? 0,
        avgSpeedKn: vesselSnap?.avgSpeedKn ?? null,
        available: Boolean(vesselSnap?.available),
      },
    },
    vesselBaseline: def.vesselBaseline,
    corridor: def.corridor,
  };
}

export async function getChokepointBoard(): Promise<ChokepointBoard> {
  const [brent, hits, fleet] = await Promise.all([
    fetchBrent30d(),
    fetchNewsHits(),
    getFleetNearChokepoints(
      CHOKEPOINT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng })),
      50
    ),
  ]);

  const adsbCounts = aisConfigured()
    ? []
    : await Promise.all(
        CHOKEPOINT_DEFS.map((d) => getAdsbCountAt(d.lat, d.lng, 80))
      );

  const oilZ =
    brent.today !== null && brent.history.length >= 5
      ? zScore(brent.today, brent.history)
      : null;

  const chokepoints = await Promise.all(
    CHOKEPOINT_DEFS.map((def, i) => {
      const vesselSnap = fleet.byChokepoint[def.id];
      const adsbCount = aisConfigured() ? 0 : adsbCounts[i] ?? 0;
      return evaluateChokepoint(def, oilZ, hits, adsbCount, vesselSnap);
    })
  );

  return {
    chokepoints,
    brentToday: brent.today,
    brentBaseline30: brent.baseline,
    generatedAt: new Date().toISOString(),
  };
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
};

export function statusColor(status: ChokepointStatus): string {
  if (status === "ALERT") return "#f87171";
  if (status === "WATCH") return "#fbbf24";
  return "#34d399";
}
