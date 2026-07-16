export type Bloc = "FED" | "ECB" | "BOE" | "BOJ" | "PBOC" | "OTHER";

export type Country = {
  name: string;
  iso3: string; // World Bank code
  lat: number;
  lng: number;
  region: string;
  bloc: Bloc;
};

// Data-bearing entities (one per nation). Coordinates = capital/centroid.
export const COUNTRIES: Country[] = [
  { name: "United States", iso3: "USA", lat: 38.9, lng: -77.0, region: "North America", bloc: "FED" },
  { name: "Canada", iso3: "CAN", lat: 45.4, lng: -75.7, region: "North America", bloc: "OTHER" },
  { name: "Mexico", iso3: "MEX", lat: 19.4, lng: -99.1, region: "Latin America", bloc: "OTHER" },
  { name: "Brazil", iso3: "BRA", lat: -15.8, lng: -47.9, region: "Latin America", bloc: "OTHER" },
  { name: "Argentina", iso3: "ARG", lat: -34.6, lng: -58.4, region: "Latin America", bloc: "OTHER" },
  { name: "Chile", iso3: "CHL", lat: -33.4, lng: -70.6, region: "Latin America", bloc: "OTHER" },
  { name: "United Kingdom", iso3: "GBR", lat: 51.5, lng: -0.13, region: "Europe", bloc: "BOE" },
  { name: "Germany", iso3: "DEU", lat: 52.5, lng: 13.4, region: "Europe", bloc: "ECB" },
  { name: "France", iso3: "FRA", lat: 48.9, lng: 2.35, region: "Europe", bloc: "ECB" },
  { name: "Italy", iso3: "ITA", lat: 41.9, lng: 12.5, region: "Europe", bloc: "ECB" },
  { name: "Spain", iso3: "ESP", lat: 40.4, lng: -3.7, region: "Europe", bloc: "ECB" },
  { name: "Netherlands", iso3: "NLD", lat: 52.4, lng: 4.9, region: "Europe", bloc: "ECB" },
  { name: "Austria", iso3: "AUT", lat: 48.2, lng: 16.37, region: "Europe", bloc: "ECB" },
  { name: "Albania", iso3: "ALB", lat: 41.33, lng: 19.82, region: "Europe", bloc: "OTHER" },
  { name: "Switzerland", iso3: "CHE", lat: 46.9, lng: 7.45, region: "Europe", bloc: "OTHER" },
  { name: "Sweden", iso3: "SWE", lat: 59.3, lng: 18.1, region: "Europe", bloc: "OTHER" },
  { name: "Poland", iso3: "POL", lat: 52.2, lng: 21.0, region: "Europe", bloc: "OTHER" },
  { name: "Norway", iso3: "NOR", lat: 59.9, lng: 10.7, region: "Europe", bloc: "OTHER" },
  { name: "Russia", iso3: "RUS", lat: 55.8, lng: 37.6, region: "Eurasia", bloc: "OTHER" },
  { name: "Turkey", iso3: "TUR", lat: 39.9, lng: 32.9, region: "Eurasia", bloc: "OTHER" },
  { name: "Saudi Arabia", iso3: "SAU", lat: 24.7, lng: 46.7, region: "Middle East", bloc: "OTHER" },
  { name: "United Arab Emirates", iso3: "ARE", lat: 24.5, lng: 54.4, region: "Middle East", bloc: "OTHER" },
  { name: "Israel", iso3: "ISR", lat: 31.8, lng: 35.2, region: "Middle East", bloc: "OTHER" },
  { name: "Egypt", iso3: "EGY", lat: 30.0, lng: 31.2, region: "Africa", bloc: "OTHER" },
  { name: "Nigeria", iso3: "NGA", lat: 9.1, lng: 7.5, region: "Africa", bloc: "OTHER" },
  { name: "South Africa", iso3: "ZAF", lat: -25.7, lng: 28.2, region: "Africa", bloc: "OTHER" },
  { name: "Kenya", iso3: "KEN", lat: -1.29, lng: 36.8, region: "Africa", bloc: "OTHER" },
  { name: "India", iso3: "IND", lat: 28.6, lng: 77.2, region: "Asia", bloc: "OTHER" },
  { name: "China", iso3: "CHN", lat: 39.9, lng: 116.4, region: "Asia", bloc: "PBOC" },
  { name: "Japan", iso3: "JPN", lat: 35.7, lng: 139.7, region: "Asia", bloc: "BOJ" },
  { name: "South Korea", iso3: "KOR", lat: 37.6, lng: 127.0, region: "Asia", bloc: "OTHER" },
  { name: "Indonesia", iso3: "IDN", lat: -6.2, lng: 106.8, region: "Asia", bloc: "OTHER" },
  { name: "Singapore", iso3: "SGP", lat: 1.35, lng: 103.8, region: "Asia", bloc: "OTHER" },
  { name: "Vietnam", iso3: "VNM", lat: 21.0, lng: 105.8, region: "Asia", bloc: "OTHER" },
  { name: "Thailand", iso3: "THA", lat: 13.8, lng: 100.5, region: "Asia", bloc: "OTHER" },
  { name: "Australia", iso3: "AUS", lat: -35.3, lng: 149.1, region: "Oceania", bloc: "OTHER" },
  { name: "New Zealand", iso3: "NZL", lat: -41.3, lng: 174.8, region: "Oceania", bloc: "OTHER" },
];

