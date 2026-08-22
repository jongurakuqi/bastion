"use client";

import { useEffect, useState } from "react";

type Props = {
  infectious?: number;
  hospitalized?: number;
  deaths?: number;
  dayLabel?: string;
};

/** Same footer placement/look as Maritime ConsoleStatusBar — pandemic metrics. */
export default function ConsoleStatusBar({
  infectious = 0,
  hospitalized = 0,
  deaths = 0,
  dayLabel,
}: Props) {
  const [zulu, setZulu] = useState("ZULU --:--:--Z");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setZulu(
        `ZULU ${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}:${String(now.getUTCSeconds()).padStart(2, "0")}Z`
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <footer className="console-status-bar pointer-events-none" aria-live="polite">
      <div className="console-status-inner glass-panel">
        <span className="console-status-live">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          LIVE
        </span>
        <span className="console-status-zulu">{zulu}</span>
        {dayLabel && <span className="console-status-zoom">{dayLabel}</span>}
        <span className="console-status-entities">
          {Math.round(infectious).toLocaleString()} infectious
        </span>
        <span className="console-status-entities">
          {Math.round(hospitalized).toLocaleString()} hospitalized
        </span>
        <span className="console-status-entities">{Math.round(deaths).toLocaleString()} deaths</span>
      </div>
    </footer>
  );
}
