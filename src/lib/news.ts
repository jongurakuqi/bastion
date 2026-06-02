// "Stellar Daily" — Economist Espresso-style world brief. Primary source is
// The Economist B2B "World in Brief" API (gobbets + chunks). Falls back to
// curated RSS headlines when credentials are not configured.

import { fetchEconomistBrief, economistConfigured } from "./economist";

export type NewsItem = {
  body: string;
  headline?: string;
  url: string;
  source: string;
  publishedAt: string | null;
  kind: "gobbet" | "chunk" | "rss";
};

export type WorldBrief = {
  items: NewsItem[];
  generatedAt: string;
  available: boolean;
  editionDate?: string | null;
  mode: "economist" | "rss";
  economistConfigured: boolean;
};

type Feed = { source: string; url: string };

// Fallback feeds — business + world only (no general noise).
const FEEDS: Feed[] = [
  { source: "BBC", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { source: "Reuters", url: "https://feeds.reuters.com/reuters/worldNews" },
  { source: "The Guardian", url: "https://www.theguardian.com/world/rss" },
  { source: "NPR", url: "https://feeds.npr.org/1004/rss.xml" },
];

const MAX_ITEMS = 12;
const PER_FEED = 10;

function clean(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function pick(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
  return m ? m[1] : "";
}

function toIso(pubDate: string): string | null {
  if (!pubDate) return null;
  const t = Date.parse(pubDate);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

// Heuristic: keep only stories that look globally significant.
function importanceScore(title: string, summary: string): number {
  const text = `${title} ${summary}`.toLowerCase();
  let score = 0;
  const signals = [
    "war", "attack", "bomb", "missile", "ceasefire", "sanction", "election",
    "president", "prime minister", "fed", "central bank", "inflation", "gdp",
    "market", "billion", "trillion", "oil", "crude", "nvidia", "ai ", "tariff",
    "trade", "nato", "china", "russia", "iran", "israel", "ukraine", "treasury",
    "berkshire", "acquisition", "ipo", "rate", "yield", "recession", "coups",
  ];
  for (const s of signals) if (text.includes(s)) score += 2;
  if (summary.length > 120) score += 1;
  if (title.length > 40) score += 1;
  return score;
}

async function fetchFeed(feed: Feed): Promise<NewsItem[]> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; SovereignOracle/1.0)" },
      next: { revalidate: 60 * 30 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items: NewsItem[] = [];
    const blocks = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
    for (const block of blocks.slice(0, PER_FEED)) {
      const title = clean(pick(block, "title"));
      const url = clean(pick(block, "link"));
      const summary = clean(pick(block, "description"));
      if (!title || !url) continue;
      const score = importanceScore(title, summary);
      if (score < 3) continue;
      const body = summary.length > 80 ? summary : title;
      items.push({
        body,
        headline: summary.length > 80 ? title : undefined,
        url,
        source: feed.source,
        publishedAt: toIso(clean(pick(block, "pubDate"))),
        kind: "rss",
      });
    }
    return items;
  } catch {
    return [];
  }
}

function normalizeBody(t: string): string {
  return t.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim().slice(0, 120);
}

async function fetchRssBrief(): Promise<WorldBrief> {
  const all = (await Promise.all(FEEDS.map(fetchFeed))).flat();
  all.sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return tb - ta;
  });

  const seen = new Set<string>();
  const items: NewsItem[] = [];
  for (const item of all) {
    const key = normalizeBody(item.body);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length >= MAX_ITEMS) break;
  }

  return {
    items,
    generatedAt: new Date().toISOString(),
    available: items.length > 0,
    mode: "rss",
    economistConfigured: economistConfigured(),
  };
}

export async function getWorldBrief(): Promise<WorldBrief> {
  const economist = await fetchEconomistBrief();
  if (economist && economist.items.length > 0) {
    return {
      items: economist.items.map((it) => ({
        body: it.body,
        headline: it.headline,
        url: it.url,
        source: economist.source,
        publishedAt: economist.editionDate,
        kind: it.kind,
      })),
      generatedAt: new Date().toISOString(),
      available: true,
      editionDate: economist.editionDate,
      mode: "economist",
      economistConfigured: true,
    };
  }

  return fetchRssBrief();
}
