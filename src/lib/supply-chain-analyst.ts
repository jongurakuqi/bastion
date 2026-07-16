import Anthropic from "@anthropic-ai/sdk";
import type { ChokepointBoard, ChokepointId, ChokepointReading } from "@/lib/chokepoints";
import type { ZoneVesselSnapshot } from "@/lib/marinetraffic";
import { aisConfigured } from "@/lib/ais-fleet";

export type SupplyChainTrend = "worsening" | "stable" | "recovering";
export type SupplyChainSeverity = "normal" | "elevated" | "severe";

/** Four daily supply-chain questions answered from corridor + AIS data. */
export type SupplyChainAssessment = {
  /** 1. Is anything disrupted right now? */
  isDisrupted: boolean;
  disruptedNow: string;
  /** 2. Where, and why? */
  whereAndWhy: string;
  /** 3. Who gets hit? */
  whoGetsHit: string;
  /** 4. How bad vs normal, and trending? */
  severityAndTrend: string;
  severity: SupplyChainSeverity;
  trend: SupplyChainTrend;
  uncertainty: string;
  dataConfidence: "high" | "medium" | "low";
  source: "anthropic" | "heuristic";
};

export const CHOKEPOINT_DEPENDENCIES: Record<
  ChokepointId,
  { commodities: string[]; countries: string[]; industries: string[] }
> = {
  hormuz: {
    commodities: ["crude oil", "LNG", "refined products"],
    countries: ["UAE", "Saudi Arabia", "Iran", "Iraq", "India", "China", "Japan"],
    industries: ["energy", "petrochemicals", "shipping", "aviation fuel"],
  },
  malacca: {
    commodities: ["container freight", "crude to Asia", "palm oil", "electronics"],
    countries: ["China", "Japan", "Singapore", "South Korea", "Malaysia", "Indonesia"],
    industries: ["manufacturing", "semiconductors", "retail supply chains"],
  },
  suez: {
    commodities: ["Europe–Asia containers", "LNG", "automotive parts", "grains"],
    countries: ["Egypt", "EU", "UK", "China", "India", "East Africa"],
    industries: ["manufacturing", "retail", "automotive", "agriculture"],
  },
  panama: {
    commodities: ["containers Americas–Asia", "coal", "grain", "LNG"],
    countries: ["United States", "China", "Panama", "Chile", "Colombia"],
    industries: ["agriculture", "mining", "retail imports", "energy"],
  },
  bab: {
    commodities: ["Red Sea container & tanker traffic", "Suez feeder routes"],
    countries: ["Yemen region shippers", "EU", "Saudi Arabia", "East Africa", "India"],
    industries: ["shipping", "energy imports to Europe", "manufacturing supply chains"],
  },
  danish: {
    commodities: ["Baltic & North Sea freight", "containers", "grain", "energy"],
    countries: ["Denmark", "Sweden", "Germany", "Poland", "Norway", "Finland"],
    industries: ["manufacturing", "agriculture", "retail imports", "energy"],
  },
  good_hope: {
    commodities: ["Asia–Europe containers", "crude & refined products", "bulk"],
    countries: ["South Africa", "China", "EU", "India", "Brazil", "United States"],
    industries: ["shipping", "energy", "manufacturing supply chains", "mining exports"],
  },
  gibraltar: {
    commodities: ["Mediterranean–Atlantic containers", "LNG", "refined products"],
    countries: ["Spain", "Morocco", "EU", "UK", "West Africa", "United States"],
    industries: ["shipping", "energy", "retail imports", "tourism supply"],
  },
  turkish: {
    commodities: ["Black Sea grain & bulk", "containers", "crude", "refined products"],
    countries: ["Turkey", "Ukraine", "Romania", "Russia", "EU", "Middle East"],
    industries: ["agriculture", "energy", "manufacturing", "shipping"],
  },
};

