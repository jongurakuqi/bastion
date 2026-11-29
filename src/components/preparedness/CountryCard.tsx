"use client";

import { useEffect, useState } from "react";

import HoloPanel from "./HoloPanel";
import { loadCountryMeta, type CountryMeta } from "@/lib/geo/geo-runtime";
import { formatPeople, peoplePerDot } from "@/lib/world/lod";

type Props = {
  iso: string;
  onClose: () => void;
  onFly: (c: CountryMeta) => void;
};

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

function Row({ k, v, full }: { k: string; v: string; full?: string }) {
  return (
    <div className="cc-row">
      <dt>{k}</dt>
      <dd title={full ?? v}>{v}</dd>
    </div>
  );
}

/** Opens when a country is selected on the map: the facts the labels are built from. */
export default function CountryCard({ iso, onClose, onFly }: Props) {
  const [all, setAll] = useState<CountryMeta[]>([]);

  useEffect(() => {
    let live = true;
    loadCountryMeta().then((m) => {
      if (live) setAll(m);
    });
    return () => {
      live = false;
    };
  }, []);

  const c = all.find((x) => x.iso === iso);
  const countryDots = c ? Math.max(1, Math.round(c.pop / peoplePerDot(2))) : 0;

  return (
    <HoloPanel
      id="country"
      title={c?.name ?? "Country"}
      kind="work"
      summonKey={iso}
      width={270}
      onClose={onClose}
      closeLabel="Clear country selection"
      defaultPos={(vw) => ({ x: vw - 270 - 92 - 330, y: 84 })}
    >
      {c ? (
        <div className="cc-body">
          <dl className="cc-list">
            <Row k="Continent" v={c.continent || "n/a"} />
            <Row k="Population" v={compact.format(c.pop)} full={`${formatPeople(c.pop)} people (Natural Earth estimate)`} />
            <Row k="Land area" v={`${compact.format(c.area)} km²`} full={`${formatPeople(c.area)} km²`} />
            <Row
              k="Density"
              v={`${formatPeople(Math.round(c.pop / Math.max(1, c.area)))} / km²`}
            />
            <Row
              k="Dots at country scale"
              v={formatPeople(countryDots)}
              full={`${formatPeople(countryDots)} dots at 1 dot = ${formatPeople(peoplePerDot(2))} people`}
            />
          </dl>
          <button type="button" className="cc-fly" onClick={() => onFly(c)} title="Fly the camera to this country">
            Fly to country
          </button>
        </div>
      ) : (
        <div className="cc-body">
          <p className="cc-note">Reading the country table…</p>
        </div>
      )}
    </HoloPanel>
  );
}
