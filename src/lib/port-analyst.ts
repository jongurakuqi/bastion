import Anthropic from "@anthropic-ai/sdk";
import type { PortBoard, PortReading } from "@/lib/ports";

export type PortAnalysis = {
  whatsHappening: string;
  drivers: string[];
  uncertainty: string;
  causeIdentified: boolean;
  dataConfidence: "high" | "medium" | "low";
  source: "anthropic" | "heuristic";
};

export function heuristicPortAnalysis(
  port: PortReading,
  board: Pick<PortBoard, "brentToday" | "brentBaseline30">
): PortAnalysis {
  const drivers: string[] = [];
  let causeIdentified = false;
  const { trafficZ, newsZ, oilZ } = port.metrics;
  const d = port.detail;
  const ais = d.vessels.available;

  if (ais && d.vessels.count >= 0) {
    const anchoredPct =
      d.vessels.count > 0
        ? Math.round((d.vessels.anchoredCount / d.vessels.count) * 100)
        : 0;
    if (d.vessels.anchoredCount >= 3 && anchoredPct > 35) {
      drivers.push(
        `${d.vessels.anchoredCount} of ${d.vessels.count} ships anchored (~${anchoredPct}%) within 50 km — possible port congestion or waiting for berth.`
      );
    }
    if (d.vessels.count > port.vesselBaseline.mean * 1.3) {
      drivers.push(
        `Vessel density is above baseline (${d.vessels.count} vs ~${port.vesselBaseline.mean}) — busy anchorage or approach traffic.`
      );
    }
  } else if (trafficZ <= -1.2) {
    drivers.push(
      `Activity proxy is below the 30-day norm near ${port.name} (~${d.trafficCount} vs baseline ~${d.trafficBaselineMean}).`
    );
  }

  if (oilZ !== null && Math.abs(oilZ) >= 0.8 && port.id === "houston") {
    drivers.push(
      `Energy prices are ${oilZ > 0 ? "elevated" : "soft"} vs the 30-day average — relevant for this energy-heavy port.`
    );
  }

  if (d.matchedHeadlines.length > 0) {
    drivers.push(`Recent headlines: ${d.matchedHeadlines.map((h) => `"${h}"`).join("; ")}.`);
    if (d.criticalNews) causeIdentified = true;
  } else if (newsZ > 0.5) {
    drivers.push("News mention rate is elevated vs baseline for this port.");
  }

  if (drivers.length === 0) {
    drivers.push(`Composite stress scored ${port.stress} (${port.status}), but individual signals are mixed.`);
  }

  return {
    whatsHappening: `${port.name} is flagged ${port.status}. ${drivers[0] ?? "Monitoring continues."}`,
    drivers,
    uncertainty:
      "Port congestion signals are indicative, not definitive — confirm with berth schedules and local notices.",
    causeIdentified,
    dataConfidence: causeIdentified ? "medium" : "low",
    source: "heuristic",
  };
}

export async function analyzePort(
  port: PortReading,
  board: PortBoard
): Promise<PortAnalysis> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const heuristic = heuristicPortAnalysis(port, board);
  if (!apiKey) return heuristic;

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const client = new Anthropic({ apiKey });

  const prompt =
    `You are a port operations analyst. Summarize what may be happening at ${port.name} using ONLY:\n` +
    `${JSON.stringify({ port, board: { brentToday: board.brentToday } }, null, 2)}\n\n` +
    `Respond STRICT JSON: { "whatsHappening": string, "drivers": string[], "uncertainty": string, "causeIdentified": boolean, "dataConfidence": "high"|"medium"|"low" }`;

  try {
    const msg = await client.messages.create({
      model,
      max_tokens: 800,
      temperature: 0.35,
      messages: [{ role: "user", content: prompt }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const jsonStr = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(jsonStr) as Omit<PortAnalysis, "source">;
    return { ...parsed, source: "anthropic" };
  } catch {
    return heuristic;
  }
}
