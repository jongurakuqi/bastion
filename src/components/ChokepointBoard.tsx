"use client";

import { useEffect, useState } from "react";
import type { ChokepointBoard, ChokepointId, ChokepointReading, ChokepointStatus } from "@/lib/chokepoints";

const STATUS_STYLE: Record<
  ChokepointStatus,
  { color: string; glow: string; label: string }
> = {
  NORMAL: { color: "#34d399", glow: "rgba(52,211,153,0.55)", label: "NORMAL" },
  WATCH: { color: "#fbbf24", glow: "rgba(251,191,36,0.55)", label: "WATCH" },
  ALERT: { color: "#f87171", glow: "rgba(248,113,113,0.65)", label: "ALERT" },
};

type BoardPayload = ChokepointBoard & {
  globalBrief?: { isDisrupted: boolean; summary: string };
  marinetrafficConfigured?: boolean;
};

type Props = {
  selectedId: ChokepointId | null;
  onSelect: (id: ChokepointId | null) => void;
  onBoardLoaded?: (board: ChokepointBoard) => void;
};

export default function ChokepointBoard({ selectedId, onSelect, onBoardLoaded }: Props) {
  const [board, setBoard] = useState<BoardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      fetch("/api/chokepoints")
        .then((r) => r.json())
        .then((data: BoardPayload) => {
          if (!cancelled) {
            setBoard(data);
            onBoardLoaded?.(data);
            setLoading(false);
          }
        })
        .catch(() => {
          if (!cancelled) setLoading(false);
        });
    };
    load();
    const id = setInterval(load, 15 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [onBoardLoaded]);

  const overallWorst = board?.chokepoints.reduce<ChokepointStatus>(
    (worst, cp) => {
      const rank = { NORMAL: 0, WATCH: 1, ALERT: 2 };
      return rank[cp.status] > rank[worst] ? cp.status : worst;
    },
    "NORMAL"
  );

  return (
    <div className="absolute inset-x-0 top-0 z-50">
      <div
        className="choke-board flex h-10 items-center gap-2 border-b border-[var(--border)] bg-[rgba(6,10,16,0.92)] px-3 backdrop-blur md:gap-3 md:px-5"
        role="toolbar"
        aria-label="Maritime chokepoint status board"
      >
      <div className="flex shrink-0 items-center gap-2 border-r border-[var(--border)] pr-2 md:pr-3">
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{
            background: overallWorst ? STATUS_STYLE[overallWorst].color : "#34d399",
            boxShadow: overallWorst
              ? `0 0 8px ${STATUS_STYLE[overallWorst].glow}`
              : undefined,
          }}
        />
        <span className="hidden font-mono text-[9px] font-semibold tracking-[0.2em] text-[var(--foreground)] sm:inline">
          CHOKEPOINTS
        </span>
        <span className="font-mono text-[9px] font-semibold tracking-[0.15em] text-[var(--foreground)] sm:hidden">
          STRAITS
        </span>
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto md:gap-2">
        {loading && !board ? (
          <span className="hud-label text-[9px] opacity-60">Scanning corridors…</span>
        ) : (
          (board?.chokepoints ?? []).map((cp) => (
            <ChokepointCell
              key={cp.id}
              cp={cp}
              selected={selectedId === cp.id}
              onSelect={() => onSelect(selectedId === cp.id ? null : cp.id)}
            />
          ))
        )}
      </div>
      </div>
      {board?.globalBrief && (
        <div
          className="flex h-6 items-center border-b border-[var(--border)] bg-[rgba(4,8,14,0.88)] px-3 backdrop-blur md:px-5"
          title="Q1: Is anything disrupted right now?"
        >
          <span className="hud-label mr-2 shrink-0 text-[8px]">Q1</span>
          <span
            className="truncate font-mono text-[9px]"
            style={{
              color: board.globalBrief.isDisrupted ? "#fbbf24" : "#34d399",
            }}
          >
            {board.globalBrief.summary}
          </span>
          {board.marinetrafficConfigured && (
            <span className="ml-2 hidden shrink-0 font-mono text-[8px] text-[var(--accent-dim)] sm:inline">
              · MarineTraffic AIS
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function ChokepointCell({
  cp,
  selected,
  onSelect,
}: {
  cp: ChokepointReading;
  selected: boolean;
  onSelect: () => void;
}) {
  const style = STATUS_STYLE[cp.status];
  const pulse = cp.status === "ALERT";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`choke-cell flex shrink-0 items-center gap-1.5 rounded-md border px-2 py-1 transition-all md:gap-2 md:px-2.5 ${
        selected ? "choke-cell-selected" : ""
      }`}
      style={{
        borderColor: selected ? `${style.color}88` : `${style.color}33`,
        background: selected ? `${style.color}18` : `${style.color}08`,
        boxShadow: selected ? `0 0 14px ${style.glow}` : undefined,
      }}
    >
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${pulse ? "pulse-dot" : ""}`}
        style={{
          background: style.color,
          boxShadow: `0 0 6px ${style.glow}`,
        }}
        aria-hidden
      />
      <span className="font-mono text-[10px] text-[var(--foreground)] max-md:max-w-[4.2rem] max-md:truncate md:text-[11px]">
        {cp.name}
      </span>
      <span
        className="font-mono text-[9px] font-semibold tracking-wider"
        style={{ color: style.color }}
      >
        {style.label}
      </span>
    </button>
  );
}
