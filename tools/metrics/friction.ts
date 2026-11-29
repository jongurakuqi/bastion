/**
 * Times the journeys that are plain page loads. Browser-only and signed-in
 * journeys are listed and marked unmeasured. A missing number is omitted,
 * never written as zero.
 */
import { writeReport } from "./report";

export type Journey = {
  id: string;
  name: string;
  kind: "http" | "browser" | "authenticated";
  measured: boolean;
  reason?: string;
  httpMs?: number;
  status?: number;
};

const HTTP: { id: string; name: string; route: string }[] = [
  { id: "open-landing", name: "Open the landing page", route: "/" },
  { id: "open-dashboard", name: "Open the command dashboard", route: "/dashboard" },
  { id: "open-sign-in", name: "Open sign in", route: "/sign-in" },
  { id: "open-register", name: "Open registration", route: "/register" },
  { id: "open-reset", name: "Open password reset", route: "/reset" },
  { id: "open-account", name: "Open account", route: "/account" },
  { id: "open-security", name: "Open security settings", route: "/account/security" },
  { id: "open-privacy", name: "Open data and privacy", route: "/account/privacy" },
  { id: "open-console", name: "Open the console", route: "/console" },
  { id: "open-scenario", name: "Open a selected scenario", route: "/dashboard?sel=singapore-importation-2027" },
  { id: "open-briefing", name: "Hand off to the briefing", route: "/console?s=singapore-importation-2027&seed=4F2A-91C0&day=0" },
];

const UNMEASURED: Journey[] = [
  { id: "sign-in-submit", name: "Sign in with a password", kind: "authenticated", measured: false, reason: "No seeded account is configured. Set BASTION_METRICS_ACCOUNT before this journey is timed." },
  { id: "resume-run", name: "Resume a saved run", kind: "browser", measured: false, reason: "Needs a browser and a stored run. No Playwright harness." },
  { id: "zoom", name: "Zoom the map", kind: "browser", measured: false, reason: "Needs a browser harness." },
  { id: "select-building", name: "Select a building", kind: "browser", measured: false, reason: "Needs a browser harness." },
  { id: "search", name: "Search scenarios", kind: "browser", measured: false, reason: "The search runs in the browser. The page load does not include it." },
  { id: "filter-historical", name: "Filter to historical", kind: "browser", measured: false, reason: "The filter runs in the browser." },
  { id: "export", name: "Request a data export", kind: "authenticated", measured: false, reason: "Needs a signed-in session." },
  { id: "change-name", name: "Change the display name", kind: "authenticated", measured: false, reason: "Needs a signed-in session." },
  { id: "sound-toggle", name: "Toggle sound", kind: "browser", measured: false, reason: "Needs a browser and a user gesture." },
];

async function timeOne(base: string, route: string): Promise<{ httpMs: number; status: number }> {
  const start = performance.now();
  const res = await fetch(new URL(route, base), { redirect: "manual" });
  await res.arrayBuffer();
  return { httpMs: Math.round(performance.now() - start), status: res.status };
}

export async function friction(base = process.env.BASTION_METRICS_URL ?? "http://127.0.0.1:3000"): Promise<{ journeys: Journey[]; reachable: boolean }> {
  let reachable = false;
  try {
    const probe = await fetch(base, { signal: AbortSignal.timeout(3000) });
    await probe.arrayBuffer();
    reachable = true;
  } catch {
    reachable = false;
  }

  const journeys: Journey[] = [];
  for (const item of HTTP) {
    const { route, ...named } = item;
    if (!reachable) {
      journeys.push({ ...named, kind: "http", measured: false, reason: `No response from ${base}.` });
      continue;
    }
    try {
      const timed = await timeOne(base, route);
      journeys.push({ ...named, kind: "http", measured: true, ...timed });
    } catch (err) {
      journeys.push({ ...named, kind: "http", measured: false, reason: err instanceof Error ? err.message : "request failed" });
    }
  }
  journeys.push(...UNMEASURED);
  return { journeys, reachable };
}

async function main() {
  const result = await friction();
  const body = {
    metric: "friction",
    generatedAt: new Date().toISOString(),
    note: "httpMs is the document response only. INP, layout shift and dead clicks are not measured.",
    reachable: result.reachable,
    journeys: result.journeys,
  };
  const file = writeReport("friction.json", body);
  console.log(JSON.stringify({ ok: true, file, reachable: result.reachable, measured: result.journeys.filter((j) => j.measured).length }));
}

if (process.argv[1]?.includes("friction.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
