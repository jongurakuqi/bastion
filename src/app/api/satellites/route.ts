import { NextResponse } from "next/server";
import {
  getSatellites,
  getSatelliteOrbit,
  type CelesTrakGroup,
  CELESTRAK_GROUPS,
} from "@/lib/satellites";

export const revalidate = 3600;
export const maxDuration = 30;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const group = (searchParams.get("group") || "stations") as CelesTrakGroup;
  const norad = Number(searchParams.get("norad") || 0);

  if (!CELESTRAK_GROUPS.includes(group)) {
    return NextResponse.json({ error: "Invalid group" }, { status: 400 });
  }

  try {
    if (norad > 0) {
      const detail = await getSatelliteOrbit(group, norad);
      if (!detail) {
        return NextResponse.json({ error: "Satellite not found" }, { status: 404 });
      }
      return NextResponse.json({
        ...detail,
        group,
        source: "CelesTrak",
        generatedAt: new Date().toISOString(),
      });
    }

    const orbitsParam = searchParams.get("orbits");
    const maxOrbits =
      orbitsParam === "all" ? 999 : Math.min(999, Math.max(0, Number(orbitsParam || 0)));

    const snapshot = await getSatellites(group, maxOrbits);
    return NextResponse.json(snapshot);
  } catch {
    return NextResponse.json({ error: "CelesTrak data unavailable" }, { status: 502 });
  }
}
