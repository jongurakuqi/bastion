"use client";

import type { VesselPosition } from "@/lib/marinetraffic";
import VesselDetailContent from "@/components/VesselDetailContent";

type Props = {
  open: boolean;
  vessel: VesselPosition | null;
  onClose: () => void;
  /** Corridor view uses full-height panel without console chrome offset. */
  variant?: "console" | "corridor";
};

export default function VesselSidePanel({
  open,
  vessel,
  onClose,
  variant = "console",
}: Props) {
  if (!open || !vessel) return null;

  return (
    <>
      <button
        type="button"
        aria-label="Close vessel details"
        className="vessel-side-backdrop"
        onClick={onClose}
      />
      <aside
        className={`vessel-side-panel pointer-events-auto ${
          variant === "corridor" ? "vessel-side-panel-corridor" : "vessel-side-panel-console"
        }`}
        role="dialog"
        aria-modal="true"
        aria-label={vessel.name}
      >
        <header className="vessel-side-panel-head">
          <span className="vessel-side-panel-label">Vessel details</span>
          <button
            type="button"
            onClick={onClose}
            className="vessel-side-panel-close osiris-slideout-close"
            aria-label="Close"
          >
            ×
          </button>
        </header>
        <div className="vessel-side-panel-body styled-scrollbar">
          <VesselDetailContent vessel={vessel} compact />
        </div>
      </aside>
    </>
  );
}
