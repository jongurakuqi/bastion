// World Bank natural resource + critical mineral indicators (auto-updating, keyless).
// Rare-earth proxies: mineral rents + ores/metals trade shares (WB has no REE-only series).

export const RESOURCE_RENT_INDICATORS = {
  total: { id: "NY.GDP.TOTL.RT.ZS", label: "Total Resource Rents" },
  oil: { id: "NY.GDP.PETR.RT.ZS", label: "Oil Rents" },
  gas: { id: "NY.GDP.NGAS.RT.ZS", label: "Natural Gas Rents" },
  coal: { id: "NY.GDP.COAL.RT.ZS", label: "Coal Rents" },
  minerals: { id: "NY.GDP.MINR.RT.ZS", label: "Mineral Rents" },
  forest: { id: "NY.GDP.FRST.RT.ZS", label: "Forest Rents" },
} as const;

/** Critical-mineral trade proxies — closest WB country series to rare-earth / metal ore activity. */
export const RARE_EARTH_INDICATORS = {
  mineralRents: { id: "NY.GDP.MINR.RT.ZS", label: "Mineral Rents" },
  metalExportsShare: { id: "TX.VAL.MMTL.ZS.UN", label: "Ores & Metals Exports" },
  metalImportsShare: { id: "TM.VAL.MMTL.ZS.UN", label: "Ores & Metals Imports" },
  metalExportsUsd: { id: "TX.VAL.MMTL.MRCH.CD.WT", label: "Metal Ores Export Value" },
} as const;

export type ResourceRentKey = keyof typeof RESOURCE_RENT_INDICATORS;
export type RareEarthKey = keyof typeof RARE_EARTH_INDICATORS;

export type ResourceRow = {
  key: string;
  label: string;
  value: number | null;
  year: number | null;
  suffix: string;
};

export type NaturalResources = {
  rents: ResourceRow[];
  rareEarth: ResourceRow[];
  available: boolean;
  year: number | null;
  source: "World Bank";
};

type WBEntry = { date: string; value: number | null };

async function fetchIndicator(
  iso3: string,
  indicatorId: string
): Promise<{ value: number | null; year: number | null }> {
  const url = `https://api.worldbank.org/v2/country/${iso3}/indicator/${indicatorId}?format=json&per_page=8&date=2010:2024`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 60 * 60 * 12 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { value: null, year: null };
    const json = (await res.json()) as [unknown, WBEntry[] | null];
    const rows = Array.isArray(json) ? json[1] : null;
    if (!rows?.length) return { value: null, year: null };
    for (const r of rows) {
      if (r.value !== null && r.value !== undefined) {
        return { value: r.value, year: Number(r.date) || null };
      }
    }
    return { value: null, year: null };
  } catch {
    return { value: null, year: null };
  }
}

function suffixFor(id: string): string {
  if (id.includes("MRCH.CD")) return " $";
  if (id.includes(".ZS.")) return "%";
  return "% GDP";
}

export async function getNaturalResources(iso3: string): Promise<NaturalResources> {
  const rentKeys = Object.keys(RESOURCE_RENT_INDICATORS) as ResourceRentKey[];
  const reeKeys = Object.keys(RARE_EARTH_INDICATORS) as RareEarthKey[];

  const [rentResults, reeResults] = await Promise.all([
    Promise.all(rentKeys.map((k) => fetchIndicator(iso3, RESOURCE_RENT_INDICATORS[k].id))),
    Promise.all(reeKeys.map((k) => fetchIndicator(iso3, RARE_EARTH_INDICATORS[k].id))),
  ]);

  const rents: ResourceRow[] = rentKeys.map((k, i) => ({
    key: k,
    label: RESOURCE_RENT_INDICATORS[k].label,
    value: rentResults[i].value,
    year: rentResults[i].year,
    suffix: "% GDP",
  }));

  const rareEarth: ResourceRow[] = reeKeys.map((k, i) => {
    const id = RARE_EARTH_INDICATORS[k].id;
    const suffix = suffixFor(id);
    return {
      key: k,
      label: RARE_EARTH_INDICATORS[k].label,
      value: reeResults[i].value,
      year: reeResults[i].year,
      suffix,
    };
  });

  const allYears = [...rentResults, ...reeResults].map((r) => r.year).filter(Boolean) as number[];
  const year = allYears.length ? Math.max(...allYears) : null;
  const available = [...rents, ...rareEarth].some((r) => r.value !== null);

  return { rents, rareEarth, available, year, source: "World Bank" };
}
