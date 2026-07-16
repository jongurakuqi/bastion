"use client";

import {
  CONFLICT_COLORS,
  type GlobalConflict,
} from "@/lib/global-conflicts";
import { SEVERITY_DISPLAY, formatConflictCoords } from "@/lib/conflict-ui";

export default function ConflictDetailCard({
  conflict,
  onClose,
  className = "",
}: {
  conflict: GlobalConflict;
  onClose: () => void;
  className?: string;
}) {
  const color = CONFLICT_COLORS[conflict.severity];
  return (
    <div
      className={`conflict-detail-card pointer-events-auto ${className}`.trim()}
      role="dialog"
      aria-label={conflict.name}
    >
      <div className="conflict-detail-card-head">
        <span className="conflict-detail-glyph" style={{ color }} aria-hidden>
          ⚠
        </span>
        <div className="conflict-detail-title" style={{ color }}>
          {conflict.name.toUpperCase()}
        </div>
        <button
          type="button"
          className="conflict-detail-close"
          aria-label="Close"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <p className="conflict-detail-lead">Global event detected at this location.</p>
      <dl className="conflict-detail-grid">
        <dt>SEVERITY</dt>
        <dd style={{ color }}>{SEVERITY_DISPLAY[conflict.severity]}</dd>
        <dt>COORDS</dt>
        <dd>{formatConflictCoords(conflict.lat, conflict.lng)}</dd>
      </dl>
      <p className="conflict-detail-body">{conflict.summary}</p>
    </div>
  );
}
