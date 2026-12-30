import { readFileSync } from "node:fs";
import { join } from "node:path";

import EfficiencyBoard from "@/components/efficiency/EfficiencyBoard";
import "@/styles/efficiency.css";

export const metadata = { title: "Efficiency" };
export const dynamic = "force-dynamic";

export default function EfficiencyPage() {
  const raw = readFileSync(join(process.cwd(), "docs/prompt-19-phase-0/baseline.json"), "utf8");
  const baseline = JSON.parse(raw) as Parameters<typeof EfficiencyBoard>[0]["baseline"];
  return <EfficiencyBoard baseline={baseline} />;
}
