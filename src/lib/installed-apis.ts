/**
 * Registry of external data APIs wired into Sovereign Oracle.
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
    usedInDefaultUi: false,
    endpoint: "gibs.earthdata.nasa.gov · eonet.gsfc.nasa.gov",
    powers: "Globe textures, EPIC, natural events",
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
    powers: "Stellar Daily news brief",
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
    powers: "AI Supernova Wisdom analyst (heuristic fallback without key)",
  },
  {
    id: "vesselfinder",
    name: "VesselFinder AIS",
    provider: "VesselFinder",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "api.vesselfinder.com",
    powers: "LiveData AIS for chokepoint corridor view (preferred over MarineTraffic when keyed)",
  },
  {
    id: "marinetraffic",
    name: "MarineTraffic AIS",
    provider: "Kpler / MarineTraffic",
    keyless: false,
    usedInDefaultUi: true,
    endpoint: "services.marinetraffic.com",
    powers: "Live ships within 50 km of each chokepoint + supply-chain AIS metrics",
  },
  {
    id: "economist",
    name: "Economist API",
    provider: "The Economist",
    keyless: false,
    usedInDefaultUi: false,
    endpoint: "developer.economist.com",
    powers: "Stellar Daily Espresso briefs (optional)",
  },
];

export const INSTALLED_API_COUNT = INSTALLED_APIS.length;
export const KEYLESS_API_COUNT = INSTALLED_APIS.filter((a) => a.keyless).length;
export const DEFAULT_UI_API_COUNT = INSTALLED_APIS.filter((a) => a.usedInDefaultUi).length;
