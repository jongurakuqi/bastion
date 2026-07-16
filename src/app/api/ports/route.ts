import { NextResponse } from "next/server";
import { getPortBoard } from "@/lib/ports";
import { globalPortDisruptionSummary } from "@/lib/port-supply-chain";
import { aisConfigured } from "@/lib/ais-fleet";

export const revalidate = 900;

export async function GET() {
  try {
    const board = await getPortBoard();
    const globalBrief = globalPortDisruptionSummary(board.ports);
    return NextResponse.json({
      ...board,
      globalBrief,
      aisConfigured: aisConfigured(),
    });
  } catch {
    return NextResponse.json({ error: "Port board unavailable" }, { status: 502 });
  }
}
