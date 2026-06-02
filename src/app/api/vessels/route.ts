import { NextResponse } from "next/server";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import {
  activeAisProvider,
  aisConfigured,
  getFleetNearChokepoints,
} from "@/lib/ais-fleet";

export const revalidate = 300;
export const maxDuration = 60;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const chokepointId = searchParams.get("chokepoint");

  if (!aisConfigured()) {
    return NextResponse.json({
      all: [],
      byChokepoint: {},
      available: false,
      provider: null,
      reason: "Set VESSELFINDER_USERKEY or MARINETRAFFIC_API_KEY in .env.local",
      generatedAt: new Date().toISOString(),
    });
  }

  try {
    const defs = chokepointId
      ? CHOKEPOINT_DEFS.filter((d) => d.id === chokepointId).map((d) => ({
          id: d.id,
          lat: d.lat,
          lng: d.lng,
        }))
      : CHOKEPOINT_DEFS.map((d) => ({ id: d.id, lat: d.lat, lng: d.lng }));

    if (chokepointId && defs.length === 0) {
      return NextResponse.json({ error: "Invalid chokepoint" }, { status: 400 });
    }

    const fleet = await getFleetNearChokepoints(defs, 50);
    return NextResponse.json({
      ...fleet,
      provider: fleet.provider ?? activeAisProvider(),
    });
  } catch {
    return NextResponse.json({ error: "AIS data unavailable" }, { status: 502 });
  }
}
