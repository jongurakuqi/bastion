"use client";

/**
 * "Go to country or city" with autocomplete. Cities and drill regions come from the app's
 * own data; country names come from the basemap tiles (MapCamera.countries).
 */

import { memo, useEffect, useMemo, useRef, useState } from "react";

import { buildPlaceIndex, searchPlaces, type Place } from "@/lib/preparedness/camera-data";
import type { Scenario } from "@/lib/preparedness/types";
import type { Place as HyperionPlace } from "@/data/places";
import type { MapCamera } from "./map-camera";

type Props = {
  camera: MapCamera | null;
  scenario: Scenario;
  onPickCity: (id: string) => void;
  onPickRegion: (id: string) => void;
  maritimePlaces?: HyperionPlace[];
  onPickMaritime?: (place: HyperionPlace) => void;
};

function GoToSearch({ camera, scenario, onPickCity, onPickRegion, maritimePlaces, onPickMaritime }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  // Bumped when country names have arrived from the basemap since the index was built.
  const [seen, setSeen] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  // Cities and drill regions are known at mount. Country names come from map tiles later, so
  // the index is rebuilt whenever their count has changed (checked on focus and on typing).
  const index = useMemo<Place[]>(
    () => buildPlaceIndex(scenario, camera?.countries ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scenario, camera, seen]
  );
  const results = useMemo(() => {
    if (!maritimePlaces) return searchPlaces(index, query);
    const needle = query.trim().toLowerCase();
    return maritimePlaces
      .filter((place) => !needle || place.name.toLowerCase().includes(needle) || place.id.includes(needle))
      .slice(0, 8)
      .map(
        (place): Place => ({
          kind: "city",
          id: place.id,
          label: place.name,
          sub: place.kind === "port" ? "Port" : "Chokepoint",
          lng: place.lon,
          lat: place.lat,
          zoom: place.zoom,
          weight: 1,
        }),
      );
  }, [index, maritimePlaces, query]);
  const refresh = () => {
    const n = camera?.countries.length ?? 0;
    if (n !== seen) setSeen(n);
  };

  useEffect(() => {
    // "/" focuses the box from anywhere, like most map and docs sites.
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.body.dataset.modal) return;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      e.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("pointerdown", away);
    return () => window.removeEventListener("pointerdown", away);
  }, [open]);

  const go = (p: Place) => {
    setOpen(false);
    setQuery("");
    inputRef.current?.blur();
    if (maritimePlaces && onPickMaritime) {
      const place = maritimePlaces.find((item) => item.id === p.id);
      if (place) onPickMaritime(place);
      return;
    }
    if (p.kind === "city") onPickCity(p.id);
    else if (p.kind === "region") onPickRegion(p.id);
    else camera?.fly({ lng: p.lng, lat: p.lat, zoom: p.zoom, pitch: 0, bearing: 0 });
  };

  return (
    <div ref={boxRef} className="bastion-goto pointer-events-auto">
      <svg className="bastion-goto-icon" viewBox="0 0 24 24" width="13" height="13" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </svg>
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="bastion-goto-list"
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        value={query}
        placeholder={maritimePlaces ? "Go to port or chokepoint" : "Go to country or city"}
        aria-label={maritimePlaces ? "Go to port or chokepoint" : "Go to country or city"}
        onFocus={() => {
          refresh();
          setOpen(true);
        }}
        onChange={(e) => {
          refresh();
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(results.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter") {
            const p = results[active];
            if (p) go(p);
          } else if (e.key === "Escape") {
            e.stopPropagation();
            setOpen(false);
            inputRef.current?.blur();
          }
        }}
      />
      <kbd className="bastion-goto-key" aria-hidden>
        /
      </kbd>
      {open && query.trim().length > 0 && (
        <ul id="bastion-goto-list" className="bastion-goto-list glass-panel" role="listbox">
          {results.length === 0 && <li className="bastion-goto-empty">No match</li>}
          {results.map((p, i) => (
            <li key={`${p.kind}:${p.id}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                className={i === active ? "on" : ""}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(p)}
              >
                <span className="bastion-goto-label">{p.label}</span>
                <span className="bastion-goto-sub">{p.sub}</span>
                <span className={`bastion-goto-kind kind-${p.kind}`}>{p.kind}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default memo(GoToSearch);
