"use client";

import { memo, useState } from "react";
import type { ChokepointBoardPayload } from "@/components/ChokepointBoard";
import type { PortBoardPayload } from "@/components/PortBoard";
import MaritimePanel from "@/components/MaritimePanel";
import OfacSearchPanel from "@/components/OfacSearchPanel";
import MaritimeMdaPanel from "@/components/MaritimeMdaPanel";
import type { OsirisMaritimePayload } from "@/lib/osiris-naval-intel";
import type { ChokepointId } from "@/lib/chokepoints";
import type { PortId } from "@/lib/ports";

type Segment = "corridors" | "sanctions" | "mda";

type Props = {
  chokePayload: ChokepointBoardPayload | null;
  portPayload: PortBoardPayload | null;
  maritimeLoading: boolean;
  selectedChokepointId: ChokepointId | null;
  selectedPortId: PortId | null;
  onChokepointSelect: (id: ChokepointId | null) => void;
  onPortSelect: (id: PortId | null) => void;
  navalIntel?: OsirisMaritimePayload | null;
};

function MobileMaritimeHub({
  chokePayload,
  portPayload,
  maritimeLoading,
  selectedChokepointId,
  selectedPortId,
  onChokepointSelect,
  onPortSelect,
  navalIntel,
}: Props) {
  const [segment, setSegment] = useState<Segment>("corridors");

  return (
    <div className="flex flex-col gap-3">
      <div className="mobile-segment-switch mobile-segment-switch-wrap" role="tablist" aria-label="Maritime console">
        <button
          type="button"
          role="tab"
          aria-selected={segment === "corridors"}
          className={`mobile-segment-btn ${segment === "corridors" ? "mobile-segment-btn-active" : ""}`}
          onClick={() => setSegment("corridors")}
        >
          Corridors
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === "sanctions"}
          className={`mobile-segment-btn ${segment === "sanctions" ? "mobile-segment-btn-active" : ""}`}
          onClick={() => setSegment("sanctions")}
        >
          OFAC
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={segment === "mda"}
          className={`mobile-segment-btn ${segment === "mda" ? "mobile-segment-btn-active" : ""}`}
          onClick={() => setSegment("mda")}
        >
          MDA
        </button>
      </div>

      {segment === "corridors" && (
        <MaritimePanel
          chokePayload={chokePayload}
          portPayload={portPayload}
          maritimeLoading={maritimeLoading}
          selectedChokepointId={selectedChokepointId}
          selectedPortId={selectedPortId}
          onChokepointSelect={onChokepointSelect}
          onPortSelect={onPortSelect}
        />
      )}
      {segment === "sanctions" && <OfacSearchPanel />}
      {segment === "mda" && (
        <MaritimeMdaPanel navalIntel={navalIntel ?? null} loading={maritimeLoading} />
      )}
    </div>
  );
}

export default memo(MobileMaritimeHub);
