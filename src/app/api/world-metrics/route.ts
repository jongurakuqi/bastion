import { NextResponse } from "next/server";
import { INDICATORS, getWorldMetric, type IndicatorKey } from "@/lib/worldbank";

export const runtime = "nodejs";
export const maxDuration = 30;

// Returns latest value of an indicator for every country, for the globe heatmap.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const metric = (searchParams.get("metric") as IndicatorKey) || "gdpGrowth";
  const indicator = INDICATORS[metric] ?? INDICATORS.gdpGrowth;

  const values = await getWorldMetric(indicator);
  return NextResponse.json({ metric, values });
}
