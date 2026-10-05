/**
 * Curated world capitals + megacities for Bastion city-focus drills.
 * Educational mobility metaphor — not surveillance of real people.
 */

export type CityDistrict = {
  id: string;
  name: string;
  /** Offset from city center in degrees (~few km). */
  dLng: number;
  dLat: number;
  /** Relative mobility weight 0–1. */
  weight: number;
};

export type MajorCity = {
  id: string;
  name: string;
  country: string;
  /** ISO-ish short code for labels. */
  countryCode: string;
  position: { lat: number; lng: number };
  population: number;
  /** Link into scenario SEIR regions when available. */
  scenarioRegionId?: string;
  /** Relative travel / commuting intensity 0–1. */
  mobilityIndex: number;
  /** Illustrative district hubs for in-city corridor animation. */
  districts: CityDistrict[];
};

const D = (
  id: string,
  name: string,
  dLng: number,
  dLat: number,
  weight = 0.7
): CityDistrict => ({ id, name, dLng, dLat, weight });

/** Capitals + megacities — public approximate centroids. */
export const MAJOR_CITIES: MajorCity[] = [
  {
    id: "city_nyc",
    name: "New York",
    country: "United States",
    countryCode: "USA",
    position: { lat: 40.7128, lng: -74.006 },
    population: 19_000_000,
    scenarioRegionId: "nyc",
    mobilityIndex: 0.95,
    districts: [
      D("midtown", "Midtown", 0.01, 0.02, 0.95),
      D("brooklyn", "Brooklyn", 0.05, -0.03, 0.85),
      D("queens", "Queens", 0.08, 0.02, 0.8),
      D("bronx", "Bronx", 0.02, 0.07, 0.7),
      D("jersey", "Hudson", -0.06, 0.01, 0.75),
      D("hospital", "Hospital belt", 0.025, 0.015, 0.9),
    ],
  },
  {
    id: "city_lon",
    name: "London",
    country: "United Kingdom",
    countryCode: "GBR",
    position: { lat: 51.5074, lng: -0.1278 },
    population: 14_000_000,
    scenarioRegionId: "lon",
    mobilityIndex: 0.92,
    districts: [
      D("west", "West End", -0.03, 0.01, 0.9),
      D("east", "East London", 0.05, 0.01, 0.85),
      D("south", "South Bank", 0.01, -0.04, 0.8),
      D("north", "North London", 0.0, 0.05, 0.75),
      D("heathrow", "West corridor", -0.08, -0.02, 0.7),
      D("hospital", "NHS campuses", 0.02, 0.02, 0.88),
    ],
  },
  {
    id: "city_par",
    name: "Paris",
    country: "France",
    countryCode: "FRA",
    position: { lat: 48.8566, lng: 2.3522 },
    population: 12_000_000,
    scenarioRegionId: "par",
    mobilityIndex: 0.88,
    districts: [
      D("centre", "Centre", 0.01, 0.0, 0.9),
      D("nord", "Nord", 0.01, 0.04, 0.8),
      D("est", "Est", 0.05, 0.01, 0.75),
      D("ouest", "Ouest", -0.05, 0.0, 0.8),
      D("sud", "Sud", 0.0, -0.04, 0.78),
      D("hospital", "AP-HP belt", 0.02, -0.02, 0.85),
    ],
  },
  {
    id: "city_ber",
    name: "Berlin",
    country: "Germany",
    countryCode: "DEU",
    position: { lat: 52.52, lng: 13.405 },
    population: 6_000_000,
    scenarioRegionId: "ber",
    mobilityIndex: 0.8,
    districts: [
      D("mitte", "Mitte", 0.01, 0.01, 0.9),
      D("kreuzberg", "Kreuzberg", 0.02, -0.03, 0.8),
      D("charlottenburg", "Charlottenburg", -0.05, 0.01, 0.75),
      D("pankow", "Pankow", 0.02, 0.05, 0.7),
      D("hospital", "Charité belt", 0.015, 0.02, 0.85),
    ],
  },
  {
    id: "city_sgp",
    name: "Singapore",
    country: "Singapore",
    countryCode: "SGP",
    position: { lat: 1.3521, lng: 103.8198 },
    population: 5_900_000,
    scenarioRegionId: "sgp",
    mobilityIndex: 0.97,
    districts: [
      D("cbd", "CBD", 0.02, -0.01, 0.95),
      D("jurong", "Jurong", -0.06, 0.01, 0.8),
      D("tampines", "Tampines", 0.07, 0.02, 0.75),
      D("woodlands", "Woodlands", 0.0, 0.06, 0.7),
      D("hospital", "Hospital belt", 0.03, 0.01, 0.9),
    ],
  },
  {
    id: "city_nbo",
    name: "Nairobi",
    country: "Kenya",
    countryCode: "KEN",
    position: { lat: -1.2921, lng: 36.8219 },
    population: 5_000_000,
    scenarioRegionId: "nbo",
    mobilityIndex: 0.7,
    districts: [
      D("cbd", "CBD", 0.01, 0.0, 0.9),
      D("westlands", "Westlands", -0.03, 0.02, 0.8),
      D("eastlands", "Eastlands", 0.05, 0.01, 0.75),
      D("south", "South B", 0.02, -0.03, 0.7),
      D("hospital", "Teaching campus", 0.015, -0.01, 0.85),
    ],
  },
  {
    id: "city_sao",
    name: "São Paulo",
    country: "Brazil",
    countryCode: "BRA",
    position: { lat: -23.5505, lng: -46.6333 },
    population: 22_000_000,
    scenarioRegionId: "sao",
    mobilityIndex: 0.85,
    districts: [
      D("paulista", "Paulista", 0.01, 0.01, 0.95),
      D("zona_sul", "Zona Sul", 0.02, -0.05, 0.85),
      D("zona_leste", "Zona Leste", 0.08, 0.01, 0.8),
      D("zona_oeste", "Zona Oeste", -0.06, 0.02, 0.75),
      D("hospital", "Hospital belt", -0.02, -0.02, 0.88),
    ],
  },
  {
    id: "city_tyo",
    name: "Tokyo",
    country: "Japan",
    countryCode: "JPN",
    position: { lat: 35.6762, lng: 139.6503 },
    population: 37_000_000,
    scenarioRegionId: "tyo",
    mobilityIndex: 0.9,
    districts: [
      D("shinjuku", "Shinjuku", -0.02, 0.01, 0.95),
      D("shibuya", "Shibuya", -0.01, -0.03, 0.9),
      D("ginza", "Ginza", 0.03, 0.0, 0.85),
      D("ikebukuro", "Ikebukuro", 0.0, 0.04, 0.8),
      D("hospital", "Hospital belt", 0.04, 0.02, 0.88),
    ],
  },
  {
    id: "city_del",
    name: "Delhi",
    country: "India",
    countryCode: "IND",
    position: { lat: 28.6139, lng: 77.209 },
    population: 32_000_000,
    mobilityIndex: 0.88,
    districts: [
      D("cp", "Connaught Place", 0.01, 0.0, 0.9),
      D("south", "South Delhi", 0.02, -0.05, 0.85),
      D("east", "East Delhi", 0.06, 0.01, 0.8),
      D("noida", "Noida corridor", 0.1, -0.02, 0.75),
      D("hospital", "Hospital belt", -0.02, 0.02, 0.88),
    ],
  },
  {
    id: "city_sh",
    name: "Shanghai",
    country: "China",
    countryCode: "CHN",
    position: { lat: 31.2304, lng: 121.4737 },
    population: 28_000_000,
    mobilityIndex: 0.9,
    districts: [
      D("pudong", "Pudong", 0.05, 0.0, 0.9),
      D("puxi", "Puxi", -0.03, 0.01, 0.9),
      D("hongqiao", "Hongqiao", -0.08, 0.02, 0.8),
      D("north", "North", 0.01, 0.05, 0.75),
      D("hospital", "Hospital belt", 0.02, -0.03, 0.85),
    ],
  },
  {
    id: "city_lag",
    name: "Lagos",
    country: "Nigeria",
    countryCode: "NGA",
    position: { lat: 6.5244, lng: 3.3792 },
    population: 21_000_000,
    mobilityIndex: 0.82,
    districts: [
      D("island", "Lagos Island", 0.02, -0.01, 0.9),
      D("ikeja", "Ikeja", -0.02, 0.05, 0.85),
      D("lekki", "Lekki", 0.08, -0.02, 0.8),
      D("mainland", "Mainland", -0.04, 0.01, 0.75),
      D("hospital", "Hospital belt", 0.01, 0.03, 0.85),
    ],
  },
  {
    id: "city_mex",
    name: "Mexico City",
    country: "Mexico",
    countryCode: "MEX",
    position: { lat: 19.4326, lng: -99.1332 },
    population: 22_000_000,
    mobilityIndex: 0.84,
    districts: [
      D("centro", "Centro", 0.01, 0.0, 0.9),
      D("polanco", "Polanco", -0.03, 0.02, 0.85),
      D("coyoacan", "Coyoacán", 0.02, -0.05, 0.8),
      D("east", "East corridor", 0.07, 0.01, 0.75),
      D("hospital", "Hospital belt", -0.01, -0.02, 0.88),
    ],
  },
  {
    id: "city_cai",
    name: "Cairo",
    country: "Egypt",
    countryCode: "EGY",
    position: { lat: 30.0444, lng: 31.2357 },
    population: 22_000_000,
    mobilityIndex: 0.78,
    districts: [
      D("downtown", "Downtown", 0.01, 0.0, 0.9),
      D("giza", "Giza", -0.05, -0.02, 0.85),
      D("nasr", "Nasr City", 0.06, 0.02, 0.8),
      D("heliopolis", "Heliopolis", 0.04, 0.04, 0.75),
      D("hospital", "Hospital belt", 0.02, -0.01, 0.85),
    ],
  },
  {
    id: "city_syd",
    name: "Sydney",
    country: "Australia",
    countryCode: "AUS",
    position: { lat: -33.8688, lng: 151.2093 },
    population: 5_300_000,
    mobilityIndex: 0.76,
    districts: [
      D("cbd", "CBD", 0.01, 0.0, 0.9),
      D("north", "North Shore", 0.01, 0.05, 0.8),
      D("west", "Western corridor", -0.08, 0.01, 0.75),
      D("south", "South", 0.02, -0.04, 0.7),
      D("hospital", "Hospital belt", -0.02, -0.02, 0.85),
    ],
  },
  {
    id: "city_ist",
    name: "Istanbul",
    country: "Türkiye",
    countryCode: "TUR",
    position: { lat: 41.0082, lng: 28.9784 },
    population: 16_000_000,
    mobilityIndex: 0.83,
    districts: [
      D("fatih", "Historic peninsula", 0.01, -0.01, 0.9),
      D("besiktas", "Beşiktaş", 0.02, 0.02, 0.85),
      D("kadikoy", "Kadıköy", 0.04, -0.03, 0.85),
      D("airport", "West corridor", -0.08, 0.01, 0.75),
      D("hospital", "Hospital belt", -0.02, 0.03, 0.85),
    ],
  },
  {
    id: "city_jnb",
    name: "Johannesburg",
    country: "South Africa",
    countryCode: "ZAF",
    position: { lat: -26.2041, lng: 28.0473 },
    population: 5_600_000,
    mobilityIndex: 0.72,
    districts: [
      D("cbd", "CBD", 0.01, 0.0, 0.85),
      D("sandton", "Sandton", 0.02, 0.05, 0.9),
      D("soweto", "Soweto", -0.05, -0.03, 0.8),
      D("east", "East Rand", 0.07, 0.01, 0.7),
      D("hospital", "Hospital belt", 0.015, 0.02, 0.85),
    ],
  },
];

export function getMajorCity(id: string): MajorCity | undefined {
  return MAJOR_CITIES.find((c) => c.id === id);
}

export function findNearestCity(
  lng: number,
  lat: number,
  maxKm = 80
): MajorCity | undefined {
  let best: MajorCity | undefined;
  let bestD = Infinity;
  for (const c of MAJOR_CITIES) {
    const d = haversineKm(lat, lng, c.position.lat, c.position.lng);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return bestD <= maxKm ? best : undefined;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(lat2 - lat1);
  const dLng = toR(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
