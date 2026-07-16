"use client";

import type { VesselPosition } from "@/lib/marinetraffic";
import {
  shipCategoryCargo,
  shipCategoryColor,
  shipCategoryLabel,
  type ShipCategory,
} from "@/lib/ship-categories";
import { resolveVesselFlag } from "@/lib/ship-flag";
import { ShipCategoryIcon } from "@/components/ShipCategoryIcon";

type Props = {
  vessel: VesselPosition;
  compact?: boolean;
};

function cardinal(deg: number | null | undefined): string | null {
  if (deg == null) return null;
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

export function formatVesselStatus(vessel: VesselPosition): string {
  if (vessel.anchored) return "At anchor / moored";
  if (vessel.speedKn != null && vessel.speedKn < 0.5) return "Drifting";
  return "Underway";
}

/** Supply-chain first: name, flag, bound-for, cargo. */
export default function VesselDetailContent({ vessel, compact }: Props) {
  const category = (vessel.category ?? "other") as ShipCategory;
  const flag = resolveVesselFlag(vessel.flag, vessel.mmsi, vessel.callSign);
  const heading = vessel.heading ?? vessel.course;
  const hdgLabel =
    heading != null ? `${Math.round(heading)}° ${cardinal(heading) ?? ""}`.trim() : "—";
  const boundFor = vessel.destination?.trim() || null;

  return (
    <div className="vessel-detail flex flex-col gap-3.5">
      <div className="vessel-detail-hero flex items-start gap-3">
        <ShipCategoryIcon category={category} size={compact ? 34 : 42} />
        <div className="min-w-0 flex-1">
          <p className="vessel-detail-eyebrow">Vessel</p>
          <h3 className="truncate text-[15px] font-medium leading-snug text-[#e8edf4] md:text-base">
            {vessel.name}
          </h3>
          <p
            className="mt-1 text-xs font-medium"
            style={{ color: shipCategoryColor(category) }}
          >
            {shipCategoryLabel(category)}
          </p>
        </div>
      </div>

      <dl className="vessel-detail-grid grid grid-cols-1 gap-2 sm:grid-cols-2">
        <DetailRow label="Flag / country" value={flag ?? "Unknown"} />
        <DetailRow label="Main cargo" value={shipCategoryCargo(category)} />
        <DetailRow
          label="Bound for"
          value={boundFor ?? "Not reported"}
          wide
        />
        <DetailRow
          label="Coming from"
          value="Not reported"
          wide
        />
        <DetailRow label="Status" value={formatVesselStatus(vessel)} />
        <DetailRow
          label="Speed"
          value={vessel.speedKn != null ? `${vessel.speedKn.toFixed(1)} kn` : "—"}
        />
        {!compact && (
          <>
            <DetailRow label="Heading" value={hdgLabel} />
            <DetailRow label="AIS type" value={vessel.typeName} />
            <DetailRow label="MMSI" value={vessel.mmsi} mono />
            {vessel.callSign && <DetailRow label="Call sign" value={vessel.callSign} mono />}
            <DetailRow
              label="Position"
              value={`${vessel.lat.toFixed(4)}°, ${vessel.lng.toFixed(4)}°`}
              mono
              wide
            />
          </>
        )}
      </dl>
    </div>
  );
}

function DetailRow({
  label,
  value,
  mono,
  wide,
}: {
  label: string;
  value: string;
  mono?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`vessel-detail-row ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="vessel-detail-label">{label}</dt>
      <dd className={`vessel-detail-value ${mono ? "font-mono tabular-nums" : ""}`}>{value}</dd>
    </div>
  );
}
