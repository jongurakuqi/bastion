import { NextResponse } from "next/server";
import { getTradeProfile } from "@/lib/trade";

export const revalidate = 86400;
export const maxDuration = 30;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const iso3 = code.toUpperCase();
  if (!/^[A-Z]{3}$/.test(iso3)) {
    return NextResponse.json({ error: "Invalid country code" }, { status: 400 });
  }
  try {
    const trade = await getTradeProfile(iso3);
    return NextResponse.json(trade);
  } catch {
    return NextResponse.json({ error: "Trade data unavailable" }, { status: 502 });
  }
}
