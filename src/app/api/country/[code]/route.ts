import { NextResponse } from "next/server";
import { countryByIso, type Bloc, type Country } from "@/lib/countries";
import { getCountrySnapshot } from "@/lib/worldbank";
import { getPolicyRates } from "@/lib/policyrates";
import { getOilPrices } from "@/lib/oil";
import { getPopulation } from "@/lib/population";
import { getGovernance } from "@/lib/governance";
import { getTradeProfile } from "@/lib/trade";
import { getNaturalResources } from "@/lib/natural-resources";
import { llmAnalysis } from "@/lib/analyst";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Allow time for parallel World Bank / Fed / ECB fetches + the AI analyst call.
export const maxDuration = 60;

const VALID_BLOCS: Bloc[] = ["FED", "ECB", "BOE", "BOJ", "PBOC", "OTHER"];

export async function GET(
  req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const { searchParams } = new URL(req.url);

  // Use the curated entry if we have it; otherwise synthesize from query params
  // so ANY country polygon on the globe is clickable.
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

  try {
    const [snapshot, rates, oil, population, governance, trade, naturalResources] = await Promise.all([
      getCountrySnapshot(country.iso3, country.name),
      getPolicyRates(),
      getOilPrices(),
      getPopulation(country.iso3),
      getGovernance(country.iso3),
      getTradeProfile(country.iso3),
      getNaturalResources(country.iso3),
    ]);
    const variationSalt =
      Number(searchParams.get("v")) ||
      (Date.now() ^ country.iso3.split("").reduce((a, c) => a + c.charCodeAt(0), 0));
    const analysis = await llmAnalysis(snapshot, country.bloc, rates, variationSalt);
    return NextResponse.json({
      country,
      snapshot,
      rates,
      oil,
      population,
      governance,
      trade,
      naturalResources,
      analysis,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to assemble country dossier", detail: String(err) },
      { status: 502 }
    );
  }
}