// Major city hubs rendered as bright night-light points. Each maps to its
// nation's World Bank data via iso3, and carries its own display country +
// region so cities work even when the parent nation isn't in COUNTRIES above.
export type City = {
  name: string;
  country: string;
  iso3: string; // World Bank code for data
  region: string;
  lat: number;
  lng: number;
};

// Eurozone members map to the ECB; a handful of large economies map to their
// own central bank. Everything else falls back to OTHER.
const EUROZONE = new Set([
  "AUT", "BEL", "HRV", "CYP", "EST", "FIN", "FRA", "DEU", "GRC", "IRL", "ITA",
  "LVA", "LTU", "LUX", "MLT", "NLD", "PRT", "SVK", "SVN", "ESP",
]);

export function blocForIso(iso3: string): Bloc {
  const u = iso3.toUpperCase();
  if (u === "USA") return "FED";
  if (u === "GBR") return "BOE";
  if (u === "JPN") return "BOJ";
  if (u === "CHN") return "PBOC";
  if (EUROZONE.has(u)) return "ECB";
  return "OTHER";
}

export const CITIES: City[] = [
  // North America
  { name: "New York City", country: "United States", iso3: "USA", region: "North America", lat: 40.71, lng: -74.01 },
  { name: "Los Angeles", country: "United States", iso3: "USA", region: "North America", lat: 34.05, lng: -118.24 },
  { name: "Chicago", country: "United States", iso3: "USA", region: "North America", lat: 41.88, lng: -87.63 },
  { name: "San Francisco", country: "United States", iso3: "USA", region: "North America", lat: 37.77, lng: -122.42 },
  { name: "Washington, D.C.", country: "United States", iso3: "USA", region: "North America", lat: 38.90, lng: -77.04 },
  { name: "Boston", country: "United States", iso3: "USA", region: "North America", lat: 42.36, lng: -71.06 },
  { name: "Seattle", country: "United States", iso3: "USA", region: "North America", lat: 47.61, lng: -122.33 },
  { name: "Miami", country: "United States", iso3: "USA", region: "North America", lat: 25.76, lng: -80.19 },
  { name: "Tampa", country: "United States", iso3: "USA", region: "North America", lat: 27.95, lng: -82.46 },
  { name: "Houston", country: "United States", iso3: "USA", region: "North America", lat: 29.76, lng: -95.37 },
  { name: "Dallas", country: "United States", iso3: "USA", region: "North America", lat: 32.78, lng: -96.80 },
  { name: "Atlanta", country: "United States", iso3: "USA", region: "North America", lat: 33.75, lng: -84.39 },
  { name: "Toronto", country: "Canada", iso3: "CAN", region: "North America", lat: 43.65, lng: -79.38 },
  { name: "Vancouver", country: "Canada", iso3: "CAN", region: "North America", lat: 49.28, lng: -123.12 },
  { name: "Montreal", country: "Canada", iso3: "CAN", region: "North America", lat: 45.50, lng: -73.57 },
  { name: "Mexico City", country: "Mexico", iso3: "MEX", region: "Latin America", lat: 19.43, lng: -99.13 },
  { name: "Guadalajara", country: "Mexico", iso3: "MEX", region: "Latin America", lat: 20.67, lng: -103.35 },
  { name: "Monterrey", country: "Mexico", iso3: "MEX", region: "Latin America", lat: 25.69, lng: -100.32 },
  // Latin America
  { name: "São Paulo", country: "Brazil", iso3: "BRA", region: "Latin America", lat: -23.55, lng: -46.63 },
  { name: "Rio de Janeiro", country: "Brazil", iso3: "BRA", region: "Latin America", lat: -22.91, lng: -43.17 },
  { name: "Brasília", country: "Brazil", iso3: "BRA", region: "Latin America", lat: -15.79, lng: -47.88 },
  { name: "Buenos Aires", country: "Argentina", iso3: "ARG", region: "Latin America", lat: -34.60, lng: -58.38 },
  { name: "Santiago", country: "Chile", iso3: "CHL", region: "Latin America", lat: -33.45, lng: -70.67 },
  { name: "Lima", country: "Peru", iso3: "PER", region: "Latin America", lat: -12.05, lng: -77.04 },
  { name: "Bogotá", country: "Colombia", iso3: "COL", region: "Latin America", lat: 4.71, lng: -74.07 },
  { name: "Medellín", country: "Colombia", iso3: "COL", region: "Latin America", lat: 6.24, lng: -75.57 },
  { name: "Caracas", country: "Venezuela", iso3: "VEN", region: "Latin America", lat: 10.49, lng: -66.88 },
  { name: "Quito", country: "Ecuador", iso3: "ECU", region: "Latin America", lat: -0.18, lng: -78.47 },
  { name: "Montevideo", country: "Uruguay", iso3: "URY", region: "Latin America", lat: -34.90, lng: -56.16 },
  { name: "Panama City", country: "Panama", iso3: "PAN", region: "Latin America", lat: 8.98, lng: -79.52 },
  { name: "San José", country: "Costa Rica", iso3: "CRI", region: "Latin America", lat: 9.93, lng: -84.08 },
  // Europe
  { name: "London", country: "United Kingdom", iso3: "GBR", region: "Europe", lat: 51.51, lng: -0.13 },
  { name: "Manchester", country: "United Kingdom", iso3: "GBR", region: "Europe", lat: 53.48, lng: -2.24 },
  { name: "Edinburgh", country: "United Kingdom", iso3: "GBR", region: "Europe", lat: 55.95, lng: -3.19 },
  { name: "Paris", country: "France", iso3: "FRA", region: "Europe", lat: 48.86, lng: 2.35 },
  { name: "Lyon", country: "France", iso3: "FRA", region: "Europe", lat: 45.76, lng: 4.84 },
  { name: "Berlin", country: "Germany", iso3: "DEU", region: "Europe", lat: 52.52, lng: 13.40 },
  { name: "Munich", country: "Germany", iso3: "DEU", region: "Europe", lat: 48.14, lng: 11.58 },
  { name: "Frankfurt", country: "Germany", iso3: "DEU", region: "Europe", lat: 50.11, lng: 8.68 },
  { name: "Hamburg", country: "Germany", iso3: "DEU", region: "Europe", lat: 53.55, lng: 9.99 },
  { name: "Madrid", country: "Spain", iso3: "ESP", region: "Europe", lat: 40.42, lng: -3.70 },
  { name: "Barcelona", country: "Spain", iso3: "ESP", region: "Europe", lat: 41.39, lng: 2.17 },
  { name: "Rome", country: "Italy", iso3: "ITA", region: "Europe", lat: 41.90, lng: 12.50 },
  { name: "Milan", country: "Italy", iso3: "ITA", region: "Europe", lat: 45.46, lng: 9.19 },
  { name: "Amsterdam", country: "Netherlands", iso3: "NLD", region: "Europe", lat: 52.37, lng: 4.90 },
  { name: "Brussels", country: "Belgium", iso3: "BEL", region: "Europe", lat: 50.85, lng: 4.35 },
  { name: "Vienna", country: "Austria", iso3: "AUT", region: "Europe", lat: 48.21, lng: 16.37 },
  { name: "Zurich", country: "Switzerland", iso3: "CHE", region: "Europe", lat: 47.37, lng: 8.54 },
  { name: "Geneva", country: "Switzerland", iso3: "CHE", region: "Europe", lat: 46.20, lng: 6.14 },
  { name: "Stockholm", country: "Sweden", iso3: "SWE", region: "Europe", lat: 59.33, lng: 18.07 },
  { name: "Oslo", country: "Norway", iso3: "NOR", region: "Europe", lat: 59.91, lng: 10.75 },
  { name: "Copenhagen", country: "Denmark", iso3: "DNK", region: "Europe", lat: 55.68, lng: 12.57 },
  { name: "Helsinki", country: "Finland", iso3: "FIN", region: "Europe", lat: 60.17, lng: 24.94 },
  { name: "Dublin", country: "Ireland", iso3: "IRL", region: "Europe", lat: 53.35, lng: -6.26 },
  { name: "Lisbon", country: "Portugal", iso3: "PRT", region: "Europe", lat: 38.72, lng: -9.14 },
  { name: "Warsaw", country: "Poland", iso3: "POL", region: "Europe", lat: 52.23, lng: 21.01 },
  { name: "Prague", country: "Czechia", iso3: "CZE", region: "Europe", lat: 50.08, lng: 14.44 },
  { name: "Budapest", country: "Hungary", iso3: "HUN", region: "Europe", lat: 47.50, lng: 19.04 },
  { name: "Athens", country: "Greece", iso3: "GRC", region: "Europe", lat: 37.98, lng: 23.73 },
  { name: "Tirana", country: "Albania", iso3: "ALB", region: "Europe", lat: 41.33, lng: 19.82 },
  { name: "Bucharest", country: "Romania", iso3: "ROU", region: "Europe", lat: 44.43, lng: 26.10 },
  { name: "Belgrade", country: "Serbia", iso3: "SRB", region: "Europe", lat: 44.79, lng: 20.45 },
  { name: "Zagreb", country: "Croatia", iso3: "HRV", region: "Europe", lat: 45.81, lng: 15.98 },
  // Eurasia & Middle East
  { name: "Moscow", country: "Russia", iso3: "RUS", region: "Eurasia", lat: 55.76, lng: 37.62 },
  { name: "Saint Petersburg", country: "Russia", iso3: "RUS", region: "Eurasia", lat: 59.93, lng: 30.34 },
  { name: "Istanbul", country: "Turkey", iso3: "TUR", region: "Eurasia", lat: 41.01, lng: 28.98 },
  { name: "Ankara", country: "Turkey", iso3: "TUR", region: "Eurasia", lat: 39.93, lng: 32.86 },
  { name: "Kyiv", country: "Ukraine", iso3: "UKR", region: "Eurasia", lat: 50.45, lng: 30.52 },
  { name: "Almaty", country: "Kazakhstan", iso3: "KAZ", region: "Eurasia", lat: 43.24, lng: 76.89 },
  { name: "Dubai", country: "United Arab Emirates", iso3: "ARE", region: "Middle East", lat: 25.20, lng: 55.27 },
  { name: "Abu Dhabi", country: "United Arab Emirates", iso3: "ARE", region: "Middle East", lat: 24.45, lng: 54.38 },
  { name: "Riyadh", country: "Saudi Arabia", iso3: "SAU", region: "Middle East", lat: 24.71, lng: 46.68 },
  { name: "Jeddah", country: "Saudi Arabia", iso3: "SAU", region: "Middle East", lat: 21.49, lng: 39.18 },
  { name: "Doha", country: "Qatar", iso3: "QAT", region: "Middle East", lat: 25.29, lng: 51.53 },
  { name: "Kuwait City", country: "Kuwait", iso3: "KWT", region: "Middle East", lat: 29.38, lng: 47.99 },
  { name: "Tel Aviv", country: "Israel", iso3: "ISR", region: "Middle East", lat: 32.08, lng: 34.78 },
  { name: "Jerusalem", country: "Israel", iso3: "ISR", region: "Middle East", lat: 31.78, lng: 35.22 },
  { name: "Tehran", country: "Iran", iso3: "IRN", region: "Middle East", lat: 35.69, lng: 51.39 },
  { name: "Baghdad", country: "Iraq", iso3: "IRQ", region: "Middle East", lat: 33.31, lng: 44.36 },
  { name: "Amman", country: "Jordan", iso3: "JOR", region: "Middle East", lat: 31.95, lng: 35.93 },
  { name: "Beirut", country: "Lebanon", iso3: "LBN", region: "Middle East", lat: 33.89, lng: 35.50 },
  // Africa
  { name: "Cairo", country: "Egypt", iso3: "EGY", region: "Africa", lat: 30.04, lng: 31.24 },
  { name: "Lagos", country: "Nigeria", iso3: "NGA", region: "Africa", lat: 6.52, lng: 3.38 },
  { name: "Abuja", country: "Nigeria", iso3: "NGA", region: "Africa", lat: 9.06, lng: 7.50 },
  { name: "Nairobi", country: "Kenya", iso3: "KEN", region: "Africa", lat: -1.29, lng: 36.82 },
  { name: "Johannesburg", country: "South Africa", iso3: "ZAF", region: "Africa", lat: -26.20, lng: 28.05 },
  { name: "Cape Town", country: "South Africa", iso3: "ZAF", region: "Africa", lat: -33.92, lng: 18.42 },
  { name: "Casablanca", country: "Morocco", iso3: "MAR", region: "Africa", lat: 33.57, lng: -7.59 },
  { name: "Accra", country: "Ghana", iso3: "GHA", region: "Africa", lat: 5.60, lng: -0.19 },
  { name: "Addis Ababa", country: "Ethiopia", iso3: "ETH", region: "Africa", lat: 9.03, lng: 38.74 },
  { name: "Dar es Salaam", country: "Tanzania", iso3: "TZA", region: "Africa", lat: -6.79, lng: 39.21 },
  { name: "Algiers", country: "Algeria", iso3: "DZA", region: "Africa", lat: 36.75, lng: 3.06 },
  { name: "Tunis", country: "Tunisia", iso3: "TUN", region: "Africa", lat: 36.81, lng: 10.18 },
  { name: "Dakar", country: "Senegal", iso3: "SEN", region: "Africa", lat: 14.72, lng: -17.47 },
  { name: "Kampala", country: "Uganda", iso3: "UGA", region: "Africa", lat: 0.35, lng: 32.58 },
  { name: "Luanda", country: "Angola", iso3: "AGO", region: "Africa", lat: -8.84, lng: 13.23 },
  // Asia
  { name: "Mumbai", country: "India", iso3: "IND", region: "Asia", lat: 19.08, lng: 72.88 },
  { name: "Delhi", country: "India", iso3: "IND", region: "Asia", lat: 28.61, lng: 77.21 },
  { name: "Bengaluru", country: "India", iso3: "IND", region: "Asia", lat: 12.97, lng: 77.59 },
  { name: "Chennai", country: "India", iso3: "IND", region: "Asia", lat: 13.08, lng: 80.27 },
  { name: "Kolkata", country: "India", iso3: "IND", region: "Asia", lat: 22.57, lng: 88.36 },
  { name: "Hyderabad", country: "India", iso3: "IND", region: "Asia", lat: 17.39, lng: 78.49 },
  { name: "Beijing", country: "China", iso3: "CHN", region: "Asia", lat: 39.90, lng: 116.41 },
  { name: "Shanghai", country: "China", iso3: "CHN", region: "Asia", lat: 31.23, lng: 121.47 },
  { name: "Shenzhen", country: "China", iso3: "CHN", region: "Asia", lat: 22.54, lng: 114.06 },
  { name: "Guangzhou", country: "China", iso3: "CHN", region: "Asia", lat: 23.13, lng: 113.26 },
  { name: "Hong Kong", country: "Hong Kong SAR", iso3: "HKG", region: "Asia", lat: 22.32, lng: 114.17 },
  { name: "Tokyo", country: "Japan", iso3: "JPN", region: "Asia", lat: 35.68, lng: 139.69 },
  { name: "Osaka", country: "Japan", iso3: "JPN", region: "Asia", lat: 34.69, lng: 135.50 },
  { name: "Seoul", country: "South Korea", iso3: "KOR", region: "Asia", lat: 37.57, lng: 126.98 },
  { name: "Busan", country: "South Korea", iso3: "KOR", region: "Asia", lat: 35.18, lng: 129.08 },
  { name: "Singapore", country: "Singapore", iso3: "SGP", region: "Asia", lat: 1.35, lng: 103.82 },
  { name: "Bangkok", country: "Thailand", iso3: "THA", region: "Asia", lat: 13.76, lng: 100.50 },
  { name: "Jakarta", country: "Indonesia", iso3: "IDN", region: "Asia", lat: -6.21, lng: 106.85 },
  { name: "Kuala Lumpur", country: "Malaysia", iso3: "MYS", region: "Asia", lat: 3.14, lng: 101.69 },
  { name: "Manila", country: "Philippines", iso3: "PHL", region: "Asia", lat: 14.60, lng: 120.98 },
  { name: "Ho Chi Minh City", country: "Vietnam", iso3: "VNM", region: "Asia", lat: 10.82, lng: 106.63 },
  { name: "Hanoi", country: "Vietnam", iso3: "VNM", region: "Asia", lat: 21.03, lng: 105.85 },
  { name: "Taipei", country: "Taiwan", iso3: "TWN", region: "Asia", lat: 25.03, lng: 121.57 },
  { name: "Karachi", country: "Pakistan", iso3: "PAK", region: "Asia", lat: 24.86, lng: 67.01 },
  { name: "Lahore", country: "Pakistan", iso3: "PAK", region: "Asia", lat: 31.55, lng: 74.34 },
  { name: "Islamabad", country: "Pakistan", iso3: "PAK", region: "Asia", lat: 33.69, lng: 73.06 },
  { name: "Dhaka", country: "Bangladesh", iso3: "BGD", region: "Asia", lat: 23.81, lng: 90.41 },
  { name: "Colombo", country: "Sri Lanka", iso3: "LKA", region: "Asia", lat: 6.93, lng: 79.86 },
  // Oceania
  { name: "Sydney", country: "Australia", iso3: "AUS", region: "Oceania", lat: -33.87, lng: 151.21 },
  { name: "Melbourne", country: "Australia", iso3: "AUS", region: "Oceania", lat: -37.81, lng: 144.96 },
  { name: "Brisbane", country: "Australia", iso3: "AUS", region: "Oceania", lat: -27.47, lng: 153.03 },
  { name: "Perth", country: "Australia", iso3: "AUS", region: "Oceania", lat: -31.95, lng: 115.86 },
  { name: "Auckland", country: "New Zealand", iso3: "NZL", region: "Oceania", lat: -36.85, lng: 174.76 },
  { name: "Wellington", country: "New Zealand", iso3: "NZL", region: "Oceania", lat: -41.29, lng: 174.78 },
];

