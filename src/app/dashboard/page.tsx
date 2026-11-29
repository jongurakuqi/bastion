import type { Metadata } from "next";
import { Suspense } from "react";

import { ThemeScript } from "@/components/brand";
import Dashboard from "@/components/dashboard/Dashboard";
import { requireSignedIn } from "@/server/gate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Command Dashboard",
  description: "Choose an outbreak scenario to respond to: featured, historical and hypothetical drills with a spatial preview.",
};

export default async function DashboardPage() {
  await requireSignedIn();
  return (
    <>
      <ThemeScript />
      <Suspense fallback={null}>
        <Dashboard />
      </Suspense>
    </>
  );
}
