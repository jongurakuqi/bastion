"use client";

import { useEffect, useState } from "react";

type Props = {
  coords?: { lat: number; lng: number } | null;
  zoomLabel?: string;
  entityCount?: number;
  className?: string;
};

function fmtCoord(n: number, pos: string, neg: string) {
  const abs = Math.abs(n);
  return `${abs.toFixed(2)}°${n >= 0 ? pos : neg}`;
}

export default function ConsoleStatusBar({ coords, zoomLabel, entityCount, className }: Props) {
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
    <footer className={`console-status-bar pointer-events-none ${className ?? ""}`} aria-live="polite">
      <div className="console-status-inner glass-panel">
        <span className="console-status-live">
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
          LIVE
        </span>
        <span className="console-status-zulu">{zulu}</span>
        {coords && (
          <span className="console-status-coords">
            {fmtCoord(coords.lat, "N", "S")} {fmtCoord(coords.lng, "E", "W")}
          </span>
        )}
        {zoomLabel && <span className="console-status-zoom">{zoomLabel}</span>}
        {entityCount != null && entityCount > 0 && (
          <span className="console-status-entities">{entityCount.toLocaleString()} entities</span>
        )}
      </div>
    </footer>
  );
}
