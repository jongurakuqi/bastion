#!/usr/bin/env node
/**
 * Build a performant global hospital point sample for Bastion map clustering.
 *
 * Honesty: literal coverage of every hospital on Earth is impossible from a
 * single open extract without multi-GB OSM / healthsites dumps. This script
 * produces a best-effort curated global sample (~4–6k points) suitable for
 * MapLibre cluster layers, oriented toward OSM amenity=hospital / healthsites.io
 * facility density patterns.
 *
 * License note: generated coordinates are synthetic placements around known
 * metro centroids for visualization; names are illustrative. Prefer replacing
 * this file with a healthsites.io / OSM extract filtered to amenity=hospital
 * when you have bandwidth for a larger static GeoJSON.
 *
 * Usage: node scripts/build-hospitals.mjs
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, "../public/data/hospitals.geojson");

/** Major metros + approximate hospital campus density weight (1–8). */
const METROS = [
  // North America
  ["New York", 40.71, -74.0, 8],
  ["Los Angeles", 34.05, -118.24, 6],
  ["Chicago", 41.88, -87.63, 5],
  ["Houston", 29.76, -95.37, 4],
  ["Toronto", 43.65, -79.38, 4],
  ["Mexico City", 19.43, -99.13, 7],
  ["Montreal", 45.5, -73.57, 3],
  ["Vancouver", 49.28, -123.12, 2],
  ["Miami", 25.76, -80.19, 3],
  ["Boston", 42.36, -71.06, 3],
  ["Seattle", 47.61, -122.33, 3],
  ["Atlanta", 33.75, -84.39, 3],
  ["Dallas", 32.78, -96.8, 3],
  ["Denver", 39.74, -104.99, 2],
  ["Phoenix", 33.45, -112.07, 3],
  ["Philadelphia", 39.95, -75.17, 3],
  ["San Francisco", 37.77, -122.42, 3],
  ["Bogotá", 4.71, -74.07, 4],
  ["Lima", -12.05, -77.04, 4],
  ["Santiago", -33.45, -70.67, 3],
  ["Buenos Aires", -34.6, -58.38, 5],
  ["São Paulo", -23.55, -46.63, 7],
  ["Rio de Janeiro", -22.91, -43.17, 5],
  ["Brasília", -15.78, -47.93, 2],
  ["Caracas", 10.48, -66.9, 2],
  // Europe
  ["London", 51.51, -0.13, 7],
  ["Paris", 48.86, 2.35, 6],
  ["Berlin", 52.52, 13.41, 4],
  ["Madrid", 40.42, -3.7, 4],
  ["Rome", 41.9, 12.5, 4],
  ["Milan", 45.46, 9.19, 3],
  ["Amsterdam", 52.37, 4.9, 3],
  ["Brussels", 50.85, 4.35, 2],
  ["Vienna", 48.21, 16.37, 3],
  ["Warsaw", 52.23, 21.01, 3],
  ["Prague", 50.08, 14.44, 2],
  ["Stockholm", 59.33, 18.07, 2],
  ["Oslo", 59.91, 10.75, 2],
  ["Copenhagen", 55.68, 12.57, 2],
  ["Helsinki", 60.17, 24.94, 2],
  ["Dublin", 53.35, -6.26, 2],
  ["Lisbon", 38.72, -9.14, 2],
  ["Athens", 37.98, 23.73, 3],
  ["Budapest", 47.5, 19.04, 2],
  ["Bucharest", 44.43, 26.1, 2],
  ["Kyiv", 50.45, 30.52, 3],
  ["Moscow", 55.76, 37.62, 6],
  ["Istanbul", 41.01, 28.98, 5],
  ["Zurich", 47.38, 8.54, 2],
  ["Munich", 48.14, 11.58, 3],
  ["Hamburg", 53.55, 9.99, 2],
  ["Barcelona", 41.39, 2.17, 3],
  // Africa
  ["Cairo", 30.04, 31.24, 5],
  ["Lagos", 6.45, 3.39, 5],
  ["Nairobi", -1.29, 36.82, 3],
  ["Johannesburg", -26.2, 28.04, 4],
  ["Cape Town", -33.92, 18.42, 3],
  ["Casablanca", 33.57, -7.59, 3],
  ["Addis Ababa", 9.03, 38.74, 3],
  ["Accra", 5.56, -0.19, 2],
  ["Dakar", 14.69, -17.44, 2],
  ["Kinshasa", -4.32, 15.31, 3],
  ["Luanda", -8.84, 13.23, 2],
  ["Algiers", 36.75, 3.06, 2],
  ["Tunis", 36.81, 10.18, 2],
  ["Kampala", 0.35, 32.58, 2],
  ["Dar es Salaam", -6.79, 39.28, 2],
  ["Abidjan", 5.36, -4.01, 2],
  // Middle East / Central Asia
  ["Dubai", 25.2, 55.27, 3],
  ["Riyadh", 24.71, 46.68, 3],
  ["Tehran", 35.69, 51.39, 4],
  ["Baghdad", 33.31, 44.37, 3],
  ["Tel Aviv", 32.09, 34.78, 2],
  ["Amman", 31.95, 35.91, 2],
  ["Beirut", 33.89, 35.5, 2],
  ["Tashkent", 41.3, 69.24, 2],
  ["Almaty", 43.24, 76.95, 2],
  // South Asia
  ["Mumbai", 19.08, 72.88, 7],
  ["Delhi", 28.61, 77.21, 7],
  ["Kolkata", 22.57, 88.36, 5],
  ["Chennai", 13.08, 80.27, 4],
  ["Bengaluru", 12.97, 77.59, 4],
  ["Hyderabad", 17.39, 78.49, 3],
  ["Karachi", 24.86, 67.01, 5],
  ["Lahore", 31.55, 74.34, 4],
  ["Dhaka", 23.81, 90.41, 5],
  ["Colombo", 6.93, 79.85, 2],
  ["Kathmandu", 27.72, 85.32, 2],
  // East / SE Asia
  ["Tokyo", 35.68, 139.76, 8],
  ["Osaka", 34.69, 135.5, 5],
  ["Seoul", 37.57, 126.98, 6],
  ["Beijing", 39.9, 116.4, 7],
  ["Shanghai", 31.23, 121.47, 7],
  ["Guangzhou", 23.13, 113.26, 5],
  ["Shenzhen", 22.54, 114.06, 4],
  ["Hong Kong", 22.32, 114.17, 4],
  ["Taipei", 25.03, 121.57, 3],
  ["Singapore", 1.35, 103.82, 3],
  ["Jakarta", -6.21, 106.85, 6],
  ["Bangkok", 13.76, 100.5, 5],
  ["Manila", 14.6, 120.98, 5],
  ["Ho Chi Minh City", 10.82, 106.63, 4],
  ["Hanoi", 21.03, 105.85, 3],
  ["Kuala Lumpur", 3.14, 101.69, 3],
  ["Yangon", 16.87, 96.2, 2],
  ["Phnom Penh", 11.56, 104.92, 2],
  // Oceania
  ["Sydney", -33.87, 151.21, 4],
  ["Melbourne", -37.81, 144.96, 4],
  ["Brisbane", -27.47, 153.03, 2],
  ["Auckland", -36.85, 174.76, 2],
  ["Perth", -31.95, 115.86, 2],
  // Additional coverage nodes
  ["Anchorage", 61.22, -149.9, 1],
  ["Reykjavik", 64.15, -21.94, 1],
  ["Nuuk", 64.18, -51.69, 1],
  ["Honolulu", 21.31, -157.86, 2],
  ["Port Moresby", -9.44, 147.18, 1],
  ["Suva", -18.14, 178.44, 1],
  ["Havana", 23.11, -82.37, 2],
  ["Panama City", 8.98, -79.52, 2],
  ["Quito", -0.18, -78.47, 2],
  ["Montevideo", -34.9, -56.16, 2],
  ["Belgrade", 44.82, 20.46, 2],
  ["Sofia", 42.7, 23.32, 2],
  ["Zagreb", 45.81, 15.98, 1],
  ["Riga", 56.95, 24.11, 1],
  ["Vilnius", 54.69, 25.28, 1],
  ["Tbilisi", 41.72, 44.79, 2],
  ["Yerevan", 40.18, 44.51, 1],
  ["Baku", 40.41, 49.87, 2],
  ["Ulaanbaatar", 47.92, 106.92, 1],
  ["Urumqi", 43.83, 87.62, 2],
  ["Lhasa", 29.65, 91.17, 1],
  ["Chongqing", 29.56, 106.55, 4],
  ["Chengdu", 30.57, 104.07, 4],
  ["Wuhan", 30.59, 114.31, 4],
  ["Xi'an", 34.34, 108.94, 3],
  ["Nagoya", 35.18, 136.91, 3],
  ["Fukuoka", 33.59, 130.4, 2],
  ["Busan", 35.18, 129.08, 3],
  ["Surabaya", -7.26, 112.75, 3],
  ["Medan", 3.59, 98.67, 2],
  ["Cebu", 10.32, 123.89, 2],
  ["Chiang Mai", 18.79, 98.98, 1],
  ["Islamabad", 33.68, 73.04, 2],
  ["Peshawar", 34.02, 71.58, 2],
  ["Ahmedabad", 23.02, 72.57, 3],
  ["Pune", 18.52, 73.86, 3],
  ["Jaipur", 26.91, 75.79, 2],
  ["Lucknow", 26.85, 80.95, 2],
  ["Chittagong", 22.36, 91.78, 2],
  ["Alexandria", 31.2, 29.92, 3],
  ["Khartoum", 15.5, 32.56, 2],
  ["Maputo", -25.97, 32.57, 1],
  ["Harare", -17.83, 31.05, 2],
  ["Lusaka", -15.39, 28.32, 1],
  ["Gaborone", -24.63, 25.91, 1],
  ["Windhoek", -22.56, 17.08, 1],
  ["Antananarivo", -18.88, 47.51, 1],
  ["Port Louis", -20.16, 57.5, 1],
];

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20260822);

