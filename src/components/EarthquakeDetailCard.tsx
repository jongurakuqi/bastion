"use client";

import type { Earthquake } from "@/lib/earthquakes";
import { formatEarthquakeTitle } from "@/lib/earthquakes";
import { formatEarthquakeCoords } from "@/lib/earthquake-ui";

type Props = {
  earthquake: Earthquake;
  onClose: () => void;
  className?: string;
};

export default function EarthquakeDetailCard({
  earthquake: q,
  onClose,
  className = "",
}: Props) {
  const depthKm = Number.isFinite(q.depth) ? Math.abs(q.depth).toFixed(1) : "—";
  return (
    <aside
      className={`conflict-detail-card ${className}`.trim()}
      role="dialog"
      aria-label="Earthquake details"
    >
      <header className="conflict-detail-card-head">
        <span className="conflict-detail-glyph text-[#f97316]" aria-hidden>
          ◆
        </span>
        <h3 className="conflict-detail-title text-[#f97316]">
          {formatEarthquakeTitle(q.magnitude)}
        </h3>
        <button
          type="button"
          className="conflict-detail-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </header>
      <p className="conflict-detail-lead">{q.place}</p>
      <dl className="conflict-detail-grid">
        <dt>DEPTH</dt>
        <dd>{depthKm} km</dd>
        <dt>COORDS</dt>
        <dd>{formatEarthquakeCoords(q.lat, q.lng)}</dd>
        <dt>TIME (UTC)</dt>
        <dd className="text-[10px] leading-snug">
          {new Date(q.time).toUTCString()}
        </dd>
      </dl>
      <a
        href={q.url}
        target="_blank"
        rel="noopener noreferrer"
        className="eq-popup-usgs mt-3 inline-block font-mono text-[10px] font-semibold tracking-wide text-[#7dd3fc] hover:text-[#bae6fd]"
      >
        USGS DETAILS ↗
      </a>
    </aside>
  );
}
