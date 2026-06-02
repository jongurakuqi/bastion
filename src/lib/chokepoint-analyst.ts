import Anthropic from "@anthropic-ai/sdk";
import type { ChokepointBoard, ChokepointReading } from "@/lib/chokepoints";

export type ChokepointAnalysis = {
  whatsHappening: string;
  drivers: string[];
  uncertainty: string;
  /** Whether headline/metric evidence supports a plausible cause. */
  causeIdentified: boolean;
  dataConfidence: "high" | "medium" | "low";
  source: "anthropic" | "heuristic";
};

function pctDev(today: number | null, baseline: number | null): string | null {
  if (today === null || baseline === null || baseline === 0) return null;
  const pct = ((today - baseline) / baseline) * 100;
  return `${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%`;
}

export function heuristicChokepointAnalysis(
  cp: ChokepointReading,
  board: Pick<ChokepointBoard, "brentToday" | "brentBaseline30">
): ChokepointAnalysis {
  const drivers: string[] = [];
  let causeIdentified = false;
  const { trafficZ, newsZ, oilZ } = cp.metrics;
  const d = cp.detail;
  const ais = d.vessels.available;

  if (ais && d.vessels.count >= 0) {
    const anchoredPct =
      d.vessels.count > 0
        ? Math.round((d.vessels.anchoredCount / d.vessels.count) * 100)
        : 0;
    if (d.vessels.count < cp.vesselBaseline.mean * 0.7) {
      drivers.push(
        `MarineTraffic AIS: only ${d.vessels.count} ships in 50 km vs baseline ~${cp.vesselBaseline.mean}. ${d.vessels.anchoredCount} appear anchored (~${anchoredPct}%). Lower counts plus idle vessels can indicate queuing or cautious approaches — but anchoring alone does not prove a blockage.`
      );
    } else if (d.vessels.anchoredCount >= 3 && anchoredPct > 35) {
      drivers.push(
        `MarineTraffic AIS: ${d.vessels.anchoredCount} of ${d.vessels.count} ships anchored (~${anchoredPct}%) within 50 km — possible congestion or waiting for transit windows.`
      );
      causeIdentified = false;
    }
  } else if (trafficZ <= -1.2) {
    const dropPct = Math.round(
      ((d.trafficBaselineMean - d.trafficCount) / d.trafficBaselineMean) * 100
    );
    drivers.push(
      `Corridor activity proxy is well below the 30-day norm: ~${d.trafficCount} aircraft detected in the monitoring box vs a baseline of ~${d.trafficBaselineMean} (roughly ${dropPct}% lower). In real incidents, sharply lower counts sometimes coincide with vessels anchoring outside a strait or a transit halt — but we measure air traffic as a proxy, not tanker AIS directly.`
    );
  } else if (trafficZ >= 1.2) {
    drivers.push(
      `Activity proxy is elevated (~${d.trafficCount} vs ~${d.trafficBaselineMean} baseline). That can indicate congestion, rerouted overflights, or busier surface traffic near the corridor — we cannot distinguish which from this signal alone.`
    );
  }

  if (oilZ !== null && cp.metrics.oilZ !== null && Math.abs(oilZ) >= 0.8) {
    const brentDev = pctDev(board.brentToday, board.brentBaseline30);
    const dir = oilZ > 0 ? "above" : "below";
    drivers.push(
      `Brent crude is ${dir} its 30-day average${brentDev ? ` (${brentDev})` : ""}${
        board.brentToday != null && board.brentBaseline30 != null
          ? ` — about $${board.brentToday.toFixed(1)} vs ~$${board.brentBaseline30.toFixed(1)} baseline`
          : ""
      }. Oil-linked chokepoints often move with crude when supply routes are in focus, but price alone does not prove a blockage.`
    );
  }

  if (d.matchedHeadlines.length > 0) {
    drivers.push(
      `Recent headlines mentioning this corridor: ${d.matchedHeadlines.map((h) => `"${h}"`).join("; ")}.`
    );
    if (d.criticalNews) causeIdentified = true;
  } else if (newsZ > 0.5) {
    drivers.push(
      `News mention rate is elevated vs the usual baseline, but no corridor-specific headline was captured in our RSS scan.`
    );
  }

  if (drivers.length === 0) {
    drivers.push(
      `Composite stress scored ${cp.stress} (threshold for ${cp.status}), but individual sensors are not far from normal on their own.`
    );
  }

  const uncertainty = causeIdentified
    ? "Headline signals suggest a plausible disruption narrative, but confirm with official transit notices and your corridor news feed."
    : ais
      ? "AIS shows positions and speeds, not the reason vessels are idle. Pair with news before treating this as a confirmed disruption."
      : d.criticalNews
      ? "Critical keywords were flagged, but matched headlines are thin. Do not treat this as confirmed without corroboration."
      : "The available metrics flag an anomaly, but they cannot pinpoint a single root cause. This may be noise in our proxies, seasonal traffic, or an undetected event — we simply do not know from sensors alone.";

  const dataConfidence: ChokepointAnalysis["dataConfidence"] =
    causeIdentified && d.matchedHeadlines.length >= 2
      ? "medium"
      : drivers.some((x) => x.includes("proxy"))
        ? "low"
        : "medium";

  const whatsHappening =
    cp.status === "NORMAL"
      ? `${cp.name} is within normal parameters on all monitored signals.`
      : `${cp.name} is at ${cp.status} (stress ${cp.stress}/~1.65 alert). ${drivers[0]}${
          drivers.length > 1 ? ` ${drivers.slice(1).join(" ")}` : ""
        }`.trim();

  return {
    whatsHappening,
    drivers,
    uncertainty,
    causeIdentified,
    dataConfidence,
    source: "heuristic",
  };
}

