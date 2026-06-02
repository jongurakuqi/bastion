// Lightweight World Bank API client. No API key required.
// Docs: https://datahelpdesk.worldbank.org/knowledgebase/articles/889392

export const INDICATORS = {
  gdpGrowth: "NY.GDP.MKTP.KD.ZG", // GDP growth (annual %)
  gdpPerCapita: "NY.GDP.PCAP.CD", // GDP per capita (current US$)
  inflation: "FP.CPI.TOTL.ZG", // Inflation, consumer prices (annual %)
  unemployment: "SL.UEM.TOTL.ZS", // Unemployment (% of labor force)
  govDebt: "GC.DOD.TOTL.GD.ZS", // Central govt debt (% of GDP)
  realInterest: "FR.INR.RINR", // Real interest rate (%)
  currentAccount: "BN.CAB.XOKA.GD.ZS", // Current account balance (% of GDP)
  exports: "NE.EXP.GNFS.ZS", // Exports of goods & services (% of GDP)
  fdi: "BX.KLT.DINV.WD.GD.ZS", // Foreign direct investment, net inflows (% GDP)
  lifeExpectancy: "SP.DYN.LE00.IN", // Life expectancy at birth (years)
  population: "SP.POP.TOTL", // Total population
} as const;

export type IndicatorKey = keyof typeof INDICATORS;

export type SeriesPoint = { year: number; value: number | null };

export type CountrySnapshot = {
  iso3: string;
  countryName: string;
  series: Record<IndicatorKey, SeriesPoint[]>;
  latest: Record<IndicatorKey, number | null>;
};

type WBEntry = {
  date: string;
  value: number | null;
  countryiso3code?: string;
  indicator?: { id: string };
};

async function fetchIndicator(
  iso3: string,
  indicator: string,
  attempt = 0
): Promise<SeriesPoint[]> {
  const url = `https://api.worldbank.org/v2/country/${iso3}/indicator/${indicator}?format=json&per_page=15&date=2010:2024`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`WB ${res.status}`);
    const json = (await res.json()) as [unknown, WBEntry[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows) return [];
    return rows
      .map((r) => ({ year: Number(r.date), value: r.value }))
      .filter((p) => Number.isFinite(p.year))
      .sort((a, b) => a.year - b.year);
  } catch {
    if (attempt < 2) return fetchIndicator(iso3, indicator, attempt + 1);
    return [];
  }
}

const latestOf = (series: SeriesPoint[]): number | null => {
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].value !== null && series[i].value !== undefined) {
      return series[i].value as number;
    }
  }
  return null;
};

export async function getCountrySnapshot(
  iso3: string,
  countryName: string
): Promise<CountrySnapshot> {
  const keys = Object.keys(INDICATORS) as IndicatorKey[];
  const results = await Promise.all(
    keys.map((k) => fetchIndicator(iso3, INDICATORS[k]))
  );

  const series = {} as Record<IndicatorKey, SeriesPoint[]>;
  const latest = {} as Record<IndicatorKey, number | null>;
  keys.forEach((k, i) => {
    series[k] = results[i];
    latest[k] = latestOf(results[i]);
  });

  return { iso3, countryName, series, latest };
}

// Latest non-null value of a single indicator for ONE country.
// Shared by the population & governance features. Mirrors fetchIndicator's
// retry / timeout / caching behavior.
//
// NOTE on params: the spec asked for `mrnev=1`, but that is not a valid World
// Bank query parameter (it returns a Request Error). The supported recency
// parameter is `mrv` (most recent values); we request a small window and pick
// the latest non-null point. Some datasets (e.g. the Worldwide Governance
// Indicators) also require an explicit `source` id, passed via `opts.source`.
export async function getLatestIndicator(
  iso3: string,
  indicator: string,
  opts: { source?: number } = {},
  attempt = 0
): Promise<{ value: number; year: number } | null> {
  const sourceParam = opts.source ? `&source=${opts.source}` : "";
  const url = `https://api.worldbank.org/v2/country/${iso3}/indicator/${indicator}?format=json&mrv=5${sourceParam}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`WB ${res.status}`);
    // World Bank responds with a 2-element array: [metadata, data].
    const json = (await res.json()) as [unknown, WBEntry[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows || rows.length === 0) return null; // data[1] null/empty
    // Pick the most recent point that actually has a value.
    const valid = rows
      .filter((r) => r.value !== null && Number.isFinite(r.value))
      .sort((a, b) => Number(b.date) - Number(a.date));
    if (valid.length === 0) return null;
    return { value: valid[0].value as number, year: Number(valid[0].date) };
  } catch {
    if (attempt < 2) return getLatestIndicator(iso3, indicator, opts, attempt + 1);
    return null;
  }
}

// Latest non-null value for SEVERAL indicators of ONE country in a single
// request. The World Bank advanced API accepts a semicolon-separated list of
// indicator codes when a `source` id is supplied — far fewer round-trips than
// one request per indicator (important under the API's slow/throttled paths).
export async function getLatestIndicators(
  iso3: string,
  indicators: string[],
  opts: { source?: number } = {},
  attempt = 0
): Promise<Map<string, { value: number; year: number }>> {
  const out = new Map<string, { value: number; year: number }>();
  const codes = indicators.join(";");
  const sourceParam = opts.source ? `&source=${opts.source}` : "";
  const url = `https://api.worldbank.org/v2/country/${iso3}/indicator/${codes}?format=json&mrv=5&per_page=400${sourceParam}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`WB ${res.status}`);
    const json = (await res.json()) as [unknown, WBEntry[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows) return out;
    for (const r of rows) {
      const id = r.indicator?.id;
      if (!id || r.value === null || !Number.isFinite(r.value)) continue;
      const year = Number(r.date);
      const prev = out.get(id);
      if (!prev || year > prev.year) out.set(id, { value: r.value as number, year });
    }
    return out;
  } catch {
    if (attempt < 2) return getLatestIndicators(iso3, indicators, opts, attempt + 1);
    return out;
  }
}

// Batch: latest value of a single indicator for ALL countries (for the heatmap).
export async function getWorldMetric(
  indicator: string
): Promise<Record<string, number>> {
  const url = `https://api.worldbank.org/v2/country/all/indicator/${indicator}?format=json&per_page=400&mrv=1`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return {};
    const json = (await res.json()) as [unknown, WBEntry[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows) return {};
    const out: Record<string, number> = {};
    for (const r of rows) {
      const code = r.countryiso3code;
      if (code && r.value !== null && Number.isFinite(r.value)) {
        out[code] = r.value as number;
      }
    }
    return out;
  } catch {
    return {};
  }
}
