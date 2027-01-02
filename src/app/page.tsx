import type { Metadata } from "next";
import { redirect } from "next/navigation";

import GateScreen from "@/components/gate/GateScreen";
import LandingPage from "@/components/landing/LandingPage";
import { currentSession } from "@/server/http";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Seldon" },
  description: "Rehearse outbreak response in Simulation, and watch the world’s shipping with Hyperion.",
};

type Search = { verified?: string; deleted?: string; auth?: string; mfa?: string };

function providerNotice(code: string | undefined): { notice: string | null; alarm: boolean } {
  switch (code) {
    case "google_off":
      return { notice: "Google sign-in needs a client id and secret on this server.", alarm: false };
    case "apple_off":
      return { notice: "Apple sign-in needs a Services ID and key on this server.", alarm: false };
    case "denied":
      return { notice: "Sign-in was cancelled.", alarm: true };
    case "failed":
      return { notice: "Sign-in did not complete. Try again.", alarm: true };
    case "email":
      return { notice: "That provider did not share a confirmed email address.", alarm: true };
    case "limited":
      return { notice: "Too many attempts. Try again later.", alarm: true };
    default:
      return { notice: null, alarm: false };
  }
}

export default async function HomePage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await currentSession();
  if (session) redirect("/dashboard");
  const sp = await searchParams;
  const verified = sp.verified === "1" ? "yes" : sp.verified === "0" ? "no" : null;
  const { notice, alarm } = providerNotice(sp.auth);
  if (verified || sp.deleted === "1" || notice || sp.mfa === "1") {
    return <GateScreen verified={verified} deleted={sp.deleted === "1"} notice={notice} alarm={alarm} mfa={sp.mfa === "1"} />;
  }
  return <LandingPage />;
}
