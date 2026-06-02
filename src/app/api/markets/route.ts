import { NextResponse } from "next/server";
import { getDailyBrief } from "@/lib/markets";

// Refresh the cached brief roughly twice an hour.
export const revalidate = 1800;
export const maxDuration = 30;

export async function GET() {
  try {
    const brief = await getDailyBrief();
    return NextResponse.json(brief);
  } catch {
    return NextResponse.json({ error: "Market brief unavailable" }, { status: 502 });
  }
}
