/**
 * Capitals and large cities for Bastion city-focus drills.
 * Educational mobility metaphor — not surveillance of real people.
 *
 * radiusKm is the built-up city the camera frames, not one neighborhood.
 * streets.peoplePerHour is a busy sidewalk, not the single busiest counter
 * pasted onto every block. New York is the measured benchmark (MIT City
 * Form Lab, NYC Walks): Midtown weekday evening ≈ 1,697 people an hour on
 * one sidewalk segment, short block 80.5 m. Frankfurt's Zeil counts about
 * 5,800 an hour (2022) and Munich's Kaufingerstraße about 6,700; ordinary
 * streets in those cities are quieter, and that is the rate used here.
 */

export type CityDistrict = {
  id: string;
  name: string;
  /** Offset from the city frame in degrees. */
  dLng: number;
  dLat: number;
  /** Relative mobility weight 0–1. */
  weight: number;
};

export type StreetPlan = {
  /** Degrees clockwise from north that the long streets run. */
  bearingDeg: number;
  streetSpacingM: number;
  avenueSpacingM: number;
  /** Weekday peak people per hour on one busy sidewalk. */
  peoplePerHour: number;
  walkMps: number;
  /** 0 is a regular grid. 1 is shifted, uneven blocks. */
  irregular: number;
};

export type MajorCity = {
  id: string;
  name: string;
  country: string;
  countryCode: string;
  position: { lat: number; lng: number };
  /** Where the descent frames the whole city. Defaults to position. */
  frame?: { lat: number; lng: number };
  /** Built-up radius. The arrival camera and the crowd stay inside this. */
  radiusKm: number;
  population: number;
  scenarioRegionId?: string;
  mobilityIndex: number;
  districts: CityDistrict[];
  streets: StreetPlan;
};

const D = (
  id: string,
  name: string,
  dLng: number,
  dLat: number,
  weight = 0.75
): CityDistrict => ({ id, name, dLng, dLat, weight });

/** Neighborhoods spread across the built-up disk, so the crowd is not one center. */
function across(radiusKm: number, names: string[]): CityDistrict[] {
  const reach = (radiusKm * 0.7) / 111.32;
  return names.map((name, i) => {
    const a = (i / names.length) * Math.PI * 2 - Math.PI / 2;
    const ring = i % 2 === 0 ? 0.48 : 0.92;
    const id = name
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "");
    return D(
      id || `d${i}`,
      name,
      Math.cos(a) * reach * ring,
      Math.sin(a) * reach * ring * 0.9,
      0.7 + (i % 4) * 0.06
    );
  });
}

function C(
  id: string,
  name: string,
  country: string,
  countryCode: string,
  lat: number,
  lng: number,
  population: number,
  mobilityIndex: number,
  radiusKm: number,
  streets: StreetPlan,
  places: string[] | CityDistrict[],
  scenarioRegionId?: string,
  frame?: { lat: number; lng: number }
): MajorCity {
  const districts =
    typeof places[0] === "string" ? across(radiusKm, places as string[]) : (places as CityDistrict[]);
  return {
    id,
    name,
    country,
    countryCode,
    position: { lat, lng },
    frame,
    radiusKm,
    population,
    scenarioRegionId,
    mobilityIndex,
    districts,
    streets,
  };
}

const GRID = (
  bearingDeg: number,
  streetSpacingM: number,
  avenueSpacingM: number,
  peoplePerHour: number,
  irregular = 0.12,
  walkMps = 1.3
): StreetPlan => ({
  bearingDeg,
  streetSpacingM,
  avenueSpacingM,
  peoplePerHour,
  walkMps,
  irregular,
});

