import { unstable_cache } from "next/cache";
import type { EonetEvent } from "@/lib/nasa-earth";
import { buildClimatePackMock, mockCycloneAtlantic } from "@/lib/climate/mock-data";
import { cyclonesFromEonetEvents } from "@/lib/climate/cyclones-from-eonet";
import type { ClimatePack } from "@/lib/climate/types";

export type { ClimatePack, TempAnomalyPoint, ClimateAreaPolygon, CycloneSystem } from "@/lib/climate/types";
export { applyClimateImpacts, type ClimateNexusFlags, type ClimateImpact } from "@/lib/climate/eval";
export { tempAnomalyColor, waterRestrictionColor, waterRingMaxRadius, waterRingRepeatPeriod } from "@/lib/climate/colors";
export { interpolateTrack } from "@/lib/climate/cyclone-threat";

/** Draft restriction % — mock now; swap for canal authority / gauge APIs later. */
export const MOCK_DRAFT_RESTRICTION: Partial<
  Record<
    "panama" | "suez" | "hormuz" | "malacca" | "bab" | "danish" | "good_hope" | "gibraltar" | "turkish",
    number
  >
> = {
  panama: 68,
  suez: 42,
  malacca: 8,
  hormuz: 5,
  bab: 12,
  turkish: 18,
};

async function buildClimatePack(eonetEvents: EonetEvent[]): Promise<ClimatePack> {
  const base = buildClimatePackMock();
  const eonetCyclones = cyclonesFromEonetEvents(eonetEvents);
  return {
    ...base,
    cyclones: eonetCyclones.length > 0 ? eonetCyclones : [mockCycloneAtlantic()],
    generatedAt: new Date().toISOString(),
  };
}

const getCachedClimatePack = unstable_cache(
  async (eonetJson: string) => {
    const events = JSON.parse(eonetJson) as EonetEvent[];
    return buildClimatePack(events);
  },
  ["climate-pack-v1"],
  { revalidate: 3600 }
);

export async function getClimatePackForConsole(eonetEvents: EonetEvent[]): Promise<ClimatePack> {
  return getCachedClimatePack(JSON.stringify(eonetEvents));
}
