"use client";

import { memo, useState } from "react";
import type { ChokepointBoardPayload } from "@/components/ChokepointBoard";
import type { PortBoardPayload } from "@/components/PortBoard";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";
import ChokepointBoard from "@/components/ChokepointBoard";
import PortBoard from "@/components/PortBoard";
import MaritimeSearchInput from "@/components/MaritimeSearchInput";

type Segment = "straits" | "ports";

type Props = {
  chokePayload: ChokepointBoardPayload | null;
  portPayload: PortBoardPayload | null;
  maritimeLoading: boolean;
  selectedChokepointId: ChokepointId | null;
  selectedPortId: PortId | null;
  onChokepointSelect: (id: ChokepointId | null) => void;
  onPortSelect: (id: PortId | null) => void;
};

function MaritimePanel({
  chokePayload,
  portPayload,
  maritimeLoading,
  selectedChokepointId,
  selectedPortId,
  onChokepointSelect,
  onPortSelect,
}: Props) {
  const [segment, setSegment] = useState<Segment>("straits");
  const [query, setQuery] = useState("");

  return (
    <div className="flex flex-col gap-3">
      <MaritimeSearchInput
        value={query}
        onChange={setQuery}
        placeholder={segment === "straits" ? "Search straits…" : "Search ports…"}
      />
      <div className="mobile-segment-switch" role="tablist" aria-label="Maritime views">
        <button
          type="button"
          role="tab"
          aria-selected={segment === "straits"}
          className={`mobile-segment-btn ${segment === "straits" ? "mobile-segment-btn-active" : ""}`}
          onClick={() => setSegment("straits")}
        >
          Straits
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === "ports"}
          className={`mobile-segment-btn ${segment === "ports" ? "mobile-segment-btn-active" : ""}`}
          onClick={() => setSegment("ports")}
        >
          Ports
        </button>
      </div>

      {segment === "straits" ? (
        <ChokepointBoard
          layout="list"
          selectedId={selectedChokepointId}
          onSelect={onChokepointSelect}
          payload={chokePayload}
          loading={maritimeLoading}
          nameFilter={query}
        />
      ) : (
        <PortBoard
          layout="list"
          selectedId={selectedPortId}
          onSelect={onPortSelect}
          payload={portPayload}
          loading={maritimeLoading}
          nameFilter={query}
        />
      )}
    </div>
  );
}

export default memo(MaritimePanel);
