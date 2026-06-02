// Population from the World Bank API (national + urban).
// Reuses getLatestIndicator from the shared World Bank layer.
//
// TODO: For a precise capital/urban-agglomeration breakdown, the UN World
// Urbanization Prospects (WUP) is the authoritative source — but it has no
// clean REST API (only downloadable CSV/XLSX datasets). Treat WUP as a static
// import fallback: vendor the dataset into /data and read it at build time if a
// finer urban breakdown is needed. Until then, SP.URB.TOTL is the urban proxy.

import { getLatestIndicators } from "./worldbank";

// World Development Indicators source id (national & urban population live here).
const WDI_SOURCE = 2;

export type PopulationData = {
  national: number | null;
  urban: number | null;
  year: number | null;
  source: "World Bank";
  available: boolean;
};

export async function getPopulation(iso3: string): Promise<PopulationData> {
  const results = await getLatestIndicators(
    iso3,
    ["SP.POP.TOTL", "SP.URB.TOTL"],
    { source: WDI_SOURCE }
  );
  const national = results.get("SP.POP.TOTL") ?? null;
  const urban = results.get("SP.URB.TOTL") ?? null;

  return {
    national: national?.value ?? null,
    urban: urban?.value ?? null,
    year: national?.year ?? urban?.year ?? null,
    source: "World Bank",
    available: national !== null || urban !== null,
  };
}
