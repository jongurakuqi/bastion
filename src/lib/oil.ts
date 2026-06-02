// Crude oil spot prices from the U.S. Energy Information Administration (EIA)
// open data API v2. Requires a free API key in the EIA_API_KEY env var.
// Docs: https://www.eia.gov/opendata/documentation.php

// Product facet codes for the petroleum/pri/spt dataset.
// WTI is pinned to EPCWTI per spec. Brent uses the sibling EPCBRENT product
// facet; if EIA returns no Brent rows, verify the exact code via:
//   https://api.eia.gov/v2/petroleum/pri/spt/facet/product/?api_key=YOUR_KEY
const WTI_PRODUCT = "EPCWTI";
const BRENT_PRODUCT = "EPCBRENT";

export type OilData = {
  wti: number | null;
  brent: number | null;
  date: string | null; // the EIA `period` of the data point (1-3 days lagged)
  source: "EIA";
  available: boolean;
  reason?: string; // populated when unavailable
};

type EiaRow = { period: string; value: number | string | null };

async function fetchSpot(
  product: string,
  apiKey: string
): Promise<{ value: number; period: string } | null> {
  const url =
    `https://api.eia.gov/v2/petroleum/pri/spt/data/?api_key=${apiKey}` +
    `&frequency=daily&data[0]=value&facets[product][]=${product}` +
    `&sort[0][column]=period&sort[0][direction]=desc&length=1`;
  const res = await fetch(url, {
    next: { revalidate: 60 * 60 * 6 },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`EIA ${res.status}`);
  const json = (await res.json()) as { response?: { data?: EiaRow[] } };
  const row = json?.response?.data?.[0];
  if (!row || row.value === null || row.value === undefined) return null;
  const value = Number(row.value);
  if (!Number.isFinite(value)) return null;
  return { value, period: row.period };
}

export async function getOilPrices(): Promise<OilData> {
  const base = { wti: null, brent: null, date: null, source: "EIA" as const };

  const apiKey = process.env.EIA_API_KEY;
  if (!apiKey) {
    return { ...base, available: false, reason: "EIA_API_KEY not configured" };
  }

  try {
    const [wti, brent] = await Promise.all([
      fetchSpot(WTI_PRODUCT, apiKey),
      fetchSpot(BRENT_PRODUCT, apiKey),
    ]);
    if (!wti && !brent) {
      return { ...base, available: false, reason: "No oil data returned" };
    }
    return {
      wti: wti?.value ?? null,
      brent: brent?.value ?? null,
      date: wti?.period ?? brent?.period ?? null,
      source: "EIA",
      available: true,
    };
  } catch {
    return { ...base, available: false, reason: "Oil data unavailable (network error)" };
  }
}
