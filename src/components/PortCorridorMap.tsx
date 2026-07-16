"use client";

import type { PortId } from "@/lib/ports";
import { PORT_DEFS } from "@/lib/ports";
import { PORT_DISPLAY } from "@/lib/corridor-map-utils";
import CorridorLiveMap from "@/components/CorridorLiveMap";

type Props = {
  portId: PortId;
  onBack: () => void;
  seedAisAvailable?: boolean;
};

export default function PortCorridorMap({
  portId,
  onBack,
  seedAisAvailable,
}: Props) {
  const def = PORT_DEFS.find((c) => c.id === portId)!;
  const display = PORT_DISPLAY[portId];

  return (
    <CorridorLiveMap
      zoneId={portId}
      zoneQuery="port"
      centerLat={def.lat}
      centerLng={def.lng}
      title={display.title}
      subtitle={display.subtitle}
      onBack={onBack}
      seedAisAvailable={seedAisAvailable}
      detailEndpoint={`/api/ports/${portId}`}
      newsLabel={`${display.title.toUpperCase()} · HARBOR NEWS FEED`}
    />
  );
}
