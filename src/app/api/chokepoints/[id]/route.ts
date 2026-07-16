import { NextResponse } from "next/server";
import { buildChokepointBoard, getChokepointById } from "@/lib/chokepoints";
import { getMaritimeContext } from "@/lib/maritime-snapshot";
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
    const ctx = await getMaritimeContext();
    const board = await buildChokepointBoard(ctx);
    const reading = getChokepointById(board, id);
    if (!reading) {
      return NextResponse.json({ error: "Chokepoint not found" }, { status: 404 });
    }

    const vesselSnap = ctx.fleet.byZone[reading.id];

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
