"use client";

import type { ChokepointId } from "@/lib/chokepoints";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import { CHOKEPOINT_DISPLAY } from "@/lib/corridor-map-utils";
import CorridorLiveMap from "@/components/CorridorLiveMap";

type Props = {
  chokepointId: ChokepointId;
  onBack: () => void;
  seedAisAvailable?: boolean;
};

export default function ChokepointCorridorMap({
  chokepointId,
  onBack,
  seedAisAvailable,
}: Props) {
  const def = CHOKEPOINT_DEFS.find((c) => c.id === chokepointId)!;
  const display = CHOKEPOINT_DISPLAY[chokepointId];

  return (
    <CorridorLiveMap
      zoneId={chokepointId}
      zoneQuery="chokepoint"
      centerLat={def.lat}
      centerLng={def.lng}
      title={display.title}
      subtitle={display.subtitle}
      onBack={onBack}
      seedAisAvailable={seedAisAvailable}
      detailEndpoint={`/api/chokepoints/${chokepointId}`}
      newsLabel={`${display.title.toUpperCase()} · CORRIDOR NEWS FEED`}
    />
  );
}
