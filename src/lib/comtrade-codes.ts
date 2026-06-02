// UN M49 numeric codes ↔ ISO3 / country names (for UN Comtrade partner lookup).
// Loaded once from the public country-codes dataset and cached.

type M49Entry = { iso3: string; name: string };

let m49ByCode: Map<number, M49Entry> | null = null;
let m49ByIso3: Map<string, number> | null = null;

async function loadMaps(): Promise<void> {
  if (m49ByCode) return;
  m49ByCode = new Map();
  m49ByIso3 = new Map();

  try {
    const res = await fetch(
      "https://raw.githubusercontent.com/datasets/country-codes/master/data/country-codes.csv",
      { next: { revalidate: 60 * 60 * 24 * 7 } }
    );
    if (!res.ok) return;
    const csv = await res.text();
    const hdr = csv.split("\n")[0].split(",");
    const m49i = hdr.indexOf("M49");
    const iso3i = hdr.indexOf("ISO3166-1-Alpha-3");
    const namei = hdr.indexOf("official_name_en");
    if (m49i < 0 || iso3i < 0 || namei < 0) return;

    for (const line of csv.split("\n").slice(1)) {
      const cols = line.split(",");
      const code = Number(cols[m49i]);
      const iso3 = cols[iso3i]?.trim();
      const name = cols[namei]?.trim();
      if (!code || !iso3 || !name || iso3.length !== 3) continue;
      m49ByCode.set(code, { iso3, name });
      m49ByIso3.set(iso3.toUpperCase(), code);
    }
  } catch {
    m49ByCode = new Map();
    m49ByIso3 = new Map();
  }
}

export async function iso3ToM49(iso3: string): Promise<number | null> {
  await loadMaps();
  return m49ByIso3?.get(iso3.toUpperCase()) ?? null;
}

export async function m49ToCountry(code: number): Promise<M49Entry | null> {
  await loadMaps();
  return m49ByCode?.get(code) ?? null;
}

// Comtrade aggregate / region codes — not real bilateral partners.
export function isPartnerAggregate(code: number): boolean {
  return code === 0 || code >= 900;
}