/** Capitals and megacities. Populations are metro-scale, matching the framed city. */
export const MAJOR_CITIES: MajorCity[] = [
  C(
    "city_nyc",
    "New York",
    "United States",
    "USA",
    40.7128,
    -74.006,
    19_000_000,
    0.95,
    20,
    GRID(29, 80.5, 274, 1697, 0.1, 1.35),
    [
      D("midtown", "Midtown", -0.02, 0.014, 0.98),
      D("harlem", "Harlem", 0.01, 0.075, 0.82),
      D("bronx", "Bronx", 0.09, 0.11, 0.74),
      D("queens", "Queens", 0.16, -0.01, 0.8),
      D("brooklyn", "Brooklyn", 0.02, -0.09, 0.86),
      D("downtown", "Lower Manhattan", -0.04, -0.025, 0.9),
      D("staten", "Staten Island", -0.18, -0.16, 0.62),
    ],
    "nyc",
    { lat: 40.74, lng: -73.96 }
  ),
  C(
    "city_was",
    "Washington",
    "United States",
    "USA",
    38.9072,
    -77.0369,
    2_100_000,
    0.8,
    14,
    GRID(0, 120, 170, 850, 0.16),
    [
      D("downtown", "Downtown", 0.0, 0.012, 0.94),
      D("capitol", "Capitol Hill", 0.02, -0.012, 0.82),
      D("georgetown", "Georgetown", -0.03, 0.012, 0.78),
      D("arlington", "Arlington", -0.028, -0.03, 0.8),
      D("anacostia", "Anacostia", 0.03, -0.038, 0.68),
      D("bethesda", "Bethesda", -0.02, 0.06, 0.7),
    ]
  ),
  C(
    "city_lax",
    "Los Angeles",
    "United States",
    "USA",
    34.0522,
    -118.2437,
    13_000_000,
    0.78,
    28,
    GRID(0, 140, 260, 700, 0.3),
    ["Downtown", "Hollywood", "Santa Monica", "Koreatown", "Long Beach", "Pasadena"]
  ),
  C(
    "city_chi",
    "Chicago",
    "United States",
    "USA",
    41.8781,
    -87.6298,
    9_500_000,
    0.82,
    20,
    GRID(0, 100, 240, 1000, 0.12),
    ["Loop", "North Side", "South Side", "West Side", "Hyde Park", "Evanston"]
  ),
  C(
    "city_mia",
    "Miami",
    "United States",
    "USA",
    25.7617,
    -80.1918,
    6_200_000,
    0.76,
    18,
    GRID(0, 100, 200, 750, 0.28),
    ["Downtown", "Miami Beach", "Wynwood", "Coral Gables", "Little Havana", "Hialeah"]
  ),
  C(
    "city_yyz",
    "Toronto",
    "Canada",
    "CAN",
    43.6532,
    -79.3832,
    6_400_000,
    0.8,
    18,
    GRID(0, 110, 200, 900, 0.22),
    ["Downtown", "North York", "Scarborough", "Etobicoke", "Mississauga", "East York"]
  ),
  C(
    "city_mex",
    "Mexico City",
    "Mexico",
    "MEX",
    19.4326,
    -99.1332,
    22_000_000,
    0.84,
    20,
    GRID(8, 80, 170, 1200, 0.4, 1.15),
    ["Centro", "Polanco", "Coyoacán", "Iztapalapa", "Narvarte", "Santa Fe"]
  ),
  C(
    "city_bog",
    "Bogotá",
    "Colombia",
    "COL",
    4.711,
    -74.0721,
    11_000_000,
    0.78,
    16,
    GRID(5, 80, 170, 1100, 0.48, 1.15),
    ["La Candelaria", "Chapinero", "Usaquén", "Kennedy", "Suba", "Fontibón"]
  ),
  C(
    "city_lim",
    "Lima",
    "Peru",
    "PER",
    -12.0464,
    -77.0428,
    11_000_000,
    0.76,
    18,
    GRID(20, 80, 180, 1000, 0.5, 1.15),
    ["Centro", "Miraflores", "San Isidro", "Callao", "Comas", "Villa El Salvador"]
  ),
  C(
    "city_sao",
    "São Paulo",
    "Brazil",
    "BRA",
    -23.5505,
    -46.6333,
    22_000_000,
    0.85,
    22,
    GRID(20, 90, 180, 1100, 0.45),
    ["Paulista", "Centro", "Zona Sul", "Zona Leste", "Zona Oeste", "Zona Norte"],
    "sao"
  ),
  C(
    "city_rio",
    "Rio de Janeiro",
    "Brazil",
    "BRA",
    -22.9068,
    -43.1729,
    13_000_000,
    0.8,
    18,
    GRID(25, 80, 170, 1100, 0.55, 1.15),
    ["Centro", "Copacabana", "Tijuca", "Barra", "Zona Norte", "Niterói"]
  ),
  C(
    "city_bue",
    "Buenos Aires",
    "Argentina",
    "ARG",
    -34.6037,
    -58.3816,
    15_000_000,
    0.8,
    18,
    GRID(0, 110, 130, 1000, 0.18),
    ["Microcentro", "Palermo", "Recoleta", "La Boca", "Belgrano", "Avellaneda"]
  ),
  C(
    "city_lon",
    "London",
    "United Kingdom",
    "GBR",
    51.5074,
    -0.1278,
    14_000_000,
    0.92,
    18,
    GRID(18, 90, 160, 1200, 0.62),
    ["Westminster", "City", "East London", "South Bank", "North London", "West London"],
    "lon"
  ),
  C(
    "city_par",
    "Paris",
    "France",
    "FRA",
    48.8566,
    2.3522,
    12_000_000,
    0.88,
    14,
    GRID(32, 85, 150, 1100, 0.5),
    ["Centre", "Nord", "Est", "Sud", "Ouest", "La Défense"],
    "par"
  ),
  C(
    "city_ber",
    "Berlin",
    "Germany",
    "DEU",
    52.52,
    13.405,
    6_000_000,
    0.8,
    16,
    GRID(8, 100, 180, 850, 0.38),
    ["Mitte", "Kreuzberg", "Charlottenburg", "Pankow", "Neukölln", "Spandau"],
    "ber"
  ),
  C(
    "city_fra",
    "Frankfurt",
    "Germany",
    "DEU",
    50.1109,
    8.6821,
    2_400_000,
    0.86,
    11,
    GRID(12, 80, 150, 1100, 0.48),
    [
      D("zeil", "Zeil", 0.004, 0.006, 0.96),
      D("sachsenhausen", "Sachsenhausen", 0.0, -0.028, 0.78),
      D("bornheim", "Bornheim", 0.028, 0.02, 0.74),
      D("bockenheim", "Bockenheim", -0.032, 0.016, 0.8),
      D("hoechst", "Höchst", -0.085, 0.01, 0.66),
      D("ostend", "Ostend", 0.038, 0.0, 0.76),
    ]
  ),
  C(
    "city_muc",
    "Munich",
    "Germany",
    "DEU",
    48.1374,
    11.5755,
    1_800_000,
    0.82,
    11,
    GRID(6, 85, 155, 1200, 0.5),
    [
      D("altstadt", "Altstadt", 0.0, 0.0, 0.95),
      D("schwabing", "Schwabing", 0.0, 0.038, 0.82),
      D("haidhausen", "Haidhausen", 0.028, 0.006, 0.76),
      D("sendling", "Sendling", -0.006, -0.032, 0.72),
      D("laim", "Laim", -0.048, 0.004, 0.68),
      D("bogenhausen", "Bogenhausen", 0.04, 0.02, 0.74),
    ]
  ),
  C(
    "city_ams",
    "Amsterdam",
    "Netherlands",
    "NLD",
    52.3676,
    4.9041,
    2_500_000,
    0.84,
    10,
    GRID(20, 70, 130, 1100, 0.55, 1.25),
    ["Centrum", "Jordaan", "De Pijp", "Noord", "Oost", "Zuidoost"]
  ),
  C(
    "city_bru",
    "Brussels",
    "Belgium",
    "BEL",
    50.8503,
    4.3517,
    2_500_000,
    0.8,
    10,
    GRID(10, 75, 140, 900, 0.5),
    ["Centre", "Ixelles", "Schaerbeek", "Molenbeek", "Uccle", "Anderlecht"]
  ),
  C(
    "city_vie",
    "Vienna",
    "Austria",
    "AUT",
    48.2082,
    16.3738,
    2_900_000,
    0.8,
    12,
    GRID(8, 80, 150, 1000, 0.42),
    ["Innere Stadt", "Leopoldstadt", "Neubau", "Favoriten", "Donaustadt", "Ottakring"]
  ),
  C(
    "city_mad",
    "Madrid",
    "Spain",
    "ESP",
    40.4168,
    -3.7038,
    6_700_000,
    0.84,
    14,
    GRID(5, 80, 150, 1200, 0.4),
    ["Sol", "Salamanca", "Chamberí", "Lavapiés", "Vallecas", "Chamartín"]
  ),
  C(
    "city_bcn",
    "Barcelona",
    "Spain",
    "ESP",
    41.3874,
    2.1686,
    5_500_000,
    0.84,
    12,
    GRID(45, 130, 130, 1200, 0.15, 1.2),
    ["Barri Gòtic", "Eixample", "Gràcia", "Sants", "Poblenou", "Sant Andreu"]
  ),
  C(
    "city_lis",
    "Lisbon",
    "Portugal",
    "PRT",
    38.7223,
    -9.1393,
    2_900_000,
    0.78,
    12,
    GRID(15, 60, 130, 950, 0.65, 1.15),
    ["Baixa", "Alfama", "Belém", "Parque das Nações", "Alcântara", "Amadora"]
  ),
  C(
    "city_rom",
    "Rome",
    "Italy",
    "ITA",
    41.9028,
    12.4964,
    4_300_000,
    0.8,
    14,
    GRID(12, 70, 140, 1100, 0.6, 1.15),
    ["Centro", "Trastevere", "Prati", "San Lorenzo", "EUR", "Ostiense"]
  ),
  C(
    "city_mil",
    "Milan",
    "Italy",
    "ITA",
    45.4642,
    9.19,
    4_900_000,
    0.84,
    14,
    GRID(8, 80, 150, 1200, 0.35),
    ["Duomo", "Brera", "Navigli", "Porta Nuova", "Lambrate", "Bicocca"]
  ),
  C(
    "city_ath",
    "Athens",
    "Greece",
    "GRC",
    37.9838,
    23.7275,
    3_700_000,
    0.76,
    14,
    GRID(10, 70, 140, 1000, 0.58, 1.15),
    ["Plaka", "Kolonaki", "Exarchia", "Piraeus", "Glyfada", "Marousi"]
  ),
  C(
    "city_waw",
    "Warsaw",
    "Poland",
    "POL",
    52.2297,
    21.0122,
    3_100_000,
    0.78,
    14,
    GRID(5, 90, 170, 900, 0.35),
    ["Śródmieście", "Praga", "Mokotów", "Wola", "Żoliborz", "Ursynów"]
  ),
  C(
    "city_prg",
    "Prague",
    "Czechia",
    "CZE",
    50.0755,
    14.4378,
    2_300_000,
    0.78,
    12,
    GRID(8, 75, 140, 950, 0.5),
    ["Old Town", "Malá Strana", "Vinohrady", "Žižkov", "Holešovice", "Smíchov"]
  ),
  C(
    "city_bud",
    "Budapest",
    "Hungary",
    "HUN",
    47.4979,
    19.0402,
    3_000_000,
    0.76,
    12,
    GRID(10, 80, 150, 900, 0.48),
    ["Pest", "Buda", "Erzsébetváros", "Újpest", "Csepel", "Óbuda"]
  ),
  C(
    "city_buh",
    "Bucharest",
    "Romania",
    "ROU",
    44.4268,
    26.1025,
    2_300_000,
    0.74,
    12,
    GRID(8, 80, 160, 850, 0.42),
    ["Centrul", "Lipscani", "Floreasca", "Militari", "Pantelimon", "Cotroceni"]
  ),
  C(
    "city_beg",
    "Belgrade",
    "Serbia",
    "SRB",
    44.7866,
    20.4489,
    1_700_000,
    0.7,
    12,
    GRID(12, 80, 160, 750, 0.5, 1.2),
    ["Stari Grad", "Dorćol", "Novi Beograd", "Zemun", "Vračar", "Čukarica"]
  ),
  C(
    "city_tia",
    "Tirana",
    "Albania",
    "ALB",
    41.3275,
    19.8187,
    801_000,
    0.66,
    8,
    GRID(2, 65, 130, 480, 0.62, 1.2),
    [
      D("center", "Bulevardi", 0.0, 0.004, 0.94),
      D("blloku", "Blloku", -0.012, -0.008, 0.86),
      D("kombinat", "Kombinat", -0.04, -0.018, 0.68),
      D("east", "East Tirana", 0.032, 0.006, 0.72),
      D("lapraka", "Lapraka", -0.008, 0.028, 0.7),
      D("dajt", "Dajt edge", 0.038, 0.028, 0.58),
    ]
  ),
  C(
    "city_iev",
    "Kyiv",
    "Ukraine",
    "UKR",
    50.4501,
    30.5234,
    3_000_000,
    0.74,
    14,
    GRID(8, 90, 170, 800, 0.4),
    ["Khreshchatyk", "Podil", "Pechersk", "Obolon", "Left Bank", "Teremky"]
  ),
  C(
    "city_mow",
    "Moscow",
    "Russia",
    "RUS",
    55.7558,
    37.6173,
    17_000_000,
    0.84,
    20,
    GRID(5, 100, 200, 1200, 0.3),
    ["Tverskaya", "Arbat", "Zamoskvorechye", "Presnya", "South", "North"]
  ),
  C(
    "city_ist",
    "Istanbul",
    "Türkiye",
    "TUR",
    41.0082,
    28.9784,
    16_000_000,
    0.83,
    22,
    GRID(30, 70, 150, 1300, 0.58, 1.15),
    ["Fatih", "Beyoğlu", "Beşiktaş", "Kadıköy", "Üsküdar", "Bakırköy"]
  ),
  C(
    "city_cai",
    "Cairo",
    "Egypt",
    "EGY",
    30.0444,
    31.2357,
    22_000_000,
    0.78,
    18,
    GRID(8, 60, 150, 1300, 0.6, 1.05),
    ["Downtown", "Giza", "Nasr City", "Heliopolis", "Maadi", "Shubra"]
  ),
  C(
    "city_lag",
    "Lagos",
    "Nigeria",
    "NGA",
    6.5244,
    3.3792,
    21_000_000,
    0.82,
    24,
    GRID(22, 48, 140, 1550, 0.82, 0.95),
    [
      D("island", "Lagos Island", 0.03, -0.05, 0.96),
      D("ikeja", "Ikeja", -0.01, 0.09, 0.84),
      D("lekki", "Lekki", 0.16, -0.06, 0.78),
      D("surulere", "Surulere", -0.02, -0.02, 0.8),
      D("ikorodu", "Ikorodu", 0.12, 0.14, 0.66),
      D("apapa", "Apapa", -0.03, -0.07, 0.74),
    ]
  ),
  C(
    "city_abj",
    "Abuja",
    "Nigeria",
    "NGA",
    9.0765,
    7.3986,
    3_800_000,
    0.68,
    14,
    GRID(0, 120, 240, 550, 0.25),
    ["Central", "Garki", "Wuse", "Gwarinpa", "Nyanya", "Airport"]
  ),
  C(
    "city_acc",
    "Accra",
    "Ghana",
    "GHA",
    5.6037,
    -0.187,
    5_500_000,
    0.72,
    14,
    GRID(8, 70, 160, 900, 0.7, 1.1),
    ["Jamestown", "Osu", "Madina", "Kaneshie", "Tema", "Airport"]
  ),
  C(
    "city_dkr",
    "Dakar",
    "Senegal",
    "SEN",
    14.7167,
    -17.4677,
    3_900_000,
    0.72,
    12,
    GRID(25, 65, 150, 1000, 0.7, 1.1),
    ["Plateau", "Médina", "Almadies", "Pikine", "Parcelles", "Yoff"]
  ),
  C(
    "city_cas",
    "Casablanca",
    "Morocco",
    "MAR",
    33.5731,
    -7.5898,
    4_300_000,
    0.74,
    14,
    GRID(8, 75, 160, 900, 0.5, 1.15),
    ["Centre", "Maarif", "Aïn Diab", "Hay Mohammadi", "Aïn Sebaâ", "Sidi Bernoussi"]
  ),
  C(
    "city_alg",
    "Algiers",
    "Algeria",
    "DZA",
    36.7538,
    3.0588,
    4_000_000,
    0.7,
    14,
    GRID(40, 70, 150, 850, 0.55, 1.15),
    ["Casbah", "Centre", "Hydra", "Bab Ezzouar", "Bab El Oued", "Bir Mourad Raïs"]
  ),
  C(
    "city_nbo",
    "Nairobi",
    "Kenya",
    "KEN",
    -1.2921,
    36.8219,
    5_000_000,
    0.7,
    14,
    GRID(4, 70, 160, 800, 0.7, 1.15),
    ["CBD", "Westlands", "Eastlands", "Kibera", "Karen", "Thika Road"],
    "nbo"
  ),
  C(
    "city_add",
    "Addis Ababa",
    "Ethiopia",
    "ETH",
    9.032,
    38.7469,
    5_700_000,
    0.7,
    14,
    GRID(12, 70, 160, 900, 0.68, 1.1),
    ["Piazza", "Bole", "Merkato", "Megenagna", "CMC", "Lideta"]
  ),
  C(
    "city_dar",
    "Dar es Salaam",
    "Tanzania",
    "TZA",
    -6.7924,
    39.2083,
    7_500_000,
    0.7,
    16,
    GRID(20, 65, 160, 950, 0.72, 1.1),
    ["Kivukoni", "Kariakoo", "Kinondoni", "Temeke", "Ubungo", "Kigamboni"]
  ),
  C(
    "city_kgl",
    "Kigali",
    "Rwanda",
    "RWA",
    -1.9441,
    30.0619,
    1_200_000,
    0.66,
    8,
    GRID(15, 80, 160, 600, 0.45, 1.2),
    ["Centre", "Nyamirambo", "Kimihurura", "Remera", "Kicukiro", "Gisozi"]
  ),
  C(
    "city_jnb",
    "Johannesburg",
    "South Africa",
    "ZAF",
    -26.2041,
    28.0473,
    5_600_000,
    0.72,
    18,
    GRID(5, 100, 200, 700, 0.4),
    ["CBD", "Sandton", "Soweto", "Rosebank", "East Rand", "Alexandra"]
  ),
  C(
    "city_cpt",
    "Cape Town",
    "South Africa",
    "ZAF",
    -33.9249,
    18.4241,
    4_800_000,
    0.7,
    16,
    GRID(15, 90, 180, 650, 0.45),
    ["City Bowl", "Sea Point", "Woodstock", "Khayelitsha", "Bellville", "Mitchells Plain"]
  ),
  C(
    "city_kin",
    "Kinshasa",
    "Democratic Republic of the Congo",
    "COD",
    -4.4419,
    15.2663,
    17_000_000,
    0.68,
    18,
    GRID(10, 60, 160, 1100, 0.78, 1.0),
    ["Gombe", "Ngaliema", "Kalamu", "Limete", "Masina", "Kisenso"]
  ),
  C(
    "city_del",
    "Delhi",
    "India",
    "IND",
    28.6139,
    77.209,
    32_000_000,
    0.88,
    20,
    GRID(8, 70, 160, 1400, 0.55, 1.1),
    ["Connaught Place", "Old Delhi", "South Delhi", "East Delhi", "Dwarka", "Noida"]
  ),
  C(
    "city_bom",
    "Mumbai",
    "India",
    "IND",
    19.076,
    72.8777,
    21_000_000,
    0.9,
    18,
    GRID(12, 60, 150, 1500, 0.6, 1.05),
    ["Fort", "Dadar", "Bandra", "Andheri", "Navi Mumbai", "Thane"]
  ),
  C(
    "city_dac",
    "Dhaka",
    "Bangladesh",
    "BGD",
    23.8103,
    90.4125,
    22_000_000,
    0.84,
    14,
    GRID(10, 45, 120, 1700, 0.82, 0.9),
    ["Motijheel", "Old Dhaka", "Gulshan", "Mirpur", "Uttara", "Keraniganj"]
  ),
  C(
    "city_khi",
    "Karachi",
    "Pakistan",
    "PAK",
    24.8607,
    67.0011,
    17_000_000,
    0.8,
    20,
    GRID(18, 70, 170, 1100, 0.65, 1.1),
    ["Saddar", "Clifton", "Gulshan", "Korangi", "Lyari", "Malir"]
  ),
  C(
    "city_thr",
    "Tehran",
    "Iran",
    "IRN",
    35.6892,
    51.389,
    15_000_000,
    0.78,
    18,
    GRID(10, 80, 170, 1100, 0.45, 1.15),
    ["Bazaar", "Tajrish", "Vanak", "Rey", "East Tehran", "West Tehran"]
  ),
  C(
    "city_dxb",
    "Dubai",
    "United Arab Emirates",
    "ARE",
    25.2048,
    55.2708,
    6_000_000,
    0.88,
    18,
    GRID(40, 120, 280, 700, 0.2),
    ["Deira", "Bur Dubai", "Downtown", "Marina", "Jumeirah", "Business Bay"]
  ),
  C(
    "city_ruh",
    "Riyadh",
    "Saudi Arabia",
    "SAU",
    24.7136,
    46.6753,
    7_600_000,
    0.74,
    20,
    GRID(0, 140, 300, 500, 0.18),
    ["Olaya", "Bathaa", "Malaz", "North", "East", "Diplomatic Quarter"]
  ),
  C(
    "city_sgp",
    "Singapore",
    "Singapore",
    "SGP",
    1.3521,
    103.8198,
    5_900_000,
    0.97,
    16,
    GRID(48, 80, 200, 1400, 0.4, 1.25),
    [
      D("cbd", "Raffles Place", 0.012, -0.02, 0.96),
      D("orchard", "Orchard", -0.012, 0.012, 0.92),
      D("jurong", "Jurong", -0.13, 0.02, 0.78),
      D("tampines", "Tampines", 0.12, 0.02, 0.76),
      D("woodlands", "Woodlands", -0.01, 0.1, 0.7),
      D("changi", "Changi", 0.15, -0.015, 0.64),
    ],
    "sgp"
  ),
  C(
    "city_bkk",
    "Bangkok",
    "Thailand",
    "THA",
    13.7563,
    100.5018,
    17_000_000,
    0.82,
    18,
    GRID(5, 80, 200, 1100, 0.4, 1.15),
    ["Rattanakosin", "Sukhumvit", "Silom", "Chatuchak", "Thonburi", "Lat Krabang"]
  ),
  C(
    "city_jkt",
    "Jakarta",
    "Indonesia",
    "IDN",
    -6.2088,
    106.8456,
    33_000_000,
    0.84,
    22,
    GRID(15, 70, 180, 1300, 0.6, 1.05),
    ["Kota", "Menteng", "Kuningan", "South Jakarta", "Tangerang", "Bekasi"]
  ),
  C(
    "city_mnl",
    "Manila",
    "Philippines",
    "PHL",
    14.5995,
    120.9842,
    25_000_000,
    0.83,
    18,
    GRID(20, 60, 150, 1400, 0.7, 1.05),
    ["Intramuros", "Makati", "Quezon City", "Pasig", "Caloocan", "Pasay"]
  ),
  C(
    "city_sgn",
    "Ho Chi Minh City",
    "Vietnam",
    "VNM",
    10.8231,
    106.6297,
    14_000_000,
    0.84,
    16,
    GRID(12, 60, 150, 1300, 0.55, 1.1),
    ["District 1", "District 3", "Binh Thanh", "Thu Duc", "District 5", "Nha Be"]
  ),
  C(
    "city_kul",
    "Kuala Lumpur",
    "Malaysia",
    "MYS",
    3.139,
    101.6869,
    8_000_000,
    0.84,
    16,
    GRID(25, 80, 180, 1000, 0.4),
    ["Bukit Bintang", "KLCC", "Chow Kit", "Petaling Jaya", "Cheras", "Shah Alam"]
  ),
  C(
    "city_tyo",
    "Tokyo",
    "Japan",
    "JPN",
    35.6762,
    139.6503,
    37_000_000,
    0.9,
    22,
    GRID(15, 70, 140, 1500, 0.42, 1.25),
    ["Shinjuku", "Shibuya", "Ginza", "Ikebukuro", "Ueno", "Shinagawa"],
    "tyo",
    { lat: 35.69, lng: 139.74 }
  ),
  C(
    "city_sel",
    "Seoul",
    "South Korea",
    "KOR",
    37.5665,
    126.978,
    25_000_000,
    0.9,
    20,
    GRID(8, 70, 150, 1500, 0.35, 1.25),
    ["Jongno", "Gangnam", "Hongdae", "Yeouido", "Jamsil", "Mapo"]
  ),
  C(
    "city_sh",
    "Shanghai",
    "China",
    "CHN",
    31.2304,
    121.4737,
    28_000_000,
    0.9,
    22,
    GRID(5, 90, 200, 1300, 0.28),
    ["Puxi", "Pudong", "Hongqiao", "North", "South", "Baoshan"]
  ),
  C(
    "city_pek",
    "Beijing",
    "China",
    "CHN",
    39.9042,
    116.4074,
    21_000_000,
    0.86,
    20,
    GRID(0, 100, 220, 1200, 0.22),
    ["Dongcheng", "Chaoyang", "Haidian", "Xicheng", "Fengtai", "Tongzhou"]
  ),
  C(
    "city_hkg",
    "Hong Kong",
    "China",
    "HKG",
    22.3193,
    114.1694,
    7_500_000,
    0.94,
    12,
    GRID(40, 60, 140, 1600, 0.55, 1.15),
    ["Central", "Kowloon", "Mong Kok", "Sha Tin", "Tsim Sha Tsui", "Aberdeen"]
  ),
  C(
    "city_syd",
    "Sydney",
    "Australia",
    "AUS",
    -33.8688,
    151.2093,
    5_300_000,
    0.76,
    18,
    GRID(10, 100, 200, 700, 0.4),
    ["CBD", "North Shore", "Eastern Suburbs", "Inner West", "Parramatta", "South"]
  ),
  C(
    "city_mel",
    "Melbourne",
    "Australia",
    "AUS",
    -37.8136,
    144.9631,
    5_200_000,
    0.76,
    18,
    GRID(0, 100, 200, 750, 0.25),
    ["CBD", "Carlton", "St Kilda", "Richmond", "Footscray", "Box Hill"]
  ),
];

