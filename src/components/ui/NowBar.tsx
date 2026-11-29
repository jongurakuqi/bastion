"use client";

import { useRef, useState } from "react";

import { swipeDirection, type PointerSample } from "@/lib/ui/gestures";
import { haptic } from "@/lib/ui/press";

export type SpeedChoice<T extends number = number> = { value: T; label: string };

type Props<T extends number> = {
  name: string;
  clock: string;
  playing: boolean;
  scale: T;
  speeds: SpeedChoice<T>[];
  onPlay: () => void;
  onScale: (value: T) => void;
  onStep: (seconds: number) => void;
};

export default function NowBar<T extends number>({ name, clock, playing, scale, speeds, onPlay, onScale, onStep }: Props<T>) {
  const [open, setOpen] = useState(false);
  const start = useRef<PointerSample | null>(null);
  const index = Math.max(0, speeds.findIndex((item) => item.value === scale));

  return (
    <div className="ix-now">
      <div
        className="ix-sheet"
        data-open={open ? "true" : "false"}
        onPointerDown={(event) => {
          start.current = { x: event.clientX, y: event.clientY, t: event.timeStamp };
        }}
        onPointerUp={(event) => {
          const from = start.current;
          start.current = null;
          if (!from) return;
          const direction = swipeDirection(from, { x: event.clientX, y: event.clientY, t: event.timeStamp });
          if (direction === "down") setOpen(false);
        }}
      >
        <div className="ix-sheet-card">
          <div className="ix-steps">
            <button type="button" onClick={() => onStep(-3600)}>
              Back 1 hour
            </button>
            <button type="button" onClick={() => onStep(3600)}>
              Forward 1 hour
            </button>
          </div>
          <span className="ix-kicker">Swipe down to close. Arrow keys still move the map.</span>
        </div>
      </div>
      <div className="ix-bar">
        <button type="button" className="ix-name" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
          <span className="ix-kicker">Scenario</span>
          <span>{name}</span>
        </button>
        <span className="ix-clock" aria-live="off">
          {clock}
        </span>
        <button
          type="button"
          className="ix-play"
          aria-pressed={playing}
          aria-label={playing ? "Pause the clock" : "Play the clock"}
          title={playing ? "Pause (Space)" : "Play (Space)"}
          onClick={onPlay}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <polygon className={playing ? "ix-mark ix-mark-off" : "ix-mark"} points="6,3.5 14.5,9 6,14.5" />
            <g className={playing ? "ix-mark" : "ix-mark ix-mark-off"}>
              <rect x="5" y="3.5" width="2.6" height="11" rx="0.4" />
              <rect x="10.4" y="3.5" width="2.6" height="11" rx="0.4" />
            </g>
          </svg>
        </button>
        <div className="ix-chips" role="radiogroup" aria-label="Simulation speed">
          <span className="ix-chip-glide" style={{ transform: `translateX(${index * 100}%)` }} />
          {speeds.map((item) => (
            <button
              key={item.value}
              type="button"
              role="radio"
              className="ix-chip"
              aria-checked={item.value === scale}
              onPointerDown={() => haptic("selection")}
              onClick={() => onScale(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
