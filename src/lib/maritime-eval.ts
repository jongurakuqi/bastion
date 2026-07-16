// Shared maritime zone evaluation (chokepoints + ports).

export type MaritimeStatus = "NORMAL" | "WATCH" | "ALERT";

export type MaritimeZoneDef = {
  id: string;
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

export type NewsHit = { text: string; title: string; hoursAgo: number };

const RSS_FEEDS = [
  "https://feeds.bbci.co.uk/news/world/rss.xml",
  "https://feeds.reuters.com/reuters/worldNews",
  "https://www.theguardian.com/world/rss",
];

const cacheOpts = { next: { revalidate: 60 * 15 } } as const;

export function zScore(today: number, history: number[]): number {
  if (history.length < 5) return 0;
  const mean = history.reduce((a, b) => a + b, 0) / history.length;
  const variance =
    history.reduce((a, b) => a + (b - mean) ** 2, 0) / history.length;
  const std = Math.sqrt(variance) || 1;
  return (today - mean) / std;
}

export function trafficStressZ(z: number): number {
  if (z < 0) return Math.abs(z);
  return z * 0.55;
}

export function classifyMaritimeStatus(stress: number, criticalNews: boolean): MaritimeStatus {
  if (criticalNews || stress >= 1.65) return "ALERT";
  if (stress >= 0.85) return "WATCH";
  return "NORMAL";
}

export async function fetchBrent30d(): Promise<{
  today: number | null;
  history: number[];
  baseline: number | null;
}> {
  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/BZ%3DF?interval=1d&range=1mo";
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; Stellar/1.0)" },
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

export async function fetchNewsHits(): Promise<NewsHit[]> {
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

export function newsMetrics(
  def: Pick<MaritimeZoneDef, "keywords" | "criticalKeywords">,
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

export type ZoneVesselMetrics = {
  count: number;
  anchoredCount: number;
  tankerCount: number;
  avgSpeedKn: number | null;
  available: boolean;
};

export function evaluateMaritimeZone(
  def: MaritimeZoneDef,
  oilZ: number | null,
  hits: NewsHit[],
  trafficCount: number,
  vesselSnap?: ZoneVesselMetrics
): {
  status: MaritimeStatus;
  stress: number;
  metrics: { oilZ: number | null; newsZ: number; trafficZ: number };
  detail: {
    trafficCount: number;
    trafficBaselineMean: number;
    trafficBaselineStd: number;
    newsMentions72h: number;
    criticalNews: boolean;
    matchedHeadlines: string[];
    vessels: ZoneVesselMetrics;
  };
} {
  const { newsZ, criticalNews, mentions72h, matchedHeadlines } = newsMetrics(def, hits);

  const useAis = vesselSnap?.available;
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

  const vessels: ZoneVesselMetrics = {
    count: vesselSnap?.count ?? 0,
    anchoredCount: vesselSnap?.anchoredCount ?? 0,
    tankerCount: vesselSnap?.tankerCount ?? 0,
    avgSpeedKn: vesselSnap?.avgSpeedKn ?? null,
    available: Boolean(vesselSnap?.available),
  };

  return {
    status: classifyMaritimeStatus(stress, criticalNews),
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
      vessels,
    },
  };
}

export function statusColor(status: MaritimeStatus): string {
  if (status === "ALERT") return "#f87171";
  if (status === "WATCH") return "#fbbf24";
  return "#34d399";
}

/** Circular harbor approach corridor around a port center. */
export function harborCorridor(
  lat: number,
  lng: number,
  radiusDeg = 0.35
): { lat: number; lng: number }[] {
  const pts: { lat: number; lng: number }[] = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pts.push({
      lat: lat + Math.cos(a) * radiusDeg * 0.55,
      lng: lng + Math.sin(a) * radiusDeg,
    });
  }
  return pts;
}
