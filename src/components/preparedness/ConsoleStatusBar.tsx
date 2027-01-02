"use client";

import { memo, useEffect, useState } from "react";

type Props = {
  infectious?: number;
  hospitalized?: number;
  deaths?: number;
  dayLabel?: string;
  statusLabel?: string;
  metrics?: string[];
  legend?: boolean;
};

/** Wall-clock Zulu time. Isolated so the one-second tick never re-renders the whole bar. */
const Zulu = memo(function Zulu() {
  const [zulu, setZulu] = useState("ZULU --:--:--Z");

  useEffect(() => {
    const pad = (n: number) => String(n).padStart(2, "0");
    const tick = () => {
      const now = new Date();
      setZulu(`ZULU ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())}Z`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <span className="console-status-zulu">{zulu}</span>;
});

/** Same footer placement/look as Maritime ConsoleStatusBar — pandemic metrics. */
function ConsoleStatusBar({
  infectious = 0,
  hospitalized = 0,
  deaths = 0,
  dayLabel,
  statusLabel = "LIVE",
  metrics,
  legend = false,
}: Props) {
  return (
    <footer className="console-status-bar pointer-events-none">
      <div className="console-status-inner glass-panel">
        <span className="console-status-live">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          {statusLabel}
        </span>
        {!legend && <Zulu />}
        {dayLabel && <span className="console-status-zoom">{dayLabel}</span>}
        {metrics ? (
          metrics.map((metric) => (
            <span key={metric} className="console-status-entities">
              {metric}
            </span>
          ))
        ) : (
          <>
            <span className="console-status-entities">
              {Math.round(infectious).toLocaleString()} infectious
            </span>
            <span className="console-status-entities">
              {Math.round(hospitalized).toLocaleString()} hospitalized
            </span>
            <span className="console-status-entities">{Math.round(deaths).toLocaleString()} deaths</span>
          </>
        )}
        {legend && (
          <span className="hyperion-status-legend">
            <span className="is-matched">AIS matched</span>
            <span className="is-unmatched">No AIS match</span>
          </span>
        )}
      </div>
    </footer>
  );
}

export default memo(ConsoleStatusBar);
