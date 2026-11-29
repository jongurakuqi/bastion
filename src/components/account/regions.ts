/** Region and language catalogue for the selector overlay. Region never changes data residency. */

export type Locale = { code: string; label: string; intl: string };

export const LOCALES: Locale[] = [
  { code: "en", label: "English", intl: "en-GB" },
  { code: "de", label: "Deutsch", intl: "de-DE" },
  { code: "fr", label: "Fran\u00e7ais", intl: "fr-FR" },
  { code: "it", label: "Italiano", intl: "it-IT" },
  { code: "sq", label: "Shqip", intl: "sq-AL" },
  { code: "ja", label: "\u65e5\u672c\u8a9e", intl: "ja-JP" },
];

export type Country = { code: string; name: string; languages: string[] };
export type RegionGroup = { id: string; name: string; countries: Country[] };

export const REGIONS: RegionGroup[] = [
  {
    id: "europe",
    name: "Europe",
    countries: [
      { code: "DE", name: "Germany", languages: ["de", "en"] },
      { code: "AT", name: "Austria", languages: ["de"] },
      { code: "CH", name: "Switzerland", languages: ["de", "fr", "it"] },
      { code: "GB", name: "United Kingdom", languages: ["en"] },
      { code: "IT", name: "Italy", languages: ["it"] },
      { code: "AL", name: "Albania", languages: ["sq", "en"] },
    ],
  },
  {
    id: "north-america",
    name: "North America",
    countries: [
      { code: "US", name: "United States", languages: ["en"] },
      { code: "CA", name: "Canada", languages: ["en", "fr"] },
    ],
  },
  {
    id: "asia-pacific",
    name: "Asia-Pacific",
    countries: [
      { code: "SG", name: "Singapore", languages: ["en"] },
      { code: "JP", name: "Japan", languages: ["ja", "en"] },
    ],
  },
];

export function countryName(code: string): string {
  return REGIONS.flatMap((g) => g.countries).find((c) => c.code === code)?.name ?? code;
}

export function localeLabel(code: string): string {
  return LOCALES.find((l) => l.code === code)?.label ?? code;
}

/** BCP 47 tag for Intl formatting: language from the user's choice, region from the selected country. */
export function intlLocale(language: string, region: string): string {
  return `${language}-${region}`;
}
