"use client";

import type { MapNode } from "@/lib/countries";

export const FEATURED_CITIES: { name: string; lat: number; lng: number; iso3: string; country: string }[] = [
  { name: "New York", lat: 40.71, lng: -74.01, iso3: "USA", country: "United States" },
  { name: "San Francisco", lat: 37.77, lng: -122.42, iso3: "USA", country: "United States" },
  { name: "London", lat: 51.51, lng: -0.13, iso3: "GBR", country: "United Kingdom" },
  { name: "Paris", lat: 48.86, lng: 2.35, iso3: "FRA", country: "France" },
  { name: "Tokyo", lat: 35.68, lng: 139.69, iso3: "JPN", country: "Japan" },
  { name: "Dubai", lat: 25.2, lng: 55.27, iso3: "ARE", country: "UAE" },
  { name: "Singapore", lat: 1.35, lng: 103.82, iso3: "SGP", country: "Singapore" },
  { name: "Sydney", lat: -33.87, lng: 151.21, iso3: "AUS", country: "Australia" },
];

type Props = {
  activeName: string | null;
  onPick: (city: (typeof FEATURED_CITIES)[0]) => void;
};

export default function CityStrip({ activeName, onPick }: Props) {
  return (
    <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-30 border-t border-white/10 bg-black/75 px-4 py-3 backdrop-blur-md">
      <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-white/40">Jump to city</p>
      <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FEATURED_CITIES.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => onPick(c)}
            className={`shrink-0 rounded-full px-4 py-2 font-mono text-[11px] transition-all ${
              activeName === c.name
                ? "bg-sky-400 text-black"
                : "bg-white/10 text-white/80 hover:bg-white/20"
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function cityToNode(c: (typeof FEATURED_CITIES)[0]): MapNode {
  return {
    id: `city:${c.name}`,
    name: c.name,
    iso3: c.iso3,
    countryName: c.country,
    lat: c.lat,
    lng: c.lng,
    region: "—",
    bloc: "OTHER",
    kind: "city",
  };
}
