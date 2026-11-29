"use client";

/**
 * "Ask the map" — one field, one result list, pins for the matches.
 * Flights go through MapCamera. The list never invents a place.
 */

import { useEffect, useMemo, useState } from "react";

import { askMap, askStreetNote, type AskHit, type AskKind } from "@/lib/preparedness/ask-map";
import type { Scenario, WorldSnapshot } from "@/lib/preparedness/types";
import type { MapCamera } from "./map-camera";

type Props = {
  camera: MapCamera | null;
  scenario: Scenario;
  snap: WorldSnapshot;
};

type Pin = AskHit & { x: number; y: number; count: number; members: AskHit[]; showLabel: boolean };

const GLYPH: Record<AskKind, string> = {
  hospital: "✚",
  depot: "▣",
  district: "●",
};

function AskMap({ camera, scenario, snap }: Props) {
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const [hot, setHot] = useState<string | null>(null);
  const [zoom, setZoom] = useState(2);
  const [pins, setPins] = useState<Pin[]>([]);

  const hits = useMemo(() => (asked ? askMap(asked, scenario, snap) : []), [asked, scenario, snap]);

  useEffect(() => {
    if (!camera) return;
    const draw = () => {
      const map = camera.map;
      const z = map.getZoom();
      setZoom(z);
      const grouped = groupHits(hits, z);
      const canvas = map.getCanvas();
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const placed: Pin[] = [];
      for (const g of grouped) {
        const p = map.project([g.lng, g.lat]);
        if (p.x < -30 || p.y < -40 || p.x > w + 30 || p.y > h + 20) continue;
        const showLabel = placed.every((other) => Math.hypot(other.x - p.x, other.y - p.y) > 46);
        placed.push({ ...g, x: p.x, y: p.y, showLabel });
      }
      setPins(placed);
    };
    return camera.subscribe(draw);
  }, [camera, hits]);

  const submit = (value: string) => {
    const next = value.trim();
    setAsked(next);
    setHot(null);
    if (!next || !camera) return;
    const found = askMap(next, scenario, snap);
    if (found.length === 0) return;
    const west = Math.min(...found.map((h) => h.lng));
    const east = Math.max(...found.map((h) => h.lng));
    const south = Math.min(...found.map((h) => h.lat));
    const north = Math.max(...found.map((h) => h.lat));
    if (found.length === 1) {
      camera.fly({ lng: found[0]!.lng, lat: found[0]!.lat, zoom: 13.2 });
      return;
    }
    camera.fly({ bounds: [west, south, east, north], maxZoom: 12.5, padding: 120 });
  };

  const flyTo = (hit: AskHit) => {
    setHot(hit.id);
    camera?.fly({ lng: hit.lng, lat: hit.lat, zoom: 14 });
  };

  return (
    <>
      <form
        className="bastion-ask"
        onSubmit={(e) => {
          e.preventDefault();
          const input = e.currentTarget.querySelector("input");
          submit(input?.value ?? text);
        }}
      >
        <input
          value={text}
          placeholder="Ask the map"
          aria-label="Ask the map"
          onChange={(e) => setText(e.target.value)}
        />
      </form>

      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          className={`bastion-pin${hot === pin.id ? " on" : ""}`}
          style={{ left: pin.x, top: pin.y }}
          onMouseEnter={() => setHot(pin.id)}
          onMouseLeave={() => setHot((id) => (id === pin.id ? null : id))}
          onClick={() => (pin.count > 1 ? camera?.fly({ lng: pin.lng, lat: pin.lat, zoom: 12.2 }) : flyTo(pin))}
        >
          <span className="bastion-pin-mark" aria-hidden>
            <span>{pin.count > 1 ? pin.count : GLYPH[pin.kind]}</span>
          </span>
          {pin.showLabel && <span className="bastion-pin-label">{pin.count > 1 ? `${pin.count} places` : pin.name}</span>}
        </button>
      ))}

      {asked && (
        <aside className="bastion-ask-cards" aria-label="Map results">
          {hits.length === 0 ? (
            <p className="bastion-ask-empty">{askStreetNote(asked) ?? "Nothing in this scenario matches that."}</p>
          ) : (
            hits.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className={`bastion-ask-card${hot === hit.id ? " on" : ""}`}
                onMouseEnter={() => setHot(hit.id)}
                onMouseLeave={() => setHot((id) => (id === hit.id ? null : id))}
                onClick={() => flyTo(hit)}
              >
                <span className="bastion-ask-name">{hit.name}</span>
                <span className="bastion-ask-type">{hit.typeLabel}</span>
                <span className="bastion-ask-figure">{hit.figure}</span>
                <span className="bastion-ask-summary">{hit.summary}</span>
              </button>
            ))
          )}
          {zoom < 11 && hits.length > 3 && <p className="bastion-ask-note">Pins are grouped. Zoom in and they split.</p>}
        </aside>
      )}
    </>
  );
}

function groupHits(hits: AskHit[], zoom: number): Pin[] {
  if (zoom >= 11 || hits.length < 4) {
    return hits.map((h) => ({ ...h, x: 0, y: 0, count: 1, members: [h], showLabel: true }));
  }
  const span = Math.max(
    Math.max(...hits.map((h) => h.lng)) - Math.min(...hits.map((h) => h.lng)),
    Math.max(...hits.map((h) => h.lat)) - Math.min(...hits.map((h) => h.lat)),
  );
  if (span > 8) return hits.map((h) => ({ ...h, x: 0, y: 0, count: 1, members: [h], showLabel: true }));
  const lng = hits.reduce((s, h) => s + h.lng, 0) / hits.length;
  const lat = hits.reduce((s, h) => s + h.lat, 0) / hits.length;
  const first = hits[0]!;
  return [
    {
      ...first,
      id: "cluster",
      name: `${hits.length} places`,
      lng,
      lat,
      x: 0,
      y: 0,
      count: hits.length,
      members: hits,
      showLabel: true,
    },
  ];
}

export default AskMap;
