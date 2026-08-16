"use client";

/**
 * MissilePanel — live inspector for a missile currently in flight.
 *
 * Reads sim-time as a prop from the parent (WargameShell mirrors clock state
 * at ~4 Hz), so this panel rerenders at HUD cadence without touching refs
 * during render.
 */

import { useMemo } from "react";
import { MISSILE_TYPES_BY_ID } from "@/lib/wargame/arsenals";
import { NATION_COLOR, NATION_LABEL } from "@/lib/wargame/nations";
import { formatSimTime } from "@/lib/wargame/sim-clock";
import type { Scenario } from "@/lib/wargame/types";
import { snapshotAt } from "@/lib/wargame/world-state";

type Props = {
  missileId: string | null;
  scenario: Scenario;
  simTimeSec: number;
  onClose: () => void;
};

export default function MissilePanel({ missileId, scenario, simTimeSec, onClose }: Props) {
  const snap = useMemo(() => {
    if (!missileId) return null;
    const snapshot = snapshotAt(scenario, simTimeSec);
    return snapshot.liveMissiles.find((m) => m.id === missileId) ?? null;
  }, [missileId, scenario, simTimeSec]);

  if (!missileId) return null;

  if (!snap) {
    return (
      <div className="wg-panel wg-panel-missile" role="dialog" aria-label="Missile detail">
        <div className="wg-panel-header">
          <div className="wg-panel-title">
            <h2 className="wg-panel-name">Missile impacted</h2>
            <div className="wg-panel-kind">terminal phase complete</div>
          </div>
          <button type="button" className="wg-panel-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
      </div>
    );
  }

  const type = MISSILE_TYPES_BY_ID[snap.typeId];
  const color = NATION_COLOR[snap.nation];

  return (
    <div className="wg-panel wg-panel-missile" role="dialog" aria-label="Missile detail">
      <div className="wg-panel-header">
        <div className="wg-panel-flag" style={{ background: color.primary }} />
        <div className="wg-panel-title">
          <div className="wg-panel-nation">{NATION_LABEL[snap.nation]}</div>
          <h2 className="wg-panel-name">{type?.name ?? snap.typeId}</h2>
          <div className="wg-panel-kind">
            {type?.class} · phase: <span className="wg-tag">{snap.phase}</span>
          </div>
        </div>
        <button type="button" className="wg-panel-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="wg-panel-grid wg-panel-grid-3">
        <div>
          <div className="wg-panel-label">Altitude</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {Math.round(snap.position.altKm).toLocaleString()} km
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Ground speed</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {(snap.speedKmS * 3600).toFixed(0)} km/h
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Progress</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {(snap.progress * 100).toFixed(1)}%
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Time to impact</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {formatSimTime(snap.timeToImpactSec)}
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Heading</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {snap.headingDeg.toFixed(0)}°
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Warheads</div>
          <div className="wg-panel-value wg-panel-value-lg">
            {type ? `${type.warheads} × ${type.yieldKtPerWarhead} kt` : "—"}
          </div>
        </div>
      </div>
      <div className="wg-panel-track">
        <div className="wg-panel-track-bar">
          <div
            className="wg-panel-track-fill"
            style={{
              width: `${(snap.progress * 100).toFixed(2)}%`,
              background: color.primary,
            }}
          />
        </div>
        <div className="wg-panel-track-legend">
          <span>boost</span>
          <span>coast</span>
          <span>terminal</span>
        </div>
      </div>
    </div>
  );
}
