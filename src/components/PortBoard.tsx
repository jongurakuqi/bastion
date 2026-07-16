"use client";

import { memo } from "react";
import type { PortBoard, PortId, PortReading, PortStatus } from "@/lib/ports";

const STATUS_STYLE: Record<PortStatus, { color: string; label: string }> = {
  NORMAL: { color: "#64748b", label: "NORMAL" },
  WATCH: { color: "#ca8a04", label: "WATCH" },
  ALERT: { color: "#dc2626", label: "ALERT" },
};

export type PortBoardPayload = PortBoard & {
  globalBrief?: { isDisrupted: boolean; summary: string };
};

type Props = {
  selectedId: PortId | null;
  onSelect: (id: PortId | null) => void;
  payload: PortBoardPayload | null;
  loading?: boolean;
  embedded?: boolean;
  layout?: "toolbar" | "list";
  nameFilter?: string;
};

function PortBoard({ selectedId, onSelect, payload, loading, embedded, layout = "toolbar", nameFilter }: Props) {
  const overallWorst = payload?.ports.reduce<PortStatus>(
    (worst, p) => {
      const rank = { NORMAL: 0, WATCH: 1, ALERT: 2 };
      return rank[p.status] > rank[worst] ? p.status : worst;
    },
    "NORMAL"
  );

  const headerDot =
    overallWorst === "ALERT"
      ? STATUS_STYLE.ALERT.color
      : overallWorst === "WATCH"
        ? STATUS_STYLE.WATCH.color
        : "#475569";

  const filtered =
    nameFilter?.trim()
      ? (payload?.ports ?? []).filter((p) =>
          p.name.toLowerCase().includes(nameFilter.trim().toLowerCase())
        )
      : payload?.ports ?? [];

  if (layout === "list") {
    return (
      <div className="flex flex-col gap-2 p-1">
        {loading && !payload ? (
          <span className="hud-label px-2 py-4 text-center text-[9px] opacity-60">Scanning ports…</span>
        ) : filtered.length === 0 ? (
          <span className="hud-label px-2 py-4 text-center text-[9px] opacity-60">No ports match</span>
        ) : (
          filtered.map((p) => (
            <PortCell
              key={p.id}
              port={p}
              selected={selectedId === p.id}
              onSelect={() => onSelect(selectedId === p.id ? null : p.id)}
              list
            />
          ))
        )}
        {payload?.globalBrief && payload.globalBrief.isDisrupted && (
          <p className="mx-1 mt-1 truncate rounded border border-[var(--border)] px-2 py-1.5 font-mono text-[9px] text-[#ca8a04]/90">
            {payload.globalBrief.summary}
          </p>
        )}
      </div>
    );
  }

  const body = (
    <>
      <div
        className="port-board flex h-8 w-full items-center gap-1.5 border-b border-[var(--border)] px-2.5 md:gap-2 md:px-4"
        role="toolbar"
        aria-label="Major port status board"
      >
        <div className="flex shrink-0 items-center gap-2 border-r border-[var(--border)] pr-2 md:pr-3">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ background: headerDot }}
          />
          <span className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[var(--foreground)]">
            PORTS
          </span>
        </div>

        <div className="port-board-scroll flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto md:gap-2">
          {loading && !payload ? (
            <span className="hud-label text-[9px] opacity-60">Scanning ports…</span>
          ) : (
            (payload?.ports ?? []).map((p) => (
              <PortCell
                key={p.id}
                port={p}
                selected={selectedId === p.id}
                onSelect={() => onSelect(selectedId === p.id ? null : p.id)}
              />
            ))
          )}
        </div>
      </div>
      {payload?.globalBrief && payload.globalBrief.isDisrupted && (
        <div
          className="flex h-5 items-center border-b border-[var(--border)] px-2.5 md:px-4"
          title="Port disruption summary"
        >
          <span className="hud-label mr-1.5 shrink-0 text-[7px] opacity-70">Q1</span>
          <span className="truncate font-mono text-[8px] text-[#ca8a04]/90">
            {payload.globalBrief.summary}
          </span>
        </div>
      )}
    </>
  );

  if (embedded) return body;
  return <div className="absolute inset-x-0 top-0 z-50">{body}</div>;
}

const PortCell = memo(function PortCell({
  port,
  selected,
  onSelect,
  list = false,
}: {
  port: PortReading;
  selected: boolean;
  onSelect: () => void;
  list?: boolean;
}) {
  const style = STATUS_STYLE[port.status];
  const pulse = port.status === "ALERT";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={port.name}
      className={`port-cell flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 transition-colors md:gap-1.5 md:px-2 ${
        list ? "mobile-touch-target w-full justify-between px-3 py-2.5" : ""
      } ${selected ? "port-cell-selected" : ""}`}
      style={{
        borderColor: selected ? `${style.color}66` : `${style.color}28`,
        background: selected ? `${style.color}12` : "transparent",
      }}
    >
      <span
        className={`port-node-mark ${pulse ? "pulse-dot" : ""}`}
        style={{ borderColor: style.color, boxShadow: `0 0 8px ${style.color}55` }}
        aria-hidden
      />
      <span className="font-mono text-[9px] text-[var(--foreground)] max-md:max-w-[3.8rem] max-md:truncate md:text-[10px]">
        {port.name}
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

export default memo(PortBoard);
