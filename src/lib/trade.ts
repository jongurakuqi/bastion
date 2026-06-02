// Bilateral trade profile: total exports/imports (USD) + top trading partners.
// Totals: World Bank NE.EXP.GNFS.CD / NE.IMP.GNFS.CD
// Partners: UN Comtrade public preview API (keyless, up to 500 partners per flow).

import { getLatestIndicators } from "./worldbank";
import { iso3ToM49, m49ToCountry, isPartnerAggregate } from "./comtrade-codes";

export type TradePartner = {
  name: string;
  iso3: string | null;
  valueUsd: number;
  exportsUsd: number;
  importsUsd: number;
};

export type TradeProfile = {
  exportsUsd: number | null;
  importsUsd: number | null;
  year: number | null;
  topPartners: TradePartner[];
  source: "World Bank · UN Comtrade";
  available: boolean;
};

type ComtradeRow = {
  partnerCode: number;
  flowCode: string;
  primaryValue: number;
  period: string;
};

const WDI = 2;
const TRADE_YEARS = [2024, 2023, 2022, 2021];

async function fetchComtradeFlow(
  reporterCode: number,
  flowCode: "X" | "M",
  year: number,
  apiKey?: string
): Promise<ComtradeRow[]> {
  const base = apiKey
    ? `https://comtradeapi.un.org/data/v1/get/C/A/HS`
    : `https://comtradeapi.un.org/public/v1/preview/C/A/HS`;
  const keyParam = apiKey ? `&subscription-key=${apiKey}` : "";
  const url =
    `${base}?reporterCode=${reporterCode}&flowCode=${flowCode}` +
    `&period=${year}&cmdCode=TOTAL&maxRecords=500${keyParam}`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: ComtradeRow[] };
    return json.data ?? [];
  } catch {
    return [];
  }
}

async function fetchPartnerFlows(
  reporterCode: number
): Promise<{ exports: ComtradeRow[]; imports: ComtradeRow[]; year: number } | null> {
  const apiKey = process.env.COMTRADE_API_KEY;
  for (const tryYear of TRADE_YEARS) {
    const [exports, imports] = await Promise.all([
      fetchComtradeFlow(reporterCode, "X", tryYear, apiKey),
      fetchComtradeFlow(reporterCode, "M", tryYear, apiKey),
    ]);
    if (exports.length > 0 || imports.length > 0) {
      return { exports, imports, year: tryYear };
    }
  }
  return null;
}

function mergePartners(exports: ComtradeRow[], imports: ComtradeRow[]): Map<number, TradePartner> {
  const map = new Map<number, TradePartner>();
  const add = (rows: ComtradeRow[], field: "exportsUsd" | "importsUsd") => {
    for (const r of rows) {
      if (isPartnerAggregate(r.partnerCode) || !r.primaryValue) continue;
      const prev = map.get(r.partnerCode) ?? {
        name: `Partner ${r.partnerCode}`,
        iso3: null,
        valueUsd: 0,
        exportsUsd: 0,
        importsUsd: 0,
      };
      prev[field] += r.primaryValue;
      prev.valueUsd = prev.exportsUsd + prev.importsUsd;
      map.set(r.partnerCode, prev);
    }
  };
  add(exports, "exportsUsd");
  add(imports, "importsUsd");
  return map;
}

function fmtName(raw: string): string {
  return raw
    .replace(/^United Kingdom of Great Britain and Northern Ireland$/, "United Kingdom")
    .replace(/^Republic of Korea$/, "South Korea")
    .replace(/^United States of America$/, "United States");
}

export async function getTradeProfile(iso3: string): Promise<TradeProfile> {
  const empty: TradeProfile = {
    exportsUsd: null,
    importsUsd: null,
    year: null,
    topPartners: [],
    source: "World Bank · UN Comtrade",
    available: false,
  };

  const [totals, reporterCode] = await Promise.all([
    getLatestIndicators(iso3, ["NE.EXP.GNFS.CD", "NE.IMP.GNFS.CD"], { source: WDI }),
    iso3ToM49(iso3),
  ]);

  const expTotal = totals.get("NE.EXP.GNFS.CD");
  const impTotal = totals.get("NE.IMP.GNFS.CD");
  const year = expTotal?.year ?? impTotal?.year ?? null;

  if (!reporterCode) {
    return {
      ...empty,
      exportsUsd: expTotal?.value ?? null,
      importsUsd: impTotal?.value ?? null,
      year,
      available: expTotal !== undefined || impTotal !== undefined,
    };
  }

  const flows = await fetchPartnerFlows(reporterCode);
  if (!flows) {
    return {
      ...empty,
      exportsUsd: expTotal?.value ?? null,
      importsUsd: impTotal?.value ?? null,
      year,
      available: expTotal != null || impTotal != null,
    };
  }

  const merged = mergePartners(flows.exports, flows.imports);
  const partners: TradePartner[] = [];

  for (const [code, p] of merged) {
    const meta = await m49ToCountry(code);
    if (!meta) continue;
    partners.push({
      name: fmtName(meta.name),
      iso3: meta.iso3,
      valueUsd: p.valueUsd,
      exportsUsd: p.exportsUsd,
      importsUsd: p.importsUsd,
    });
  }

  partners.sort((a, b) => b.valueUsd - a.valueUsd);

  return {
    exportsUsd: expTotal?.value ?? null,
    importsUsd: impTotal?.value ?? null,
    year: flows.year,
    topPartners: partners.slice(0, 5),
    source: "World Bank · UN Comtrade",
    available: true,
  };
}

function fmtUsd(v: number | null): string {
  if (v === null) return "—";
  if (v >= 1e12) return `$${(v / 1e12).toFixed(2)}T`;
  if (v >= 1e9) return `$${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `$${(v / 1e6).toFixed(0)}M`;
  return `$${Math.round(v).toLocaleString()}`;
}

export { fmtUsd as fmtTradeUsd };
