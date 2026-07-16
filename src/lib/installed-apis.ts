/**
 * Registry of external data APIs wired into Stellar.
 * Used by Nexus UI + PROJECT.md documentation.
 */

export type InstalledApi = {
  id: string;
  name: string;
  provider: string;
  keyless: boolean;
  usedInDefaultUi: boolean;
  endpoint: string;
  powers: string;
};

export const INSTALLED_APIS: InstalledApi[] = [
  {
    id: "worldbank",
    name: "World Bank Open Data",
    provider: "World Bank",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "api.worldbank.org",
    powers: "Macro indicators, population, governance, resource rents, mineral trade",
  },
  {
    id: "fred",
    name: "FRED",
    provider: "Federal Reserve Bank of St. Louis",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "fred.stlouisfed.org",
    powers: "Fed funds rate, US 10Y yield",
  },
  {
    id: "ecb",
    name: "ECB Data Portal",
    provider: "European Central Bank",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "data-api.ecb.europa.eu",
    powers: "ECB policy rates",
  },
  {
    id: "eia",
    name: "EIA Open Data",
    provider: "U.S. Energy Information Administration",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "api.eia.gov",
    powers: "WTI & Brent crude spot prices",
  },
  {
    id: "comtrade",
    name: "UN Comtrade",
    provider: "United Nations",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "comtradeplus.un.org",
    powers: "Top trading partners",
  },
  {
    id: "celestrak",
    name: "CelesTrak GP",
    provider: "CelesTrak / NORAD TLE",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "celestrak.org",
    powers: "Live satellite TLE + SGP4 orbits (Nexus layer)",
  },
  {
    id: "nasa",
    name: "NASA Earth APIs",
    provider: "NASA",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "gibs.earthdata.nasa.gov · eonet.gsfc.nasa.gov · api.nasa.gov/EPIC",
    powers: "Globe textures (GIBS), EPIC Earth photo, EONET hazard points",
  },
  {
    id: "yahoo",
    name: "Yahoo Finance Chart",
    provider: "Yahoo",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "query1.finance.yahoo.com",
    powers: "Markets Daily ticker strip",
  },
  {
    id: "rss",
    name: "Global RSS",
    provider: "Reuters · BBC · FT · Economist",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "Various RSS feeds",
    powers: "Oraculum Daily news brief",
  },
  {
    id: "adsb",
    name: "adsb.lol",
    provider: "adsb.lol",
    keyless: true,
    usedInDefaultUi: false,
    endpoint: "api.adsb.lol",
    powers: "Live civilian aircraft (optional layer)",
  },
  {
    id: "anthropic",
    name: "Anthropic Claude",
    provider: "Anthropic",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "api.anthropic.com",
    powers: "AI Stellar country analyst (heuristic fallback without key)",
  },
  {
    id: "osiris-naval-intel",
    name: "Osiris Static Naval Intel",
    provider: "simplifaisoul/osiris",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "/api/osiris/maritime",
    powers: "Global ports, chokepoints, naval bases — optional live AIS enrichment",
  },
  {
    id: "axiom-overwatch",
    name: "Axiom Overwatch AIS",
    provider: "Axiomancer Labs",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "axiomoverwatch.io/api/v1/positions",
    powers: "Global vessel snapshot for ports & chokepoints (Hormuz, Malacca, US Gulf, …)",
  },
  {
    id: "aisstream",
    name: "AISStream",
    provider: "AISStream.io",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "stream.aisstream.io",
    powers: "Free live AIS websocket — strong where community receivers are dense",
  },
  {
    id: "vesselfinder",
    name: "VesselFinder AIS",
    provider: "VesselFinder",
    keyless: false,
    usedInDefaultUi: false,
    endpoint: "api.vesselfinder.com",
    powers: "Optional paid AIS fallback",
  },
  {
    id: "economist",
    name: "Economist API",
    provider: "The Economist",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "developer.economist.com",
    powers: "Stellar country news blocks (7) + Oraculum Daily briefs",
  },
  {
    id: "restcountries",
    name: "REST Countries",
    provider: "REST Countries",
    keyless: true,
    usedInDefaultUi: true,
    endpoint: "restcountries.com",
    powers: "Country profile: currency, dialing, languages, ethnicity, religion, government",
  },
  {
    id: "numbeo",
    name: "Numbeo Cost of Living",
    provider: "Numbeo",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "numbeo.com/api",
    powers: "Country cost-of-living, rent, groceries & purchasing-power indices",
  },
  {
    id: "marinetraffic",
    name: "MarineTraffic AIS",
    provider: "Kpler / MarineTraffic",
    keyless: false,
    usedInDefaultUi: false,
    endpoint: "services.marinetraffic.com",
    powers: "Optional paid AIS fallback",
  },
];

export const INSTALLED_API_COUNT = INSTALLED_APIS.length;
export const KEYLESS_API_COUNT = INSTALLED_APIS.filter((a) => a.keyless).length;
export const DEFAULT_UI_API_COUNT = INSTALLED_APIS.filter((a) => a.usedInDefaultUi).length;
