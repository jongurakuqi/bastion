"use client";

import HoloPanel from "./HoloPanel";
import type { PersonGlance } from "@/lib/hologram/city-engine";

type Props = {
  p: PersonGlance;
  onClose: () => void;
};

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="cc-row">
      <dt>{k}</dt>
      <dd title={v}>{v}</dd>
    </div>
  );
}

/**
 * Opens when a person on the street is clicked. The person is one of the modelled sample,
 * not a tracked individual.
 */
export default function PersonCard({ p, onClose }: Props) {
  return (
    <HoloPanel
      id="person"
      title={p.doing}
      kind="work"
      summonKey={p.id}
      width={270}
      onClose={onClose}
      closeLabel="Close person card"
      defaultPos={(vw) => ({ x: vw - 270 - 92, y: 84 })}
    >
      <div className="cc-body">
        <dl className="cc-list">
          <Row k="Health" v={p.health} />
          <Row k="Place" v={p.place} />
        </dl>
        <p className="cc-note">{p.pattern}</p>
        <p className="cc-note">A modelled person on this street, not a tracked individual.</p>
      </div>
    </HoloPanel>
  );
}
