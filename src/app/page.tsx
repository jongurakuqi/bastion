"use client";

/**
 * Root — Stellar Nuclear Wargame.
 *
 * As of the wargame pivot the platform is a single-purpose ICBM ballistic-
 * trajectory simulator built on open-source arsenal data.  The former
 * maritime / country-economics surface has been retired.
 */

import dynamic from "next/dynamic";

const WargameShell = dynamic(() => import("@/components/wargame/WargameShell"), {
  ssr: false,
});

export default function HomePage() {
  return <WargameShell />;
}
