import Anthropic from "@anthropic-ai/sdk";
import type { PortBoard, PortId, PortReading } from "@/lib/ports";
import type { ZoneVesselSnapshot } from "@/lib/marinetraffic";
import { aisConfigured } from "@/lib/ais-fleet";
import type {
  SupplyChainAssessment,
  SupplyChainSeverity,
  SupplyChainTrend,
} from "@/lib/supply-chain-analyst";

export const PORT_DEPENDENCIES: Record<
  PortId,
  { commodities: string[]; countries: string[]; industries: string[] }
> = {
  shanghai: {
    commodities: ["containers", "electronics", "auto parts", "bulk"],
    countries: ["China", "Japan", "South Korea", "United States", "EU"],
    industries: ["manufacturing", "retail", "automotive", "semiconductors"],
  },
  singapore: {
    commodities: ["containers", "transhipment freight", "refined products"],
    countries: ["China", "Malaysia", "Indonesia", "India", "EU"],
    industries: ["logistics", "manufacturing", "energy trading"],
  },
  rotterdam: {
    commodities: ["containers", "crude", "chemicals", "coal"],
    countries: ["Germany", "Netherlands", "Belgium", "UK", "EU"],
    industries: ["manufacturing", "chemicals", "retail imports"],
  },
  antwerp: {
    commodities: ["containers", "chemicals", "automotive"],
    countries: ["Belgium", "Germany", "France", "Netherlands"],
    industries: ["chemicals", "automotive", "retail"],
  },
  los_angeles: {
    commodities: ["containers", "retail imports", "auto parts"],
    countries: ["United States", "China", "Japan", "South Korea"],
    industries: ["retail", "automotive", "consumer goods"],
  },
  busan: {
    commodities: ["containers", "autos", "electronics"],
    countries: ["South Korea", "China", "Japan", "United States"],
    industries: ["automotive", "electronics", "shipbuilding"],
  },
  new_york: {
    commodities: ["containers", "retail imports", "automotive", "bulk"],
    countries: ["United States", "EU", "China", "Canada", "Latin America"],
    industries: ["retail", "automotive", "consumer goods", "finance"],
  },
  hong_kong: {
    commodities: ["containers", "transhipment freight", "electronics", "re-exports"],
    countries: ["China", "United States", "EU", "Taiwan", "Japan"],
    industries: ["manufacturing", "retail", "finance", "logistics"],
  },
  port_klang: {
    commodities: ["containers", "palm oil", "electronics", "transhipment"],
    countries: ["Malaysia", "China", "Singapore", "Indonesia", "India"],
    industries: ["manufacturing", "agriculture", "retail supply chains"],
  },
  tangier: {
    commodities: ["containers", "automotive", "transhipment freight"],
    countries: ["Morocco", "EU", "West Africa", "United States", "Spain"],
    industries: ["automotive", "logistics", "manufacturing", "retail imports"],
  },
  jebel_ali: {
    commodities: ["containers", "re-exports", "petrochemicals"],
    countries: ["UAE", "Saudi Arabia", "India", "East Africa"],
    industries: ["logistics", "energy", "retail re-export"],
  },
  hamburg: {
    commodities: ["containers", "machinery", "bulk"],
    countries: ["Germany", "EU", "China"],
    industries: ["manufacturing", "machinery", "automotive"],
  },
  houston: {
    commodities: ["crude", "LNG", "petrochemicals", "containers"],
    countries: ["United States", "Mexico", "Latin America"],
    industries: ["energy", "petrochemicals", "agriculture exports"],
  },
  piraeus: {
    commodities: ["containers", "bulk", "feeder traffic"],
    countries: ["Greece", "EU", "China", "Eastern Mediterranean"],
    industries: ["manufacturing", "retail imports", "tourism supply"],
  },
  odessa: {
    commodities: ["grain", "iron ore", "containers", "bulk"],
    countries: ["Ukraine", "EU", "Middle East", "North Africa"],
    industries: ["agriculture", "metals", "food supply chains"],
  },
};

function inferTrend(
  port: PortReading,
  vessels: ZoneVesselSnapshot | undefined
): SupplyChainTrend {
  if (vessels?.available) {
    const anchoredRatio = vessels.count > 0 ? vessels.anchoredCount / vessels.count : 0;
    const baseline = port.vesselBaseline?.mean ?? vessels.count;
    if (vessels.count < baseline * 0.65 && anchoredRatio > 0.35) return "worsening";
    if (vessels.count >= baseline * 0.9 && anchoredRatio < 0.2) return "recovering";
    return "stable";
  }
  if (port.metrics.trafficZ <= -1.5 || port.status === "ALERT") return "worsening";
  if (port.status === "NORMAL") return "stable";
  return "stable";
}

function inferSeverity(port: PortReading): SupplyChainSeverity {
  if (port.status === "ALERT") return "severe";
  if (port.status === "WATCH") return "elevated";
  return "normal";
}

