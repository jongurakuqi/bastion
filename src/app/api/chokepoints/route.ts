import { NextResponse } from "next/server";
import { getChokepointBoard } from "@/lib/chokepoints";
import { globalDisruptionSummary } from "@/lib/supply-chain-analyst";
import { aisConfigured } from "@/lib/ais-fleet";
import { MARITIME_CACHE_HEADERS } from "@/lib/maritime-snapshot";

export const revalidate = 900;

export async function GET() {
  try {
    const board = await getChokepointBoard();
    const globalBrief = globalDisruptionSummary(board.chokepoints);
    return NextResponse.json(
      {
        ...board,
        globalBrief,
        aisConfigured: aisConfigured(),
        marinetrafficConfigured: aisConfigured(),
      },
      { headers: MARITIME_CACHE_HEADERS }
    );
  } catch {
    return NextResponse.json({ error: "Chokepoint status unavailable" }, { status: 502 });
  }
}
