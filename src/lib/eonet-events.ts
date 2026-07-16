import type { EonetEvent } from "@/lib/nasa-earth";

/** Keep EONET for storms/wildfires; USGS owns earthquakes when that layer is on. */
export function eonetEventsWithoutEarthquakes(events: EonetEvent[]): EonetEvent[] {
  return events.filter((ev) => !/earthquake|seismic/i.test(ev.category));
}