export function heuristicPortSupplyChain(
  port: PortReading,
  board: Pick<PortBoard, "brentToday" | "brentBaseline30">,
  vessels?: ZoneVesselSnapshot
): SupplyChainAssessment {
  const deps = PORT_DEPENDENCIES[port.id];
  const severity = inferSeverity(port);
  const trend = inferTrend(port, vessels);
  const isDisrupted = port.status !== "NORMAL";
  const hasAis = vessels?.available && aisConfigured();

  let disruptedNow: string;
  if (!isDisrupted) {
    disruptedNow =
      "Port operations look broadly normal on current sensors — no severe congestion flag, but this is a snapshot.";
  } else if (hasAis && vessels) {
    const anchoredPct =
      vessels.count > 0 ? Math.round((vessels.anchoredCount / vessels.count) * 100) : 0;
    disruptedNow = `Yes — ${port.name} is at ${port.status}. Live tracking shows ${vessels.count} ships within 50 km (${vessels.anchoredCount} anchored ~${anchoredPct}%). ${
      vessels.anchoredCount >= 3 && vessels.count < (port.vesselBaseline?.mean ?? 20) * 0.7
        ? "Elevated anchorage near the port can indicate queuing or slowdowns."
        : "Movement patterns warrant monitoring."
    }`;
  } else {
    disruptedNow = `Elevated stress at ${port.name} (${port.status}, score ${port.stress}), but live ship tracking is not connected.`;
  }

  const whyParts: string[] = [`Port: ${port.name}.`];
  if (hasAis && vessels) {
    whyParts.push(
      `AIS: ${vessels.count} vessels in 50 km (baseline ~${port.vesselBaseline?.mean ?? "unknown"}); avg speed ${vessels.avgSpeedKn ?? "n/a"} kn.`
    );
  }
  if (port.detail.criticalNews && port.detail.matchedHeadlines.length) {
    whyParts.push(`Headlines: ${port.detail.matchedHeadlines[0]}.`);
  } else if (port.metrics.trafficZ <= -1.2 && !hasAis) {
    whyParts.push("Activity proxy is below the 30-day norm near the port.");
  }
  if (port.metrics.oilZ !== null && Math.abs(port.metrics.oilZ) >= 0.8) {
    whyParts.push(
      `Energy markets are ${port.metrics.oilZ > 0 ? "above" : "below"} their 30-day average — sometimes correlates with port energy traffic.`
    );
  }
  if (whyParts.length === 1) {
    whyParts.push("No single driver is clear from available sensors.");
  }

  const whoGetsHit = `Commodities most exposed: ${deps.commodities.join(", ")}. Countries/regions tied to this hub: ${deps.countries.slice(0, 6).join(", ")}. Industries: ${deps.industries.join(", ")}.`;

  const trendWord =
    trend === "worsening" ? "worsening" : trend === "recovering" ? "recovering" : "stable";
  const severityAndTrend = `Versus 30-day norms, severity is ${severity} (${port.status}). Direction looks ${trendWord}. ${
    hasAis && vessels && port.vesselBaseline
      ? `Ship count ${vessels.count} vs baseline ~${port.vesselBaseline.mean}; anchored ${vessels.anchoredCount}.`
      : `Composite stress ${port.stress}.`
  }`;

  const uncertainty = hasAis
    ? "AIS shows who is near the port right now, but cannot prove why vessels are anchored (weather, strikes, congestion, or scheduled calls)."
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

export async function assessPortSupplyChain(
  port: PortReading,
  board: PortBoard,
  vessels?: ZoneVesselSnapshot
): Promise<SupplyChainAssessment> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const heuristic = heuristicPortSupplyChain(port, board, vessels);
  if (!apiKey) return heuristic;

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const client = new Anthropic({ apiKey });
  const deps = PORT_DEPENDENCIES[port.id];

  const facts = {
    port,
    board: { brentToday: board.brentToday, brentBaseline30: board.brentBaseline30 },
    vessels: vessels ?? null,
    dependencies: deps,
    rules: ["Use vessel AIS when available; do not invent ship counts.", "Be honest if cause is unknown."],
  };

  const prompt =
    `You are a port supply-chain analyst. Answer the four daily questions using ONLY the facts below.\n\n` +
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

export function globalPortDisruptionSummary(
  ports: PortReading[]
): { isDisrupted: boolean; summary: string; worst: PortReading | null } {
  const alert = ports.filter((p) => p.status === "ALERT");
  const watch = ports.filter((p) => p.status === "WATCH");

  if (alert.length > 0) {
    return {
      isDisrupted: true,
      summary: `${alert.length} port(s) at ALERT — worst: ${alert.map((p) => p.name).join(", ")}.`,
      worst: alert.sort((a, b) => b.stress - a.stress)[0],
    };
  }
  if (watch.length > 0) {
    return {
      isDisrupted: true,
      summary: `${watch.length} port(s) on WATCH — monitor ${watch.map((p) => p.name).join(", ")}.`,
      worst: watch.sort((a, b) => b.stress - a.stress)[0],
    };
  }
  return {
    isDisrupted: false,
    summary: "All major ports within normal range on current sensors.",
    worst: ports.sort((a, b) => b.stress - a.stress)[0] ?? null,
  };
}
