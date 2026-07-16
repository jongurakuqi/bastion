import { NextResponse } from "next/server";
import { buildOsirisMaritimePayload } from "@/lib/osiris-naval-intel";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Osiris-compatible maritime intel — static naval bases + global ports/chokepoints.
 * Optional live AIS enrichment when AISSTREAM_API_KEY or AIS_API_KEY is set.
 * @see https://github.com/simplifaisoul/osiris
 */
export async function GET() {
  const payload = buildOsirisMaritimePayload();
  return NextResponse.json(payload, {
    headers: {
      "Cache-Control": "no-store, no-cache, must-revalidate",
      Pragma: "no-cache",
    },
  });
}
