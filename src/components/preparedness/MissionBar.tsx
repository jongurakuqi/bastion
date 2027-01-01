"use client";

import { memo } from "react";

import { formatSimTime } from "@/lib/preparedness/sim-clock";
import type { TimeScale } from "@/lib/preparedness/types";

export const SPEEDS: { value: TimeScale; label: string }[] = [
  { value: 60, label: "1 min/s" },
  { value: 900, label: "15 min/s" },
  { value: 3600, label: "1 h/s" },
  { value: 21600, label: "6 h/s" },
  { value: 86400, label: "1 day/s" },
];

type Props = {
  scenarioName: string;
  simTimeSec: number;
  satellite?: boolean;
};

/** Header label only. Play, pause and speed live on the bottom bar so one control owns them. */
function MissionBar({ scenarioName, simTimeSec, satellite = false }: Props) {
  return (
    <div className="mission-bar pointer-events-auto">
      <span className="mission-name" title={satellite ? "Ships and ports" : scenarioName}>
        <span className="mission-kicker">{satellite ? "Hyperion" : "Scenario"}</span>
        <span className="mission-name-text">{satellite ? "Ships and ports" : scenarioName}</span>
      </span>
      {satellite ? (
        <span className="mission-clock" title="Hyperion shows reported positions. It does not run the outbreak clock.">
          <span className="mission-clock-t">Near-live</span>
        </span>
      ) : (
        <span className="mission-clock" title="Simulation clock: days, hours, minutes, seconds since detection">
          <span className="mission-clock-t">T+</span>
          <span className="mission-clock-v">{formatSimTime(simTimeSec)}</span>
        </span>
      )}
    </div>
  );
}

export default memo(MissionBar);
