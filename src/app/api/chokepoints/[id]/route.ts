import { NextResponse } from "next/server";
import { getChokepointBoard, getChokepointById } from "@/lib/chokepoints";
import { getFleetNearChokepoints, aisConfigured } from "@/lib/ais-fleet";
import { assessSupplyChain } from "@/lib/supply-chain-analyst";
import { analyzeChokepoint } from "@/lib/chokepoint-analyst";

export const revalidate = 900;
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const board = await getChokepointBoard();
    const reading = getChokepointById(board, id);
    if (!reading) {
      return NextResponse.json({ error: "Chokepoint not found" }, { status: 404 });
    }

    let vesselSnap = undefined;
    if (aisConfigured()) {
      const fleet = await getFleetNearChokepoints(
        [{ id: reading.id, lat: reading.lat, lng: reading.lng }],
        50
      );
      vesselSnap = fleet.byChokepoint[reading.id];
    }

    const [supplyChain, analysis] = await Promise.all([
      assessSupplyChain(reading, board, vesselSnap),
      reading.status === "NORMAL"
        ? Promise.resolve(null)
        : analyzeChokepoint(reading, board),
    ]);

    return NextResponse.json({
      reading,
      supplyChain,
      analysis,
      vessels: vesselSnap?.vessels ?? [],
      board: {
        brentToday: board.brentToday,
        brentBaseline30: board.brentBaseline30,
        generatedAt: board.generatedAt,
      },
    });
  } catch {
    return NextResponse.json({ error: "Chokepoint detail unavailable" }, { status: 502 });
  }
}