function inferTrend(
  cp: ChokepointReading,
  vessels: ZoneVesselSnapshot | undefined
): SupplyChainTrend {
  if (vessels?.available) {
    const anchoredRatio = vessels.count > 0 ? vessels.anchoredCount / vessels.count : 0;
    const baseline = cp.vesselBaseline?.mean ?? vessels.count;
    if (vessels.count < baseline * 0.65 && anchoredRatio > 0.35) return "worsening";
    if (vessels.count >= baseline * 0.9 && anchoredRatio < 0.2) return "recovering";
    return "stable";
  }
  if (cp.metrics.trafficZ <= -1.5 || cp.status === "ALERT") return "worsening";
  if (cp.status === "NORMAL") return "stable";
  return "stable";
}

function inferSeverity(cp: ChokepointReading): SupplyChainSeverity {
  if (cp.status === "ALERT") return "severe";
  if (cp.status === "WATCH") return "elevated";
  return "normal";
}

export function heuristicSupplyChainAssessment(
  cp: ChokepointReading,
  board: Pick<ChokepointBoard, "brentToday" | "brentBaseline30">,
  vessels?: ZoneVesselSnapshot
): SupplyChainAssessment {
  const deps = CHOKEPOINT_DEPENDENCIES[cp.id];
  const severity = inferSeverity(cp);
  const trend = inferTrend(cp, vessels);
  const isDisrupted = cp.status !== "NORMAL";

  const hasAis = vessels?.available && aisConfigured();

  let disruptedNow: string;
  if (!isDisrupted) {
    disruptedNow =
      "No corridor is flashing severe stress on our composite score. Transit looks broadly normal, but this is a snapshot — not a guarantee nothing is happening outside AIS coverage.";
  } else if (hasAis && vessels) {
    const anchoredPct =
      vessels.count > 0 ? Math.round((vessels.anchoredCount / vessels.count) * 100) : 0;
    disruptedNow = `Yes — ${cp.name} is at ${cp.status}. Live tracking shows ${vessels.count} ships within 50 km (${vessels.anchoredCount} anchored ~${anchoredPct}%, ${vessels.tankerCount} tankers/LNG). ${
      vessels.anchoredCount >= 3 && vessels.count < (cp.vesselBaseline?.mean ?? 20) * 0.7
        ? "Several idle vessels near the strait can indicate queuing or cautious approaches."
        : "Movement patterns warrant monitoring."
    }`;
  } else {
    disruptedNow = `Elevated stress at ${cp.name} (${cp.status}, score ${cp.stress}), but live ship tracking is not connected — vessel queues cannot be confirmed directly.`;
  }

  const whyParts: string[] = [`Corridor: ${cp.name}.`];
  if (hasAis && vessels) {
    whyParts.push(
      `AIS: ${vessels.count} vessels in 50 km (baseline ~${cp.vesselBaseline?.mean ?? "unknown"}); avg speed ${vessels.avgSpeedKn ?? "n/a"} kn.`
    );
  }
  if (cp.detail.criticalNews && cp.detail.matchedHeadlines.length) {
    whyParts.push(`Headlines: ${cp.detail.matchedHeadlines[0]}.`);
  } else if (cp.metrics.trafficZ <= -1.2 && !hasAis) {
    whyParts.push(
      "Aircraft proxy is below the 30-day norm — a weak signal that sometimes aligns with slower surface traffic."
    );
  }
  if (cp.metrics.oilZ !== null && Math.abs(cp.metrics.oilZ) >= 0.8) {
    whyParts.push(
      `Brent is ${cp.metrics.oilZ > 0 ? "above" : "below"} its 30-day average — markets may be pricing route risk.`
    );
  }
  if (whyParts.length === 1) {
    whyParts.push(
      "No single driver is clear from available sensors; stress may be composite noise or an undetected local factor."
    );
  }

  const whoGetsHit = `Commodities most exposed: ${deps.commodities.join(", ")}. Countries/regions tied to this route: ${deps.countries.slice(0, 6).join(", ")}. Industries: ${deps.industries.join(", ")}.`;

  const trendWord =
    trend === "worsening" ? "worsening" : trend === "recovering" ? "recovering" : "stable";
  const severityAndTrend = `Versus 30-day norms, severity is ${severity} (${cp.status}). Direction looks ${trendWord}. ${
    hasAis && vessels && cp.vesselBaseline
      ? `Ship count ${vessels.count} vs baseline ~${cp.vesselBaseline.mean}; anchored ${vessels.anchoredCount}.`
      : `Composite stress ${cp.stress} (alert threshold ~1.65).`
  }`;

  const uncertainty = hasAis
    ? "AIS shows who is near the strait right now, but cannot prove why vessels are anchored (weather, port call, security, or congestion). Pair with your corridor news feed for cause."
    : "Without live ship tracking, assessments rely on proxies (air traffic, Brent, news). Root cause remains uncertain.";

  return {
    isDisrupted,
    disruptedNow,
    whereAndWhy: whyParts.join(" "),
    whoGetsHit,
    severityAndTrend,
    severity,
    trend,
    uncertainty,
    dataConfidence: hasAis ? "medium" : "low",
    source: "heuristic",
  };
}

