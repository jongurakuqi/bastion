import { NextResponse } from "next/server";
import { fetchUsgsEarthquakes } from "@/lib/earthquakes";

export const revalidate = 60;

/** USGS M2.5+ last 24h — keyless, same feed as OSIRIS. */
export async function GET() {
  try {
    const feed = await fetchUsgsEarthquakes();
    return NextResponse.json(feed, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
      },
    });
  } catch (e) {
    console.error("Earthquake fetch error:", e);
    return NextResponse.json(
      {
        earthquakes: [],
        total: 0,
        timestamp: new Date().toISOString(),
        error: "Failed to fetch earthquake data",
      },
      { status: 500 }
    );
  }
}
