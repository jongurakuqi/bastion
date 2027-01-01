"use client";

import { memo, useMemo, useState } from "react";

import { MODE_SAT_NAME } from "@/copy/brand";
import { CHOKEPOINTS, PORTS, searchPlaces, type Place } from "@/data/places";

type Props = {
  zoom: number;
  onFly: (place: Place) => void;
};

function HyperionShell({ zoom, onFly }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState<Place | null>(null);
  const results = useMemo(() => searchPlaces(query).slice(0, 12), [query]);
  const overview = zoom < 8;

  function choose(item: Place) {
    setPlace(item);
    setQuery(item.name);
    setOpen(false);
    onFly(item);
  }

  return (
    <div className="hyp-shell" data-hyperion-shell="" data-ui-profile="hyperion">
      <aside className="hyp-panel" aria-label="Places">
        <header>
          <p className="hyp-kicker">{MODE_SAT_NAME}</p>
          <h2>Ports and chokepoints</h2>
        </header>
        <p className="hyp-note">Ship positions are not loaded yet. Choose a place to fly there.</p>
        <PlaceGroup title="Chokepoints" places={CHOKEPOINTS} active={place?.id ?? null} onChoose={choose} />
        <PlaceGroup title="Ports" places={PORTS} active={place?.id ?? null} onChoose={choose} />
      </aside>

      <div className="hyp-search">
        <input
          id="hyperion-place"
          value={query}
          placeholder="Port, chokepoint, ship, MMSI or IMO"
          aria-label="Search ports and chokepoints"
          autoComplete="off"
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
        {open && query.trim() !== "" && (
          <ul className="hyp-results" role="listbox" aria-label="Places">
            {results.map((item) => (
              <li key={item.id}>
                <button type="button" onClick={() => choose(item)}>
                  <span>{item.name}</span>
                  <em>{item.kind === "port" ? "Port" : "Chokepoint"}</em>
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="hyp-empty">No place matches that search.</li>}
          </ul>
        )}
      </div>

      <p className="hyp-footer">
        <span>{overview ? "Overview" : (place?.name ?? "Map")}</span>
        <span>No ship source loaded</span>
      </p>
    </div>
  );
}

function PlaceGroup({
  title,
  places,
  active,
  onChoose,
}: {
  title: string;
  places: Place[];
  active: string | null;
  onChoose: (place: Place) => void;
}) {
  return (
    <section>
      <h3>{title}</h3>
      <ul>
        {places.map((item) => (
          <li key={item.id}>
            <button type="button" className={item.id === active ? "is-on" : ""} onClick={() => onChoose(item)}>
              {item.name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default memo(HyperionShell);
