import { NextResponse } from "next/server";
import { buildPortBoard, getPortById } from "@/lib/ports";
import { getMaritimeContext } from "@/lib/maritime-snapshot";
import { assessPortSupplyChain } from "@/lib/port-supply-chain";
import { analyzePort } from "@/lib/port-analyst";

export const revalidate = 900;
export const maxDuration = 60;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const ctx = await getMaritimeContext();
    const board = await buildPortBoard(ctx);
    const reading = getPortById(board, id);
    if (!reading) {
      return NextResponse.json({ error: "Port not found" }, { status: 404 });
    }

    const vesselSnap = ctx.fleet.byZone[reading.id];

    const [supplyChain, analysis] = await Promise.all([
      assessPortSupplyChain(reading, board, vesselSnap),
      reading.status === "NORMAL" ? Promise.resolve(null) : analyzePort(reading, board),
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
    return NextResponse.json({ error: "Port detail unavailable" }, { status: 502 });
  }
}