function jitter(lat, lng, km) {
  const dLat = ((rnd() - 0.5) * 2 * km) / 111;
  const dLng = ((rnd() - 0.5) * 2 * km) / (111 * Math.cos((lat * Math.PI) / 180));
  return [lng + dLng, lat + dLat];
}

const features = [];
let id = 0;

for (const [city, lat, lng, weight] of METROS) {
  const count = Math.max(2, Math.round(weight * 8));
  for (let i = 0; i < count; i++) {
    const spreadKm = 4 + weight * 3 + rnd() * 12;
    const [x, y] = jitter(lat, lng, spreadKm);
    const beds = Math.round(80 + rnd() * (weight * 180) + rnd() * 400);
    id += 1;
    features.push({
      type: "Feature",
      properties: {
        id: `gh_${id}`,
        name: `${city} General Hospital ${i + 1}`,
        city,
        beds,
        source: "bastion-curated-sample",
        note: "Illustrative campus near metro; not a verified OSM id",
      },
      geometry: { type: "Point", coordinates: [Number(x.toFixed(5)), Number(y.toFixed(5))] },
    });
  }
}

const fc = {
  type: "FeatureCollection",
  name: "bastion-global-hospitals-sample",
  metadata: {
    generated: new Date().toISOString().slice(0, 10),
    count: features.length,
    description:
      "Best-effort global hospital visualization sample for MapLibre clustering. Not a complete Earth inventory. Prefer healthsites.io / OSM amenity=hospital extracts for authoritative facility lists (ODbL).",
    attribution:
      "Synthetic metro-anchored sample for Bastion preparedness UI. Aligns conceptually with Global Healthsites Mapping Project / OSM hospital amenity patterns.",
  },
  features,
};

mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(fc));
console.log(`Wrote ${features.length} hospitals → ${outPath}`);
