"use client";

import dynamic from "next/dynamic";

const PreparednessShell = dynamic(
  () => import("@/components/preparedness/PreparednessShell"),
  { ssr: false }
);

export default function HomePage() {
  return <PreparednessShell />;
}
