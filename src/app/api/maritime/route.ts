import { NextResponse } from "next/server";
import { buildChokepointBoard } from "@/lib/chokepoints";
import { buildPortBoard } from "@/lib/ports";
import { getMaritimeContext, MARITIME_CACHE_HEADERS } from "@/lib/maritime-snapshot";
import { ensureGlobalAisStream } from "@/lib/aisstream";
import { globalDisruptionSummary } from "@/lib/supply-chain-analyst";
import { globalPortDisruptionSummary } from "@/lib/port-supply-chain";
import { aisConfigured } from "@/lib/ais-fleet";
import { getDailyBrief } from "@/lib/markets";
import { getNasaEarthForConsole } from "@/lib/nasa-earth";
import { getClimatePackForConsole } from "@/lib/climate";
import { MARITIME_AIS_RADIUS_KM } from "@/lib/maritime-zones";
import { buildOsirisMaritimePayload } from "@/lib/osiris-naval-intel";

export const revalidate = 300;
export const maxDuration = 120;

export async function GET() {
  try {
    if (aisConfigured()) ensureGlobalAisStream();
    const [ctx, nasaEarth] = await Promise.all([
      getMaritimeContext(),
      getNasaEarthForConsole(),
    ]);
    const [chokeBoard, portBoard, climatePack, marketBrief, navalIntel] = await Promise.all([
      buildChokepointBoard(ctx),
      buildPortBoard(ctx),
      getClimatePackForConsole(nasaEarth.events),
      getDailyBrief({
        brent: { today: ctx.brent.today, baseline: ctx.brent.baseline },
      }),
      Promise.resolve(buildOsirisMaritimePayload()),
    ]);

    return NextResponse.json(
      {
        chokeBoard,
        portBoard,
        climatePack,
        chokeGlobalBrief: globalDisruptionSummary(chokeBoard.chokepoints),
        portGlobalBrief: globalPortDisruptionSummary(portBoard.ports),
        marketBrief,
        nasaEarth,
        fleet: {
          byZone: ctx.fleet.byZone,
          available: ctx.fleet.available,
          reason: ctx.fleet.reason,
          provider: ctx.fleet.provider,
          generatedAt: ctx.fleet.generatedAt,
          radiusKm: MARITIME_AIS_RADIUS_KM,
        },
        aisConfigured: aisConfigured(),
        navalIntel,
      },
      { headers: MARITIME_CACHE_HEADERS }
    );
  } catch {
    return NextResponse.json({ error: "Maritime snapshot unavailable" }, { status: 502 });
  }
}
