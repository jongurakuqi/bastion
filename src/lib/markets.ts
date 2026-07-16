// Daily global market snapshot ("Markets Daily") — a Bloomberg-style strip of
// headline prices. All series come from Yahoo Finance's free, keyless chart
// endpoint, which returns the latest price plus the previous close (so we can
// show a daily change). Cached so it refreshes through the day without hammering.
//
// Rate-limit note: Yahoo's chart endpoint is unauthenticated and tolerant, but
// not contractual. We cache each response (revalidate below) and degrade
// gracefully per-symbol if one fails.

export type MarketKey =
  | "sp500"
  | "index100"
  | "stoxx600"
  | "nikkei"
  | "kospi"
  | "us10y"
  | "brent"
  | "wti"
  | "naturalGas"
  | "gold"
  | "silver"
  | "copper"
  | "btc";

export type Unit = "pt" | "%" | "$";

export type MarketQuote = {
  key: MarketKey;
  label: string;
  symbol: string;
  value: number | null;
  prevClose: number | null;
  change: number | null; // absolute (price units; percentage points for yields)
  changePct: number | null; // % change vs previous close
  unit: Unit;
  asOf: string | null; // YYYY-MM-DD of the quote
  source: "Yahoo Finance";
  available: boolean;
};

export type DailyBrief = {
  quotes: MarketQuote[];
  generatedAt: string;
};

type Series = { key: MarketKey; label: string; symbol: string; unit: Unit };

// Order = display order in the ticker.
const SERIES: Series[] = [
  { key: "brent", label: "Brent Crude", symbol: "BZ=F", unit: "$" },
  { key: "wti", label: "WTI Crude", symbol: "CL=F", unit: "$" },
  { key: "naturalGas", label: "Natural Gas", symbol: "NG=F", unit: "$" },
  { key: "gold", label: "Gold", symbol: "GC=F", unit: "$" },
  { key: "silver", label: "Silver", symbol: "SI=F", unit: "$" },
  { key: "copper", label: "Copper", symbol: "HG=F", unit: "$" },
  { key: "us10y", label: "US 10Y Yield", symbol: "^TNX", unit: "%" },
  { key: "sp500", label: "S&P 500", symbol: "^GSPC", unit: "pt" },
  { key: "index100", label: "Index 100", symbol: "^OEX", unit: "pt" },
  { key: "btc", label: "Bitcoin", symbol: "BTC-USD", unit: "$" },
  { key: "kospi", label: "KOSPI", symbol: "^KS11", unit: "pt" },
  { key: "nikkei", label: "Nikkei 225", symbol: "^N225", unit: "pt" },
  { key: "stoxx600", label: "STOXX Europe 600", symbol: "^STOXX", unit: "pt" },
];

type YahooMeta = {
  regularMarketPrice?: number;
  chartPreviousClose?: number;
  previousClose?: number;
  regularMarketTime?: number;
};

async function fetchYahoo(
  symbol: string
): Promise<{ price: number; prevClose: number | null; asOf: string | null } | null> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    symbol
  )}?interval=1d&range=5d`;
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; Stellar/1.0)" },
    next: { revalidate: 60 * 30 }, // 30 min
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Yahoo ${res.status}`);
  const json = (await res.json()) as {
    chart?: { result?: { meta?: YahooMeta }[] };
  };
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta || typeof meta.regularMarketPrice !== "number") return null;
  const prevClose =
    typeof meta.chartPreviousClose === "number"
      ? meta.chartPreviousClose
      : typeof meta.previousClose === "number"
      ? meta.previousClose
      : null;
  const asOf = meta.regularMarketTime
    ? new Date(meta.regularMarketTime * 1000).toISOString().slice(0, 10)
    : null;
  return { price: meta.regularMarketPrice, prevClose, asOf };
}

/** Reuse maritime Brent fetch (BZ=F) — avoids a duplicate Yahoo request in /api/maritime. */
export type BrentMarketInput = {
  today: number | null;
  baseline: number | null;
};

function quoteFromBrentSnapshot(s: Series, brent: BrentMarketInput): MarketQuote {
  const today = brent.today;
  const prevClose = brent.baseline;
  if (today === null) return unavailable(s);
  const change = prevClose !== null ? today - prevClose : null;
  const changePct =
    prevClose !== null && prevClose !== 0 ? ((today - prevClose) / prevClose) * 100 : null;
  return {
    key: s.key,
    label: s.label,
    symbol: s.symbol,
    value: today,
    prevClose,
    change,
    changePct,
    unit: s.unit,
    asOf: new Date().toISOString().slice(0, 10),
    source: "Yahoo Finance",
    available: true,
  };
}

function unavailable(s: Series): MarketQuote {
  return {
    key: s.key,
    label: s.label,
    symbol: s.symbol,
    value: null,
    prevClose: null,
    change: null,
    changePct: null,
    unit: s.unit,
    asOf: null,
    source: "Yahoo Finance",
    available: false,
  };
}

export async function getDailyBrief(opts?: {
  brent?: BrentMarketInput;
}): Promise<DailyBrief> {
  const quotes = await Promise.all(
    SERIES.map(async (s): Promise<MarketQuote> => {
      if (s.key === "brent" && opts?.brent) {
        return quoteFromBrentSnapshot(s, opts.brent);
      }
      try {
        const q = await fetchYahoo(s.symbol);
        if (!q) return unavailable(s);
        const change = q.prevClose !== null ? q.price - q.prevClose : null;
        const changePct =
          q.prevClose !== null && q.prevClose !== 0
            ? ((q.price - q.prevClose) / q.prevClose) * 100
            : null;
        return {
          key: s.key,
          label: s.label,
          symbol: s.symbol,
          value: q.price,
          prevClose: q.prevClose,
          change,
          changePct,
          unit: s.unit,
          asOf: q.asOf,
          source: "Yahoo Finance",
          available: true,
        };
      } catch {
        return unavailable(s);
      }
    })
  );

  return { quotes, generatedAt: new Date().toISOString() };
}
