import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** GDELT 2.0 geo events — same queries as OSIRIS global_incidents layer. */
export async function GET() {
  const queries = [
    "protest OR riot OR unrest",
    "conflict OR military OR attack OR strike",
    "coup OR revolution OR emergency",
  ];

  const allEvents: {
    id: string;
    lat: number;
    lng: number;
    name: string;
    url: string;
    type: string;
  }[] = [];
  let eventId = 0;

  for (const query of queries) {
    try {
      const url = `https://api.gdeltproject.org/api/v2/geo/geo?query=${encodeURIComponent(query)}&format=GeoJSON&timespan=24h&maxpoints=80`;
      const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
      if (!res.ok) continue;
      const geojson = (await res.json()) as {
        features?: {
          geometry?: { coordinates?: [number, number] };
          properties?: {
            name?: string;
            html?: string;
            url?: string;
          };
        }[];
      };
      for (const feature of geojson.features ?? []) {
        const coords = feature.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const props = feature.properties ?? {};
        const name =
          props.name ||
          props.html?.replace(/<[^>]*>/g, "").slice(0, 120) ||
          "GDELT event";
        const eventUrl = props.url || "";
        const lat = coords[1];
        const lng = coords[0];
        const isDupe = allEvents.some(
          (e) =>
            Math.abs(e.lat - lat) < 0.5 &&
            Math.abs(e.lng - lng) < 0.5 &&
            e.name === name
        );
        if (isDupe) continue;
        allEvents.push({
          id: `gdelt-${eventId++}`,
          lat,
          lng,
          name,
          url: eventUrl,
          type: query.includes("protest")
            ? "unrest"
            : query.includes("conflict")
              ? "conflict"
              : "political",
        });
      }
    } catch {
      /* non-fatal per query */
    }
  }

  return NextResponse.json(
    {
      events: allEvents,
      total: allEvents.length,
      timestamp: new Date().toISOString(),
      source: "GDELT 2.0",
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
