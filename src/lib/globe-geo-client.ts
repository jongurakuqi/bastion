/** Client-side country GeoJSON — memory + sessionStorage cache for instant globe boot. */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type CountryFeature = any;

const STORAGE_KEY = "stellar-countries-geo-v1";

let memoryCache: CountryFeature[] | null = null;
let loadPromise: Promise<CountryFeature[]> | null = null;

function isoOf(feat: CountryFeature): string {
  const p = feat?.properties ?? {};
  const a3 = p.ISO_A3 && p.ISO_A3 !== "-99" ? p.ISO_A3 : p.ADM0_A3 || p.SOV_A3;
  return (a3 || "").toUpperCase();
}

function filterFeatures(features: CountryFeature[]): CountryFeature[] {
  return features.filter((f) => isoOf(f) !== "ATA");
}

export function loadCountryFeatures(): Promise<CountryFeature[]> {
  if (memoryCache) return Promise.resolve(memoryCache);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { features?: CountryFeature[] };
        if (parsed.features?.length) {
          memoryCache = filterFeatures(parsed.features);
          return memoryCache;
        }
      }
    } catch {
      /* ignore quota / parse */
    }

    const res = await fetch("/api/countries-geo");
    if (!res.ok) throw new Error("countries-geo failed");
    const geo = (await res.json()) as { features?: CountryFeature[] };
    memoryCache = filterFeatures(geo.features ?? []);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ features: memoryCache }));
    } catch {
      /* quota */
    }
    return memoryCache;
  })();

  return loadPromise;
}
