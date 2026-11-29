"use client";

import { memo, useEffect, useRef, useState } from "react";

import HoloPanel from "./HoloPanel";
import type { MapCamera } from "./map-camera";
import { INFECTION_LABEL, type InfectionStateId } from "@/lib/ui/prefs";
import { legendRatio, levelForBand } from "@/lib/world/lod";

const ORDER: InfectionStateId[] = ["neutral", "light", "serious", "recovered", "dead"];

type Props = { camera: MapCamera | null };

/** Always on screen: what one dot stands for at this zoom, and what the dot colours mean. */
function Legend({ camera }: Props) {
  const [level, setLevel] = useState(0);
  const prev = useRef(-1);

  useEffect(() => {
    if (!camera) return;
    return camera.subscribe((v) => {
      const next = levelForBand(v.band);
      if (next === prev.current) return;
      prev.current = next;
      setLevel(next);
    });
  }, [camera]);

  return (
    <HoloPanel
      id="legend"
      title="Legend"
      kind="chrome"
      badge={legendRatio(level)}
      width={286}
      pinned
      defaultPos={(_vw, vh) => ({ x: 10, y: vh - 214 })}
    >
      <div className="legend-body">
        <ul className="legend-list">
          {ORDER.map((id) => (
            <li key={id} title={INFECTION_LABEL[id].detail}>
              <span className={`legend-dot legend-dot-${id}`} aria-hidden="true" />
              <span className="legend-name">{INFECTION_LABEL[id].name}</span>
            </li>
          ))}
        </ul>
        <p className="legend-note">
          A dot standing for many people takes the colour of the majority; its thin ring shows the red
          share.
        </p>
      </div>
    </HoloPanel>
  );
}

export default memo(Legend);
