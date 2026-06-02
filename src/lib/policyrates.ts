// Central-bank policy rates from the Federal Reserve (FRED, keyless CSV) and
// the European Central Bank (ECB Data Portal, keyless SDMX-JSON).

export type RatePoint = { value: number; date: string } | null;

export type PolicyRates = {
  fedFunds: RatePoint; // Federal Reserve — effective federal funds rate
  us10y: RatePoint; // US 10-year Treasury yield
  ecbMainRefi: RatePoint; // ECB — main refinancing operations rate
  ecbDeposit: RatePoint; // ECB — deposit facility rate
};

const cacheOpts = { next: { revalidate: 60 * 60 * 6 } } as const;

// --- Federal Reserve via FRED downloadable CSV (no API key) ---
async function fetchFred(seriesId: string): Promise<RatePoint> {
  try {
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${seriesId}`;
    const res = await fetch(url, { ...cacheOpts, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const csv = await res.text();
    const lines = csv.trim().split("\n").slice(1); // drop header
    for (let i = lines.length - 1; i >= 0; i--) {
      const [date, raw] = lines[i].split(",");
      const value = Number(raw);
      if (Number.isFinite(value)) return { value, date };
    }
    return null;
  } catch {
    return null;
  }
}

// --- ECB via Data Portal SDMX-JSON (no API key) ---
async function fetchEcb(flowRefKey: string): Promise<RatePoint> {
  try {
    const url = `https://data-api.ecb.europa.eu/service/data/${flowRefKey}?format=jsondata&lastNObservations=1`;
    const res = await fetch(url, { ...cacheOpts, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const json = await res.json();
    const series = json?.dataSets?.[0]?.series;
    const firstKey = series && Object.keys(series)[0];
    if (!firstKey) return null;
    const obs = series[firstKey]?.observations;
    const obsKey = obs && Object.keys(obs)[0];
    if (obsKey === undefined) return null;
    const value = Number(obs[obsKey][0]);
    const timeVals = json?.structure?.dimensions?.observation?.[0]?.values;
    const date = timeVals?.[Number(obsKey)]?.id ?? timeVals?.[timeVals.length - 1]?.id ?? "";
    return Number.isFinite(value) ? { value, date } : null;
  } catch {
    return null;
  }
}

export async function getPolicyRates(): Promise<PolicyRates> {
  const [fedFunds, us10y, ecbMainRefi, ecbDeposit] = await Promise.all([
    fetchFred("FEDFUNDS"),
    fetchFred("DGS10"),
    fetchEcb("FM/B.U2.EUR.4F.KR.MRR_FR.LEV"),
    fetchEcb("FM/B.U2.EUR.4F.KR.DFR.LEV"),
  ]);
  return { fedFunds, us10y, ecbMainRefi, ecbDeposit };
}
