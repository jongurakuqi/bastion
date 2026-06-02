"use client";

import dynamic from "next/dynamic";
import type { ChokepointId } from "@/lib/chokepoints";

type Props = {
  chokepointId: ChokepointId;
  onBack: () => void;
};

const Inner = dynamic(() => import("./ChokepointCorridorMap"), { ssr: false });

export default function ChokepointCorridorView({ chokepointId, onBack }: Props) {
  return <Inner chokepointId={chokepointId} onBack={onBack} />;
}
