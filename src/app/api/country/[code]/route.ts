import { NextResponse } from "next/server";
import { countryByIso, type Bloc, type Country } from "@/lib/countries";
import {
  getCountrySnapshot,
  getFastSnapshot,
  INDICATORS,
  type CountrySnapshot,
  type IndicatorKey,
} from "@/lib/worldbank";
import { getPolicyRates, type PolicyRates } from "@/lib/policyrates";
import { getOilPrices } from "@/lib/oil";
import { getPopulation } from "@/lib/population";
import { getGovernance } from "@/lib/governance";
import { getTradeProfile, getTradeProfileFast, mergeTradeWithSnapshot } from "@/lib/trade";
import { getNaturalResources } from "@/lib/natural-resources";
import { getNumbeoCostOfLiving } from "@/lib/numbeo";
import { getEconomistNewsBlocks } from "@/lib/economist";
import { getCountryProfile } from "@/lib/country-profile";
import { heuristicAnalysis, llmAnalysis } from "@/lib/analyst";
import type { EconomistNewsBlocks } from "@/lib/economist";
import type { TradeProfile } from "@/lib/trade";

export const runtime = "nodejs";

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}
export const dynamic = "force-dynamic";
// Allow time for parallel World Bank / Fed / ECB fetches + the AI analyst call.
export const maxDuration = 60;

const VALID_BLOCS: Bloc[] = ["FED", "ECB", "BOE", "BOJ", "PBOC", "OTHER"];

const tradeFallback: TradeProfile = {
  exportsUsd: null,
  importsUsd: null,
  year: null,
  topPartners: [],
  source: "World Bank · UN Comtrade",
  available: false,
};

const economistFallback: EconomistNewsBlocks = {
  items: [],
  editionDate: null,
  url: "https://www.economist.com/the-world-in-brief",
  available: false,
  source: "The Economist",
  reason: "Economist fetch skipped (time budget)",
};

function resolveCountry(code: string, searchParams: URLSearchParams): Country | NextResponse {
  let country = countryByIso(code) as Country | undefined;
  if (!country) {
    const iso3 = code.toUpperCase();
    if (!/^[A-Z]{3}$/.test(iso3)) {
      return NextResponse.json({ error: "Invalid country code" }, { status: 400 });
    }
    const blocParam = (searchParams.get("bloc") || "OTHER").toUpperCase() as Bloc;
    country = {
      name: searchParams.get("name") || iso3,
      iso3,
      lat: 0,
      lng: 0,
      region: searchParams.get("region") || "—",
      bloc: VALID_BLOCS.includes(blocParam) ? blocParam : "OTHER",
    };
  }
  return country;
}

function variationSalt(searchParams: URLSearchParams, iso3: string): number {
  const minuteBucket = Math.floor(Date.now() / 60_000);
  const isoHash = iso3.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const explicit = Number(searchParams.get("v"));
  return (explicit || minuteBucket) ^ isoHash ^ Math.imul(minuteBucket, 0x9e3779b1);
}

async function fetchCore(country: Country) {
  const [snapshot, rates, oil, population, governance, naturalResources, numbeo, trade] =
    await Promise.all([
      getCountrySnapshot(country.iso3, country.name),
      getPolicyRates(),
      getOilPrices(),
      getPopulation(country.iso3),
      getGovernance(country.iso3),
      getNaturalResources(country.iso3),
      getNumbeoCostOfLiving(country.iso3, country.name),
      withTimeout(getTradeProfile(country.iso3), 20_000, tradeFallback),
    ]);

  const gdpYear =
    snapshot.series.gdpPerCapita.filter((p) => p.value !== null).at(-1)?.year ?? null;
  const profile = await getCountryProfile(
    country.iso3,
    snapshot.latest.gdpPerCapita,
    gdpYear,
    country.region
  );

  return { snapshot, rates, oil, population, governance, naturalResources, numbeo, profile, trade };
}

async function fetchEnrich(
  country: Country,
  searchParams: URLSearchParams,
  cached?: { snapshot: Awaited<ReturnType<typeof getCountrySnapshot>>; rates: Awaited<ReturnType<typeof getPolicyRates>> }
) {
  const [snapshot, rates, trade, economist] = await Promise.all([
    cached?.snapshot ?? getCountrySnapshot(country.iso3, country.name),
    cached?.rates ?? getPolicyRates(),
    withTimeout(getTradeProfile(country.iso3), 20_000, tradeFallback),
    withTimeout(getEconomistNewsBlocks(7), 4_000, economistFallback),
  ]);

  const salt = variationSalt(searchParams, country.iso3);
  const prefer = searchParams.get("prefer");
  const analysis =
    prefer === "heuristic"
      ? heuristicAnalysis(snapshot, country.bloc, rates, salt)
      : await llmAnalysis(snapshot, country.bloc, rates, salt);

  return { trade, economist, analysis };
}

const ratesFallback: PolicyRates = {
  fedFunds: null,
  us10y: null,
  ecbMainRefi: null,
  ecbDeposit: null,
};

function emptySnapshot(country: Country): CountrySnapshot {
  const series = {} as Record<IndicatorKey, CountrySnapshot["series"][IndicatorKey]>;
  const latest = {} as Record<IndicatorKey, number | null>;
  for (const k of Object.keys(INDICATORS) as IndicatorKey[]) {
    series[k] = [];
    latest[k] = null;
  }
  return { iso3: country.iso3, countryName: country.name, series, latest };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { searchParams } = new URL(req.url);
  const resolved = resolveCountry(code, searchParams);
  if (resolved instanceof NextResponse) return resolved;
  const country = resolved;
  const phase = searchParams.get("phase");

  try {
    if (phase === "core") {
      const core = await fetchCore(country);
      return NextResponse.json({ country, ...core });
    }

    if (phase === "macro") {
      const [snapshot, tradePartners] = await Promise.all([
        getFastSnapshot(country.iso3, country.name).catch(() => emptySnapshot(country)),
        withTimeout(getTradeProfileFast(country.iso3), 3_500, tradeFallback),
      ]);
      const trade = mergeTradeWithSnapshot(snapshot, tradePartners);
      const salt = variationSalt(searchParams, country.iso3);
      const analysis = heuristicAnalysis(snapshot, country.bloc, ratesFallback, salt);
      return NextResponse.json({
        country,
        snapshot,
        rates: ratesFallback,
        trade,
        analysis,
        refreshedAt: new Date().toISOString(),
      });
    }

    if (phase === "enrich") {
      const enrich = await fetchEnrich(country, searchParams);
      return NextResponse.json({ country, ...enrich, refreshedAt: new Date().toISOString() });
    }

    const corePromise = fetchCore(country);
    const slowPromise = Promise.all([
      withTimeout(getTradeProfile(country.iso3), 20_000, tradeFallback),
      withTimeout(getEconomistNewsBlocks(7), 4_000, economistFallback),
    ]);
    const core = await corePromise;
    const [trade, economist] = await slowPromise;
    const salt = variationSalt(searchParams, country.iso3);
    const analysis = await llmAnalysis(core.snapshot, country.bloc, core.rates, salt);
    return NextResponse.json({
      country,
      ...core,
      trade,
      economist,
      analysis,
      refreshedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to assemble country profile", detail: String(err) },
      { status: 502 }
    );
  }
}
