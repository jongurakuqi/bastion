import type { Metadata } from "next";

import { ThemeScript } from "@/components/brand";
import PreparednessShell from "@/components/preparedness/PreparednessShell";
import { requireSignedIn } from "@/server/gate";

export const metadata: Metadata = {
  title: "Console",
  description: "Scenario briefing and the preparedness console for the scenario chosen on the command dashboard.",
};

type Search = { s?: string; day?: string; mode?: string };

export const dynamic = "force-dynamic";

export default async function ConsolePage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const localSatellite = process.env.NODE_ENV !== "production" && sp.mode === "satellite";
  if (!localSatellite) await requireSignedIn();
  const parsed = Number.parseInt(sp.day ?? "0", 10);
  const initialDay = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 3650) : 0;
  return (
    <>
      <ThemeScript />
      <PreparednessShell initialId={sp.s ?? null} initialDay={initialDay} initialMode={sp.mode ?? null} />
    </>
  );
}
