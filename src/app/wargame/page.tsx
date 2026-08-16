"use client";

import dynamic from "next/dynamic";

const WargameShell = dynamic(() => import("@/components/wargame/WargameShell"), {
  ssr: false,
});

export default function WargamePage() {
  return <WargameShell />;
}
