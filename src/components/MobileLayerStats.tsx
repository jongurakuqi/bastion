"use client";

import { memo } from "react";

type Props = {
  satelliteCount: number;
  satelliteLoading?: boolean;
  earthquakeCount: number;
  maritimeCount?: number;
  incidentCount?: number;
  activeLayerCount: number;
};

function MobileLayerStats({
  satelliteCount,
  satelliteLoading,
  earthquakeCount,
  maritimeCount = 0,
  incidentCount = 0,
  activeLayerCount,
}: Props) {
  const items = [
    { label: "SAT", value: satelliteLoading ? "…" : String(satelliteCount), accent: false },
    { label: "EQ", value: String(earthquakeCount), accent: earthquakeCount > 0 },
    { label: "AIS", value: String(maritimeCount), accent: maritimeCount > 0 },
    { label: "INTEL", value: String(incidentCount), accent: incidentCount > 0 },
    { label: "ON", value: String(activeLayerCount), accent: activeLayerCount > 0 },
  ] as const;

  return (
    <div className="osiris-mobile-stats" aria-label="Layer statistics">
      {items.map((item) => (
        <div key={item.label} className="osiris-mobile-stat">
          <span className="osiris-mobile-stat-label">{item.label}</span>
          <span
            className={`osiris-mobile-stat-value ${item.accent ? "osiris-mobile-stat-value-accent" : ""}`}
          >
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default memo(MobileLayerStats);
