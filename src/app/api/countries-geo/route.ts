import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";

const GEOJSON_URL =
  "https://raw.githubusercontent.com/vasturiano/react-globe.gl/master/example/datasets/ne_110m_admin_0_countries.geojson";

const loadGeo = unstable_cache(
  async () => {
    const res = await fetch(GEOJSON_URL, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error("geo fetch failed");
    return res.json();
  },
  ["countries-geo-v1"],
  { revalidate: 86400 }
);

export const revalidate = 86400;

export async function GET() {
  try {
    const geo = await loadGeo();
    return NextResponse.json(geo, {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return NextResponse.json({ error: "Country boundaries unavailable" }, { status: 502 });
  }
}