export async function assessSupplyChain(
  cp: ChokepointReading,
  board: ChokepointBoard,
  vessels?: ZoneVesselSnapshot
): Promise<SupplyChainAssessment> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const heuristic = heuristicSupplyChainAssessment(cp, board, vessels);

  if (!apiKey) return heuristic;

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const client = new Anthropic({ apiKey });
  const deps = CHOKEPOINT_DEPENDENCIES[cp.id];

  const facts = {
    chokepoint: cp,
    board: {
      brentToday: board.brentToday,
      brentBaseline30: board.brentBaseline30,
    },
    vessels: vessels ?? null,
    dependencies: deps,
    questions: [
      "1. Is anything disrupted right now?",
      "2. Where, and why?",
      "3. Who gets hit (commodities, countries, industries)?",
      "4. How bad versus normal, and which way is it trending?",
    ],
    rules: [
      "Use vessel AIS when available; do not invent ship counts.",
      "Be honest if cause is unknown.",
      "whoGetsHit must reference the dependencies provided.",
    ],
  };

  const prompt =
    `You are a supply-chain analyst. Answer the four daily questions using ONLY the facts below.\n\n` +
    `${JSON.stringify(facts, null, 2)}\n\n` +
    `Respond STRICT JSON:\n` +
    `{ "isDisrupted": boolean, "disruptedNow": string, "whereAndWhy": string, "whoGetsHit": string, ` +
    `"severityAndTrend": string, "severity": "normal"|"elevated"|"severe", "trend": "worsening"|"stable"|"recovering", ` +
    `"uncertainty": string, "dataConfidence": "high"|"medium"|"low" }`;

  try {
    const msg = await client.messages.create({
      model,
      max_tokens: 1200,
      temperature: 0.35,
      messages: [{ role: "user", content: prompt }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const jsonStr = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(jsonStr) as Omit<SupplyChainAssessment, "source">;
    return { ...parsed, source: "anthropic" };
  } catch {
    return heuristic;
  }
}

/** Global one-glance answer for the top board (Q1 across all chokepoints). */
export function globalDisruptionSummary(
  chokepoints: ChokepointReading[]
): { isDisrupted: boolean; summary: string; worst: ChokepointReading | null } {
  const ranked = [...chokepoints].sort((a, b) => b.stress - a.stress);
  const worst = ranked[0] ?? null;
  const alert = chokepoints.filter((c) => c.status === "ALERT");
  const watch = chokepoints.filter((c) => c.status === "WATCH");

  if (alert.length > 0) {
    return {
      isDisrupted: true,
      summary: `${alert.length} corridor(s) at ALERT — worst: ${alert.map((c) => c.name).join(", ")}.`,
      worst: alert.sort((a, b) => b.stress - a.stress)[0],
    };
  }
  if (watch.length > 0) {
    return {
      isDisrupted: true,
      summary: `${watch.length} corridor(s) on WATCH — monitor ${watch.map((c) => c.name).join(", ")}.`,
      worst: watch.sort((a, b) => b.stress - a.stress)[0],
    };
  }
  return {
    isDisrupted: false,
    summary: "All five chokepoints within normal range on current sensors.",
    worst,
  };
}
