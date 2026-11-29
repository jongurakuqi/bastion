"use client";

import HoloPanel from "./HoloPanel";
import type { PersonGlance } from "@/lib/hologram/city-engine";

type Props = {
  p: PersonGlance;
  onClose: () => void;
  onFollow?: (id: string | null) => void;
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
 * Opens when a person on the street is clicked. The id is stable for the tile seed,
 * so the same drill puts this agent at the same door.
 */
export default function PersonCard({ p, onClose, onFollow }: Props) {
  return (
    <HoloPanel
      id="person"
      title={p.name}
      kind="work"
      summonKey={p.id}
      width={300}
      onClose={() => {
        onFollow?.(null);
        onClose();
      }}
      closeLabel="Close person card"
      defaultPos={(vw) => ({ x: vw - 300 - 92, y: 84 })}
    >
      <div className="cc-body">
        <dl className="cc-list">
          <Row k="Age" v={p.age} />
          <Row k="Role" v={p.role} />
          <Row k="Health" v={p.health} />
          <Row k="Now" v={p.doing} />
          <Row k="Next" v={p.next} />
          <Row k="Place" v={p.place} />
          <Row k="Met" v={p.met} />
        </dl>
        <p className="cc-note">{p.timeline}</p>
        <p className="cc-note">{p.trace}</p>
        <p className="cc-note">{p.log}</p>
        <p className="cc-note">Day shape: {p.pattern}</p>
        <p className="cc-note">Drill agent {p.id}. The street shows a sample of the tile, not every resident.</p>
        {onFollow && (
          <button type="button" className="cc-fly" onClick={() => onFollow(p.id)}>
            Follow
          </button>
        )}
      </div>
    </HoloPanel>
  );
}
