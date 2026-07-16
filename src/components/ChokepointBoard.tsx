"use client";

import { memo } from "react";
import type { ChokepointBoard, ChokepointId, ChokepointReading, ChokepointStatus } from "@/lib/chokepoints";

const STATUS_STYLE: Record<
  ChokepointStatus,
  { color: string; glow: string; label: string }
> = {
  NORMAL: { color: "#34d399", glow: "rgba(52,211,153,0.55)", label: "NORMAL" },
  WATCH: { color: "#fbbf24", glow: "rgba(251,191,36,0.55)", label: "WATCH" },
  ALERT: { color: "#f87171", glow: "rgba(248,113,113,0.65)", label: "ALERT" },
};

export type ChokepointBoardPayload = ChokepointBoard & {
  globalBrief?: { isDisrupted: boolean; summary: string };
};

type Props = {
  selectedId: ChokepointId | null;
  onSelect: (id: ChokepointId | null) => void;
  payload: ChokepointBoardPayload | null;
  loading?: boolean;
  embedded?: boolean;
  /** Vertical list for mobile drawer. */
  layout?: "toolbar" | "list";
  nameFilter?: string;
};

function ChokepointBoard({ selectedId, onSelect, payload, loading, embedded, layout = "toolbar", nameFilter }: Props) {
  const overallWorst = payload?.chokepoints.reduce<ChokepointStatus>(
    (worst, cp) => {
      const rank = { NORMAL: 0, WATCH: 1, ALERT: 2 };
      return rank[cp.status] > rank[worst] ? cp.status : worst;
    },
    "NORMAL"
  );

  const filtered =
    nameFilter?.trim()
      ? (payload?.chokepoints ?? []).filter((cp) =>
          cp.name.toLowerCase().includes(nameFilter.trim().toLowerCase())
        )
      : payload?.chokepoints ?? [];

  if (layout === "list") {
    return (
      <div className="flex flex-col gap-2 p-1">
        {loading && !payload ? (
          <span className="hud-label px-2 py-4 text-center text-[9px] opacity-60">Scanning corridors…</span>
        ) : filtered.length === 0 ? (
          <span className="hud-label px-2 py-4 text-center text-[9px] opacity-60">No corridors match</span>
        ) : (
          filtered.map((cp) => (
            <ChokepointCell
              key={cp.id}
              cp={cp}
              selected={selectedId === cp.id}
              onSelect={() => onSelect(selectedId === cp.id ? null : cp.id)}
              list
            />
          ))
        )}
        {payload?.globalBrief && (
          <p
            className="mx-1 mt-1 truncate rounded border border-[var(--border)] px-2 py-1.5 font-mono text-[9px]"
            style={{ color: payload.globalBrief.isDisrupted ? "#fbbf24" : "#34d399" }}
          >
            {payload.globalBrief.summary}
          </p>
        )}
      </div>
    );
  }

  const body = (
    <>
      <div
        className="choke-board flex h-8 items-center gap-1.5 border-b border-[var(--border)] px-2.5 md:gap-2 md:px-4"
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
          {loading && !payload ? (
            <span className="hud-label text-[9px] opacity-60">Scanning corridors…</span>
          ) : (
            (payload?.chokepoints ?? []).map((cp) => (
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
      {payload?.globalBrief && (
        <div
          className="flex h-5 items-center border-b border-[var(--border)] px-2.5 md:px-4"
          title="Chokepoint disruption summary"
        >
          <span className="hud-label mr-1.5 shrink-0 text-[7px] opacity-70">Q1</span>
          <span
            className="truncate font-mono text-[8px]"
            style={{
              color: payload.globalBrief.isDisrupted ? "#fbbf24" : "#34d399",
            }}
          >
            {payload.globalBrief.summary}
          </span>
        </div>
      )}
    </>
  );

  if (embedded) return body;
  return <div className="absolute inset-x-0 top-0 z-50">{body}</div>;
}

const ChokepointCell = memo(function ChokepointCell({
  cp,
  selected,
  onSelect,
  list = false,
}: {
  cp: ChokepointReading;
  selected: boolean;
  onSelect: () => void;
  list?: boolean;
}) {
  const style = STATUS_STYLE[cp.status];
  const pulse = cp.status === "ALERT";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`choke-cell flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 transition-colors md:gap-1.5 md:px-2 ${
        list ? "mobile-touch-target w-full justify-between px-3 py-2.5" : ""
      } ${selected ? "choke-cell-selected" : ""}`}
      style={{
        borderColor: selected ? `${style.color}66` : `${style.color}28`,
        background: selected ? `${style.color}12` : "transparent",
      }}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${pulse ? "pulse-dot" : ""}`}
        style={{ background: style.color }}
        aria-hidden
      />
      <span className="font-mono text-[9px] text-[var(--foreground)] max-md:max-w-[3.8rem] max-md:truncate md:text-[10px]">
        {cp.name}
      </span>
      <span
        className="font-mono text-[8px] font-medium tracking-wide"
        style={{ color: style.color }}
      >
        {style.label}
      </span>
    </button>
  );
});

export default memo(ChokepointBoard);
