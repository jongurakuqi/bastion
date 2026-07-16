"use client";

import type { VesselPosition } from "@/lib/marinetraffic";
import VesselSidePanel from "@/components/VesselSidePanel";

type Props = {
  open: boolean;
  vessel: VesselPosition | null;
  onClose: () => void;
  isMobile: boolean;
};

/** Vessel intel — always slides in from the right (map stays visible beside it). */
export default function VesselDetailSheet({ open, vessel, onClose }: Props) {
  return (
    <VesselSidePanel open={open} vessel={vessel} onClose={onClose} variant="console" />
  );
}
