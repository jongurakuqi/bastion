"use client";

/**
 * LauncherPanel — right-side inspector for the launcher currently selected on
 * the map.  Shows the launcher metadata + a list of missile types it can fire,
 * with launch controls that stage a launch given a target lat/lng.
 */

import { useMemo } from "react";
import { LAUNCHERS_BY_ID } from "@/lib/wargame/launchers";
import { MISSILE_TYPES_BY_ID } from "@/lib/wargame/arsenals";
import { NATION_COLOR, NATION_LABEL } from "@/lib/wargame/nations";
import type { LatLng } from "@/lib/wargame/types";
import { greatCircleKm } from "@/lib/wargame/trajectory";

type Props = {
  launcherId: string | null;
  target: LatLng | null;
  onFire: (launcherId: string, missileTypeId: string) => void;
  onClose: () => void;
};

export default function LauncherPanel({ launcherId, target, onFire, onClose }: Props) {
  const launcher = launcherId ? LAUNCHERS_BY_ID[launcherId] : null;
  const missiles = useMemo(() => {
    if (!launcher) return [];
    return launcher.missiles.map((id) => MISSILE_TYPES_BY_ID[id]).filter(Boolean);
  }, [launcher]);

  if (!launcher) return null;

  const rangeKm = target ? greatCircleKm(launcher.position, target) : null;
  const color = NATION_COLOR[launcher.nation];

  return (
    <div className="wg-panel wg-panel-launcher" role="dialog" aria-label="Launcher inspector">
      <div className="wg-panel-header">
        <div className="wg-panel-flag" style={{ background: color.primary }} />
        <div className="wg-panel-title">
          <div className="wg-panel-nation">{NATION_LABEL[launcher.nation]}</div>
          <h2 className="wg-panel-name">{launcher.name}</h2>
          <div className="wg-panel-kind">{humanKind(launcher.kind)}</div>
        </div>
        <button type="button" className="wg-panel-close" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {launcher.note && <p className="wg-panel-note">{launcher.note}</p>}
      <div className="wg-panel-grid">
        <div>
          <div className="wg-panel-label">Position</div>
          <div className="wg-panel-value">
            {launcher.position.lat.toFixed(3)}°, {launcher.position.lng.toFixed(3)}°
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Aim point</div>
          <div className="wg-panel-value">
            {target
              ? `${target.lat.toFixed(2)}°, ${target.lng.toFixed(2)}°`
              : "— click the map —"}
          </div>
        </div>
        <div>
          <div className="wg-panel-label">Range</div>
          <div className="wg-panel-value">
            {rangeKm ? `${Math.round(rangeKm).toLocaleString()} km` : "—"}
          </div>
        </div>
      </div>
      <div className="wg-missile-list">
        {missiles.length === 0 && (
          <div className="wg-empty">No missiles assigned to this launcher.</div>
        )}
        {missiles.map((m) => {
          const inRange = rangeKm !== null && rangeKm <= m.maxRangeKm;
          const canFire = Boolean(target) && inRange;
          return (
            <div key={m.id} className="wg-missile-row">
              <div className="wg-missile-info">
                <div className="wg-missile-name">{m.name}</div>
                <div className="wg-missile-specs">
                  {m.class} · {m.maxRangeKm.toLocaleString()} km · {m.warheads}×{m.yieldKtPerWarhead}kt
                </div>
              </div>
              <button
                type="button"
                className={`wg-btn wg-btn-fire ${canFire ? "" : "is-disabled"}`}
                onClick={() => canFire && onFire(launcher.id, m.id)}
                disabled={!canFire}
                title={
                  !target
                    ? "Click the map to set an aim point"
                    : !inRange
                      ? `Out of range (${m.maxRangeKm.toLocaleString()} km max)`
                      : "Commit launch"
                }
              >
                LAUNCH
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function humanKind(k: string): string {
  switch (k) {
    case "silo":
      return "ICBM silo";
    case "mobile":
      return "Mobile launcher";
    case "ssbn_base":
      return "SSBN homeport";
    case "ssbn_patrol_zone":
      return "SSBN patrol zone (notional)";
    case "bomber_base":
      return "Strategic bomber base";
    case "test_range":
      return "Test range";
    default:
      return k;
  }
}
