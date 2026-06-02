import { NextResponse } from "next/server";
import { getWorldBrief } from "@/lib/news";

// Refresh the cached brief roughly twice an hour.
export const revalidate = 1800;
export const maxDuration = 30;

export async function GET() {
  try {
    const brief = await getWorldBrief();
    return NextResponse.json(brief);
  } catch {
    return NextResponse.json({ error: "World brief unavailable" }, { status: 502 });
  }
}
