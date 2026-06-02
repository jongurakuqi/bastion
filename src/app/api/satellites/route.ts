import { NextResponse } from "next/server";
import {
  getAllSatellites,
  findSatelliteByNorad,
  getSatellites,
  type CelesTrakGroup,
  CELESTRAK_GROUPS,
} from "@/lib/satellites";

export const revalidate = 3600;
export const maxDuration = 30;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const groupParam = searchParams.get("group") || "all";
  const norad = Number(searchParams.get("norad") || 0);

  try {
    if (norad > 0) {
      const detail = await findSatelliteByNorad(norad);
      if (!detail) {
        return NextResponse.json({ error: "Satellite not found" }, { status: 404 });
      }
      return NextResponse.json({
        satellite: detail.satellite,
        group: detail.group,
        source: "CelesTrak",
        generatedAt: new Date().toISOString(),
      });
    }

    if (groupParam === "all") {
      const snapshot = await getAllSatellites();
      return NextResponse.json(snapshot);
    }

    const group = groupParam as CelesTrakGroup;
    if (!CELESTRAK_GROUPS.includes(group)) {
      return NextResponse.json({ error: "Invalid group" }, { status: 400 });
    }

    const snapshot = await getSatellites(group, 0);
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ error: "CelesTrak data unavailable" }, { status: 502 });
  }
}
