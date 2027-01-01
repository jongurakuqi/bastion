"use client";

import { memo, useMemo, useState } from "react";

import { MODE_SAT_NAME } from "@/copy/brand";
import { PLACES, searchPlaces, type Place } from "@/data/places";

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

  return (
    <div className="hyp-shell" data-hyperion-shell="" data-ui-profile="hyperion">
      <div className="hyp-search">
        <label className="hyp-search-label" htmlFor="hyperion-place">
          {place?.name ?? MODE_SAT_NAME}
        </label>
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
        {open && (
          <ul className="hyp-results" role="listbox" aria-label="Places">
            {results.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setPlace(item);
                    setQuery(item.name);
                    setOpen(false);
                    onFly(item);
                  }}
                >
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
        <span>Ship positions arrive in the next phase.</span>
        <span>{PLACES.length} places</span>
      </p>
    </div>
  );
}

export default memo(HyperionShell);
