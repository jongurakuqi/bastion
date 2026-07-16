import type { EonetEvent } from "@/lib/nasa-earth";
import type { CycloneSystem, CycloneTrackPoint } from "@/lib/climate/types";
import { buildConeRing } from "@/lib/climate/mock-data";

const STORM_CATEGORIES = /severe|storm|cyclone|hurricane|typhoon/i;

type EonetGeom = {
  type?: string;
  coordinates?: number[] | number[][] | number[][][];
  date?: string;
};

type EonetEventFull = EonetEvent & {
  geometry?: EonetGeom[];
};

export function cyclonesFromEonetEvents(events: EonetEvent[]): CycloneSystem[] {
  const out: CycloneSystem[] = [];
  for (const ev of events as EonetEventFull[]) {
    if (!STORM_CATEGORIES.test(ev.category) && !STORM_CATEGORIES.test(ev.title)) {
      continue;
    }
    const track = extractTrack(ev.geometry ?? []);
    if (track.length < 2) continue;
    out.push({
      id: `eonet-${ev.id}`,
      name: ev.title,
      source: "eonet",
      track,
      coneRing: buildConeRing(track, 5, track.length - 1),
    });
    if (out.length >= 3) break;
  }
  return out;
}

function extractTrack(geometry: EonetGeom[]): CycloneTrackPoint[] {
  const coords: { lat: number; lng: number; ms: number }[] = [];
  for (const g of geometry) {
    if (g.type === "Point" && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
      const [lng, lat] = g.coordinates as number[];
      coords.push({
        lat,
        lng,
        ms: g.date ? Date.parse(g.date) : 0,
      });
    }
    if (g.type === "LineString" && Array.isArray(g.coordinates)) {
      for (const pair of g.coordinates as number[][]) {
        if (pair.length < 2) continue;
        coords.push({
          lng: pair[0],
          lat: pair[1],
          ms: g.date ? Date.parse(g.date) : 0,
        });
      }
    }
  }
  if (coords.length < 2) return [];
  coords.sort((a, b) => a.ms - b.ms);
  const min = coords[0].ms;
  const max = coords[coords.length - 1].ms || min + 1;
  return coords.map((c) => ({
    lat: c.lat,
    lng: c.lng,
    t: max > min ? (c.ms - min) / (max - min) : 0,
  }));
}