export function cityCenter(city: MajorCity): { lat: number; lng: number } {
  return city.frame ?? city.position;
}

/** Zoom that fits the whole built-up city across the viewport. */
export function cityArrivalZoom(city: MajorCity, viewportPx = 1280): number {
  const diameterM = city.radiusKm * 2 * 1000 * 1.12;
  const mpp = diameterM / Math.max(640, viewportPx);
  const cos = Math.cos((cityCenter(city).lat * Math.PI) / 180);
  const z = Math.log2((156543.03392 * Math.max(0.25, Math.abs(cos))) / mpp);
  return Math.round(Math.min(14.4, Math.max(11.3, z)) * 100) / 100;
}

export function formatCityPop(n: number): string {
  if (n >= 10_000_000) return `${Math.round(n / 1_000_000)}M`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  return `${Math.round(n / 1000)}k`;
}

export function getMajorCity(id: string): MajorCity | undefined {
  return MAJOR_CITIES.find((c) => c.id === id);
}

export function findNearestCity(lng: number, lat: number, maxKm = 80): MajorCity | undefined {
  let best: MajorCity | undefined;
  let bestD = Infinity;
  for (const c of MAJOR_CITIES) {
    const center = cityCenter(c);
    const d = haversineKm(lat, lng, center.lat, center.lng);
    const limit = Math.min(maxKm, c.radiusKm * 1.2);
    if (d <= limit && d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

export function cityCovers(city: MajorCity, lng: number, lat: number, slack = 1.15): boolean {
  const center = cityCenter(city);
  return haversineKm(lat, lng, center.lat, center.lng) <= city.radiusKm * slack;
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
