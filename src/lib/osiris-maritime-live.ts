/**
 * Osiris live ship layer — backed by the shared global AIS cache.
 */

import {
  ensureGlobalAisStream,
  getGlobalCachedVessels,
  globalAisVesselCount,
  aisstreamConfigured,
} from "@/lib/aisstream";

export type OsirisLiveShip = {
  id: number;
  mmsi: number;
  name?: string;
  lat: number;
  lng: number;
  speed: number;
  heading?: number;
  destination?: string;
  type: "cargo" | "tanker" | "military";
  timestamp: number;
};

export function osirisLiveAisConfigured(): boolean {
  return aisstreamConfigured();
}

export function ensureOsirisAisStream(): void {
  ensureGlobalAisStream();
}

export function getOsirisLiveShips(): OsirisLiveShip[] {
  ensureGlobalAisStream();
  return getGlobalCachedVessels().map((v) => ({
    id: Number(v.mmsi),
    mmsi: Number(v.mmsi),
    name: v.name,
    lat: v.lat,
    lng: v.lng,
    speed: v.speedKn ?? 0,
    heading: v.heading ?? v.course ?? undefined,
    destination: v.destination ?? undefined,
    type:
      v.kind === "tanker" || v.kind === "lng"
        ? "tanker"
        : v.category === "other" && v.typeName.toLowerCase().includes("military")
          ? "military"
          : "cargo",
    timestamp: Date.now(),
  }));
}

export { globalAisVesselCount };