export async function analyzeChokepoint(
  cp: ChokepointReading,
  board: ChokepointBoard
): Promise<ChokepointAnalysis> {
  if (cp.status === "NORMAL") {
    return heuristicChokepointAnalysis(cp, board);
  }

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return heuristicChokepointAnalysis(cp, board);

  const model = process.env.ANTHROPIC_MODEL || "claude-sonnet-4-5";
  const client = new Anthropic({ apiKey });

  const facts = {
    chokepoint: cp.name,
    status: cp.status,
    stress: cp.stress,
    metrics: cp.metrics,
    detail: cp.detail,
    vesselBaseline: cp.vesselBaseline,
    brentToday: board.brentToday,
    brentBaseline30: board.brentBaseline30,
    sensorNote:
      "When configured: MarineTraffic AIS ships in 50km. Else: adsb aircraft proxy. News = RSS. Oil = Brent z-score.",
  };

  const prompt =
    `You are a maritime corridor analyst for a global economic console. Explain what is likely happening at ${cp.name} ` +
    `in plain language for a non-expert. Use ONLY the facts below.\n\n` +
    `RULES:\n` +
    `- Be honest about uncertainty. If metrics cannot explain the cause, say so explicitly.\n` +
    `- Do NOT invent tanker counts, anchorage queues, or military events unless supported by matchedHeadlines or criticalNews.\n` +
    `- When traffic is low, you MAY note that pattern sometimes correlates with queues/halts, but stress it is an aircraft proxy.\n` +
    `- Keep whatsHappening to 3-5 sentences. drivers: 2-4 bullet strings.\n\n` +
    `FACTS:\n${JSON.stringify(facts, null, 2)}\n\n` +
    `Respond with STRICT JSON:\n` +
    `{ "whatsHappening": string, "drivers": string[], "uncertainty": string, "causeIdentified": boolean, "dataConfidence": "high"|"medium"|"low" }`;

  try {
    const msg = await client.messages.create({
      model,
      max_tokens: 900,
      temperature: 0.4,
      messages: [{ role: "user", content: prompt }],
    });
    const text = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    const jsonStr = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
    const parsed = JSON.parse(jsonStr) as Omit<ChokepointAnalysis, "source">;
    return { ...parsed, source: "anthropic" };
  } catch {
    return heuristicChokepointAnalysis(cp, board);
  }
}
