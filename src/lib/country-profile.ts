// Country identity & geography profile for Stellar country dossiers.

const FACTBOOK_REGIONS = [
  "africa",
  "antarctica",
  "australia-oceania",
  "central-america-n-caribbean",
  "central-asia",
  "east-n-southeast-asia",
  "europe",
  "middle-east",
  "north-america",
  "south-america",
  "south-asia",
  "world",
] as const;

/** Console region labels → Factbook folder (best-effort; falls back to world). */
const CONSOLE_REGION_TO_FACTBOOK: Record<string, (typeof FACTBOOK_REGIONS)[number]> = {
  "North America": "north-america",
  "Latin America": "south-america",
  Europe: "europe",
  Asia: "east-n-southeast-asia",
  Eurasia: "central-asia",
  "Middle East": "middle-east",
  Africa: "africa",
  Oceania: "australia-oceania",
};

const FACTBOOK_BASE =
  "https://raw.githubusercontent.com/factbook/factbook.json/master";
const ISO_GEC_URL =
  "https://raw.githubusercontent.com/viviendracon/cia-world-factbook/main/cia_fips_to_iso.json";

export type CountryProfile = {
  currency: string | null;
  dialingCode: string | null;
  gdpPerCapitaUsd: number | null;
  gdpPerCapitaYear: number | null;
  languages: string | null;
  ethnicGroups: string | null;
  religions: string | null;
  legalSystem: string | null;
  executiveBranch: string | null;
  highestPoint: string | null;
  terrain: string | null;
  climate: string | null;
  available: boolean;
};

type FactbookNode = Record<string, unknown>;

let isoToGecCache: Map<string, string> | null = null;

function readText(node: unknown): string | null {
  if (!node) return null;
  if (typeof node === "string") return node.trim() || null;
  if (typeof node === "object" && node !== null && "text" in node) {
    const t = (node as { text?: unknown }).text;
    return typeof t === "string" ? t.trim() || null : null;
  }
  return null;
}

function deepGet(root: FactbookNode, ...path: string[]): unknown {
  let cur: unknown = root;
  for (const key of path) {
    if (!cur || typeof cur !== "object") return null;
    cur = (cur as FactbookNode)[key];
  }
  return cur;
}

