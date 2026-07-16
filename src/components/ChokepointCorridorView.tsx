"use client";

import dynamic from "next/dynamic";
import type { ChokepointId } from "@/lib/chokepoints";

type Props = {
  chokepointId: ChokepointId;
  onBack: () => void;
  seedAisAvailable?: boolean;
};

const Inner = dynamic(() => import("./ChokepointCorridorMap"), { ssr: false });

export default function ChokepointCorridorView({
  chokepointId,
  onBack,
  seedAisAvailable,
}: Props) {
  return (
    <Inner
      chokepointId={chokepointId}
      onBack={onBack}
      seedAisAvailable={seedAisAvailable}
    />
  );
}
