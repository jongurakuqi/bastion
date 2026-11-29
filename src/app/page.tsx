import type { Metadata } from "next";
import { redirect } from "next/navigation";

import GateScreen from "@/components/gate/GateScreen";
import { currentSession } from "@/server/http";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Bastion" },
  description: "Create an account to rehearse an outbreak response. The command dashboard opens after you sign in.",
};

type Search = { verified?: string; deleted?: string };

export default async function HomePage({ searchParams }: { searchParams: Promise<Search> }) {
  const session = await currentSession();
  if (session) redirect("/dashboard");
  const sp = await searchParams;
  const verified = sp.verified === "1" ? "yes" : sp.verified === "0" ? "no" : null;
  return <GateScreen verified={verified} deleted={sp.deleted === "1"} />;
}
