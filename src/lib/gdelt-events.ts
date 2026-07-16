export type GdeltEvent = {
  id: string;
  lat: number;
  lng: number;
  name: string;
  url: string;
  type: "unrest" | "conflict" | "political";
};

export function gdeltEventsToGeoJson(events: GdeltEvent[]): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: events.map((e) => ({
      type: "Feature",
      id: e.id,
      properties: {
        title: e.name.slice(0, 80),
        type: e.type,
        url: e.url,
        color:
          e.type === "conflict"
            ? "#f87171"
            : e.type === "unrest"
              ? "#fbbf24"
              : "#fb923c",
      },
      geometry: {
        type: "Point",
        coordinates: [e.lng, e.lat],
      },
    })),
  };
}
