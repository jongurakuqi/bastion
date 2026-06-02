import { NextResponse } from "next/server";
import { boundsFromPov } from "@/lib/flights";
import { getMilitaryAircraft, militaryCapForAltitude } from "@/lib/military-adsb";

export const revalidate = 25;
export const maxDuration = 30;

function num(v: string | null, fallback: number): number {
  if (v == null) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const lat = num(searchParams.get("lat"), 20);
  const lng = num(searchParams.get("lng"), 0);
  const altitude = num(searchParams.get("altitude"), 2.2);
  const bounds = {
    north: num(searchParams.get("north"), boundsFromPov(lat, lng, altitude).north),
    south: num(searchParams.get("south"), boundsFromPov(lat, lng, altitude).south),
    west: num(searchParams.get("west"), boundsFromPov(lat, lng, altitude).west),
    east: num(searchParams.get("east"), boundsFromPov(lat, lng, altitude).east),
  };
  const cap = Math.min(
    150,
    Math.max(0, num(searchParams.get("limit"), militaryCapForAltitude(altitude)))
  );

  try {
    const snapshot = await getMilitaryAircraft(bounds, cap || 100);
    return NextResponse.json({ ...snapshot, bounds, cap });
  } catch {
    return NextResponse.json({ error: "Military ADSB unavailable" }, { status: 502 });
  }
}
