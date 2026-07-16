"use client";

import dynamic from "next/dynamic";
import type { PortId } from "@/lib/ports";

type Props = {
  portId: PortId;
  onBack: () => void;
  seedAisAvailable?: boolean;
};

const Inner = dynamic(() => import("./PortCorridorMap"), { ssr: false });

export default function PortCorridorView({
  portId,
  onBack,
  seedAisAvailable,
}: Props) {
  return (
    <Inner portId={portId} onBack={onBack} seedAisAvailable={seedAisAvailable} />
  );
}
