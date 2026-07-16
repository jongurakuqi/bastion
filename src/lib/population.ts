// Population & demographics from the World Bank API.
// National/urban counts + growth, birth/death rates, net migration (per 1,000).

import { getLatestIndicators } from "./worldbank";

const WDI_SOURCE = 2;

export type PopulationData = {
  national: number | null;
  urban: number | null;
  /** SP.POP.GROW — annual % */
  populationGrowthPct: number | null;
  /** SP.DYN.CBRT.IN — per 1,000 people */
  birthRatePer1000: number | null;
  /** SP.DYN.CDRT.IN — per 1,000 people */
  deathRatePer1000: number | null;
  /** Derived from SM.POP.NETM ÷ population × 1,000 */
  netMigrationPer1000: number | null;
  year: number | null;
  demographicsYear: number | null;
  source: "World Bank";
  available: boolean;
};

export async function getPopulation(iso3: string): Promise<PopulationData> {
  const results = await getLatestIndicators(
    iso3,
    [
      "SP.POP.TOTL",
      "SP.URB.TOTL",
      "SP.POP.GROW",
      "SP.DYN.CBRT.IN",
      "SP.DYN.CDRT.IN",
      "SM.POP.NETM",
    ],
    { source: WDI_SOURCE }
  );

  const national = results.get("SP.POP.TOTL") ?? null;
  const urban = results.get("SP.URB.TOTL") ?? null;
  const growth = results.get("SP.POP.GROW") ?? null;
  const birth = results.get("SP.DYN.CBRT.IN") ?? null;
  const death = results.get("SP.DYN.CDRT.IN") ?? null;
  const netMigrants = results.get("SM.POP.NETM") ?? null;

  let netMigrationPer1000: number | null = null;
  if (netMigrants && national?.value && national.value > 0) {
    netMigrationPer1000 = (netMigrants.value / national.value) * 1000;
  }

  const demoYears = [growth?.year, birth?.year, death?.year, netMigrants?.year].filter(
    Boolean
  ) as number[];

  return {
    national: national?.value ?? null,
    urban: urban?.value ?? null,
    populationGrowthPct: growth?.value ?? null,
    birthRatePer1000: birth?.value ?? null,
    deathRatePer1000: death?.value ?? null,
    netMigrationPer1000,
    year: national?.year ?? urban?.year ?? null,
    demographicsYear: demoYears.length ? Math.max(...demoYears) : null,
    source: "World Bank",
    available:
      national !== null ||
      urban !== null ||
      growth !== null ||
      birth !== null ||
      death !== null,
  };
}
