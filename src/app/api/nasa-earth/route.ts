import { NextResponse } from "next/server";
import { getNasaEarthSnapshot } from "@/lib/nasa-earth";

export const revalidate = 3600;
export const maxDuration = 30;

export async function GET() {
  try {
    const snapshot = await getNasaEarthSnapshot();
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ error: "NASA Earth data unavailable" }, { status: 502 });
  }
}
