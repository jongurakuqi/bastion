import { NextResponse } from "next/server";
import { adsbCapForAltitude, getAdsbFlights } from "@/lib/adsb";
import { boundsFromPov, flightCapForAltitude, getFlights } from "@/lib/flights";

export const revalidate = 15;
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
    300,
    Math.max(20, num(searchParams.get("limit"), adsbCapForAltitude(altitude)))
  );

  try {
    // Primary: adsb.lol (works without any API key on Vercel).
    const adsb = await getAdsbFlights(lat, lng, altitude, bounds, cap);
    let flights = adsb.flights;
    let source: "adsb.lol" | "adsb.lol+FR24" = "adsb.lol";

    // Optional enrichment from FlightRadar24 when key is configured.
    if (process.env.FR24_API_KEY?.trim()) {
      try {
        const fr24 = await getFlights(bounds, Math.min(cap, flightCapForAltitude(altitude) || cap));
        if (fr24.available && fr24.flights.length > 0) {
          const seen = new Set(flights.map((f) => f.id));
          for (const f of fr24.flights) {
            if (!seen.has(f.id)) {
              seen.add(f.id);
              flights.push({
                id: f.id,
                lat: f.lat,
                lng: f.lng,
                track: f.track,
                alt: f.alt,
                callsign: f.callsign,
                gspeed: f.gspeed,
                type: null,
                hex: f.id,
              });
            }
          }
          source = "adsb.lol+FR24";
        }
      } catch {
        /* keep adsb-only */
      }
    }

    return NextResponse.json({
      flights,
      totalInBounds: adsb.total,
      available: true,
      source,
      message: null,
      bounds,
      cap,
      generatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Flight data unavailable" }, { status: 502 });
  }
}