async function loadIsoToGec(): Promise<Map<string, string>> {
  if (isoToGecCache) return isoToGecCache;
  const map = new Map<string, string>();
  try {
    const res = await fetch(ISO_GEC_URL, {
      next: { revalidate: 60 * 60 * 24 * 7 },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) throw new Error("mapping fetch failed");
    const rows = (await res.json()) as {
      FIPS?: string;
      ISO?: string;
    }[];
    for (const row of rows) {
      if (!row.FIPS || !row.ISO) continue;
      const iso3 = row.ISO.split("|").map((s) => s.trim())[1];
      if (!iso3 || iso3 === "-") continue;
      map.set(iso3.toUpperCase(), row.FIPS.toLowerCase());
    }
  } catch {
    for (const [iso, gec] of [
      ["USA", "us"],
      ["DEU", "gm"],
      ["GBR", "uk"],
      ["FRA", "fr"],
      ["NPL", "np"],
      ["SAU", "sa"],
      ["IND", "in"],
      ["CHN", "ch"],
      ["JPN", "ja"],
    ] as const) {
      map.set(iso, gec);
    }
  }
  isoToGecCache = map;
  return map;
}

async function fetchFactbookJson(
  gec: string,
  regionHint?: string
): Promise<FactbookNode | null> {
  const hinted =
    regionHint && CONSOLE_REGION_TO_FACTBOOK[regionHint]
      ? CONSOLE_REGION_TO_FACTBOOK[regionHint]
      : null;
  const ordered = [
    ...(hinted ? [hinted] : []),
    "world" as const,
    ...FACTBOOK_REGIONS.filter((r) => r !== hinted && r !== "world"),
  ];
  const regions = [...new Set(ordered)].slice(0, 4);

  for (const region of regions) {
    const url = `${FACTBOOK_BASE}/${region}/${gec}.json`;
    try {
      const res = await fetch(url, {
        next: { revalidate: 60 * 60 * 24 },
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) continue;
      return (await res.json()) as FactbookNode;
    } catch {
      continue;
    }
  }
  return null;
}

type RestCountryV4 = {
  currencies?: { code?: string; name?: string; symbol?: string }[];
  callingCodes?: string[];
  idd?: { root?: string; suffixes?: string[] };
  languages?: { name?: string }[];
  religion?: { name?: string; percentage?: number }[];
  ethnicity?: { name?: string; percentage?: number }[];
  government?: { type?: string; leaders?: { title?: string; name?: string }[] };
};

async function fetchRestCountry(iso3: string): Promise<RestCountryV4 | null> {
  try {
    const res = await fetch(`https://restcountries.com/v4/alpha/${iso3}`, {
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as RestCountryV4[];
    return json[0] ?? null;
  } catch {
    return null;
  }
}

function formatCurrency(rc: RestCountryV4 | null): string | null {
  const c = rc?.currencies?.[0];
  if (!c) return null;
  const parts = [c.name, c.code ? `(${c.code})` : null, c.symbol ? c.symbol : null].filter(Boolean);
  return parts.join(" ") || null;
}

function formatDialing(rc: RestCountryV4 | null): string | null {
  if (rc?.callingCodes?.length) {
    const code = rc.callingCodes[0];
    return code.startsWith("+") ? code : `+${code}`;
  }
  const idd = rc?.idd;
  if (!idd?.root) return null;
  const suffix = idd.suffixes?.[0];
  return suffix ? `${idd.root}${suffix}` : idd.root;
}

function formatList(items: string[]): string | null {
  const uniq = [...new Set(items.filter(Boolean))];
  return uniq.length ? uniq.join(", ") : null;
}

function fromRestLanguages(rc: RestCountryV4 | null): string | null {
  return formatList((rc?.languages ?? []).map((l) => l.name ?? "").filter(Boolean));
}

function fromRestReligion(rc: RestCountryV4 | null): string | null {
  const parts = (rc?.religion ?? [])
    .slice(0, 6)
    .map((r) => `${r.name ?? "other"}${r.percentage != null ? ` ${r.percentage}%` : ""}`);
  return formatList(parts);
}

function fromRestEthnicity(rc: RestCountryV4 | null): string | null {
  const parts = (rc?.ethnicity ?? [])
    .slice(0, 6)
    .map((e) => `${e.name ?? "group"}${e.percentage != null ? ` ${e.percentage}%` : ""}`);
  return formatList(parts);
}

function fromRestExecutive(rc: RestCountryV4 | null): string | null {
  const gov = rc?.government;
  if (!gov) return null;
  const leaders = (gov.leaders ?? [])
    .map((l) => (l.title && l.name ? `${l.title}: ${l.name}` : l.name ?? l.title ?? ""))
    .filter(Boolean);
  if (leaders.length) return leaders.join(" · ");
  return gov.type ?? null;
}

function parseFactbook(fb: FactbookNode) {
  const people = deepGet(fb, "People and Society") as FactbookNode | null;
  const geography = deepGet(fb, "Geography") as FactbookNode | null;
  const government = deepGet(fb, "Government") as FactbookNode | null;

  const languages =
    readText(deepGet(people ?? {}, "Languages", "Languages")) ??
    readText(deepGet(people ?? {}, "Languages"));

  const ethnicGroups = readText(deepGet(people ?? {}, "Ethnic groups"));
  const religions = readText(deepGet(people ?? {}, "Religions"));
  const legalSystem = readText(deepGet(government ?? {}, "Legal system"));

  const exec = deepGet(government ?? {}, "Executive branch") as FactbookNode | null;
  const executiveParts: string[] = [];
  const chief = readText(deepGet(exec ?? {}, "chief of state"));
  const head = readText(deepGet(exec ?? {}, "head of government"));
  if (chief) executiveParts.push(`Chief of state: ${chief}`);
  if (head) executiveParts.push(`Head of government: ${head}`);
  const executiveBranch = executiveParts.length ? executiveParts.join(" · ") : null;

  const highestPoint = readText(deepGet(geography ?? {}, "Elevation", "highest point"));
  const terrain = readText(deepGet(geography ?? {}, "Terrain"));
  const climate = readText(deepGet(geography ?? {}, "Climate"));

  return {
    languages,
    ethnicGroups,
    religions,
    legalSystem,
    executiveBranch,
    highestPoint,
    terrain,
    climate,
  };
}

export async function getCountryProfile(
  iso3: string,
  gdpPerCapitaUsd: number | null,
  gdpPerCapitaYear: number | null,
  regionHint?: string
): Promise<CountryProfile> {
  const code = iso3.toUpperCase();

  const [rc, gecMap] = await Promise.all([fetchRestCountry(code), loadIsoToGec()]);
  const gec = gecMap.get(code);
  const fb = gec ? await fetchFactbookJson(gec, regionHint) : null;
  const parsed = fb ? parseFactbook(fb) : null;

  const profile: CountryProfile = {
    currency: formatCurrency(rc),
    dialingCode: formatDialing(rc),
    gdpPerCapitaUsd,
    gdpPerCapitaYear,
    languages: parsed?.languages ?? fromRestLanguages(rc),
    ethnicGroups: parsed?.ethnicGroups ?? fromRestEthnicity(rc),
    religions: parsed?.religions ?? fromRestReligion(rc),
    legalSystem: parsed?.legalSystem ?? null,
    executiveBranch: parsed?.executiveBranch ?? fromRestExecutive(rc),
    highestPoint: parsed?.highestPoint ?? null,
    terrain: parsed?.terrain ?? null,
    climate: parsed?.climate ?? null,
    available: false,
  };

  profile.available = Boolean(
    profile.currency ||
      profile.dialingCode ||
      profile.gdpPerCapitaUsd != null ||
      profile.languages ||
      profile.ethnicGroups ||
      profile.religions ||
      profile.legalSystem ||
      profile.executiveBranch ||
      profile.highestPoint ||
      profile.terrain ||
      profile.climate
  );

  return profile;
}
