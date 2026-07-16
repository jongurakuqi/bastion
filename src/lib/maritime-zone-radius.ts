import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";

/** Uniform AIS ring — every chokepoint and port uses the same radius. */
export function aisRadiusKmForZone(_zoneId: string): number {
  return MARITIME_AIS_RADIUS_KM;
}
