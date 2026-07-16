"use client";

import { altitudeToZoomLabel, type GlobePov } from "@/lib/globe-navigation";

type Cursor = { lat: number; lng: number } | null;

type Props = {
  pov: GlobePov;
  cursor: Cursor;
  autoRotate: boolean;
  isDragging: boolean;
  onToggleRotate: () => void;
  onResetView: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
};

function fmtCoord(n: number, pos: string, neg: string) {
  const abs = Math.abs(n);
  const dir = n >= 0 ? pos : neg;
  return `${abs.toFixed(2)}°${dir}`;
}

export default function GlobeHud({
  pov,
  cursor,
  autoRotate,
  onToggleRotate,
  onResetView,
  onZoomIn,
  onZoomOut,
}: Props) {
  const zoomLabel = altitudeToZoomLabel(pov.altitude);
  const loc = cursor ?? { lat: pov.lat, lng: pov.lng };

  return (
    <div className="globe-hud pointer-events-none absolute inset-0 z-20">
      <div className="globe-hud-coords pointer-events-none absolute bottom-6 left-[min(300px,32vw)] max-md:bottom-[calc(var(--mobile-nav-h,52px)+var(--status-bar-h,22px)+env(safe-area-inset-bottom,0px)+8px)] max-md:left-2 max-md:right-14 md:hidden">
        <div className="panel rounded-md px-3 py-2 font-mono text-[10px] leading-relaxed max-md:px-2 max-md:py-1.5 max-md:text-[9px]">
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 max-md:gap-x-2">
            <span className="text-[var(--accent)]">
              {fmtCoord(loc.lat, "N", "S")} {fmtCoord(loc.lng, "E", "W")}
            </span>
            <span>
              <span className="hud-label mr-1 max-md:mr-0.5">ALT</span>
              <span className="text-[var(--amber)]">{zoomLabel}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="globe-hud-tools pointer-events-auto absolute bottom-6 right-4 flex flex-col gap-1.5 max-md:bottom-[calc(var(--mobile-nav-h,52px)+var(--status-bar-h,22px)+env(safe-area-inset-bottom,0px)+8px)] max-md:right-2 md:bottom-[calc(var(--status-bar-h,22px)+12px)] md:right-14">
        <div className="panel hidden flex-col overflow-hidden rounded-md md:flex">
          <HudBtn label="Zoom in" onClick={onZoomIn}>
            +
          </HudBtn>
          <HudBtn label="Zoom out" onClick={onZoomOut}>
            −
          </HudBtn>
          <HudBtn label="Reset view (R)" onClick={onResetView}>
            ⌂
          </HudBtn>
          <HudBtn
            label={autoRotate ? "Pause spin" : "Resume spin"}
            onClick={onToggleRotate}
            active={autoRotate}
          >
            {autoRotate ? "❚❚" : "▶"}
          </HudBtn>
        </div>
      </div>
    </div>
  );
}

function HudBtn({
  children,
  label,
  onClick,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`globe-hud-btn border-b border-[var(--border)] px-3 py-2 font-mono text-sm last:border-b-0 ${
        active ? "bg-[rgba(94,234,212,0.12)] text-[var(--accent)]" : "text-[var(--foreground)]/80"
      }`}
    >
      {children}
    </button>
  );
}