// Unified node model used by the globe + panel.
export type NodeKind = "country" | "city";
export type MapNode = {
  id: string;
  name: string; // display label
  iso3: string; // World Bank code for data
  countryName: string;
  lat: number;
  lng: number;
  region: string;
  bloc: Bloc;
  kind: NodeKind;
};

export const countryByIso = (iso3: string) =>
  COUNTRIES.find((c) => c.iso3.toLowerCase() === iso3.toLowerCase());

const ISO3_DISPLAY_NAMES = new Map<string, string>();
for (const c of COUNTRIES) ISO3_DISPLAY_NAMES.set(c.iso3, c.name);
for (const city of CITIES) {
  if (!ISO3_DISPLAY_NAMES.has(city.iso3)) ISO3_DISPLAY_NAMES.set(city.iso3, city.country);
}

/** Full display name for any ISO3 code (nations list + city parent countries). */
export function displayNameForIso3(iso3: string, fallback?: string): string {
  const key = iso3.toUpperCase();
  return ISO3_DISPLAY_NAMES.get(key) ?? fallback?.trim() ?? key;
}

export const NODES: MapNode[] = [
  ...COUNTRIES.map((c) => ({
    id: `c:${c.iso3}`,
    name: c.name,
    iso3: c.iso3,
    countryName: c.name,
    lat: c.lat,
    lng: c.lng,
    region: c.region,
    bloc: c.bloc,
    kind: "country" as const,
  })),
  ...CITIES.map((city) => ({
    id: `city:${city.name}`,
    name: city.name,
    iso3: city.iso3,
    countryName: city.country,
    lat: city.lat,
    lng: city.lng,
    region: city.region,
    bloc: blocForIso(city.iso3),
    kind: "city" as const,
  })),
];
