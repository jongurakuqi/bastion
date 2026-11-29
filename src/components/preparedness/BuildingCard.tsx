"use client";

import HoloPanel from "./HoloPanel";
import { placeRule, type BuildingState } from "@/lib/hologram/city-engine";
import { KIND } from "@/lib/hologram/types";
import { formatPeople } from "@/lib/world/lod";

type Props = {
  b: BuildingState;
  onClose: () => void;
};

function Row({ k, v, tip, est }: { k: string; v: string; tip?: string; est?: boolean }) {
  return (
    <div className="cc-row">
      <dt>{k}</dt>
      <dd title={tip ?? v}>
        {v}
        {est && <span className="bc-est">est.</span>}
      </dd>
    </div>
  );
}

/**
 * Opens when a building is clicked in the hologram city. Type and size come from the map data;
 * capacity, people inside and the infected count are modelled from them and the sim clock, and
 * are labelled as estimates.
 */
export default function BuildingCard({ b, onClose }: Props) {
  const tagged = b.kind !== KIND.building && b.kind !== KIND.generated;
  const title = b.name || b.type;
  return (
    <HoloPanel
      id="building"
      title={title}
      kind="work"
      summonKey={String(b.id)}
      width={270}
      onClose={onClose}
      closeLabel="Close building card"
      defaultPos={(vw) => ({ x: vw - 270 - 92, y: 84 })}
    >
      <div className="cc-body">
        <dl className="cc-list">
          <Row
            k="Type"
            v={b.type}
            tip={
              b.kind === KIND.generated
                ? "Generated block: no building data here, so this volume is derived from population density"
                : tagged
                  ? "Tagged in OpenStreetMap"
                  : "Inferred from footprint area and height"
            }
          />
          <Row k="Height" v={`${Math.round(b.height)} m, ${b.floors} floor${b.floors === 1 ? "" : "s"}`} />
          <Row k="Footprint" v={`${formatPeople(Math.round(b.areaM2))} m²`} />
          <Row k="Capacity" v={formatPeople(b.capacity)} tip={b.capacityNote} est />
          <Row
            k="People inside"
            v={`${formatPeople(b.peopleInside)} (${b.occupancyPct}%)`}
            tip="Modelled from the time of day on the sim clock"
            est
          />
          <Row
            k="Infected"
            v={`${formatPeople(b.infected)} (${b.infectedPct}%)`}
            tip="People inside times the infected share for this kind of place"
            est
          />
        </dl>
        <p className="cc-note">{b.atDoor}</p>
        <p className="cc-note">{placeRule(b.kind)}</p>
        <p className="cc-note">Each person follows one of 1,000 day patterns: who they stop for, and how many hours they stay home.</p>
        <p className="cc-note">{b.capacityNote}</p>
        {b.kind === KIND.generated && (
          <p className="cc-note">No building data here. This block is generated from population density.</p>
        )}
      </div>
    </HoloPanel>
  );
}
