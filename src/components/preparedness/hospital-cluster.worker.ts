/**
 * Worker: fetches the hospital sample and builds the zoom-level cluster hierarchy.
 * Nothing here touches the main thread; it posts back typed arrays it no longer owns.
 */

import {
  buildClusterIndex,
  indexBuffers,
  type ClusterPoint,
} from "@/lib/preparedness/hospital-cluster";

type Scope = {
  onmessage: ((e: MessageEvent<{ url: string }>) => void) | null;
  postMessage(message: unknown, transfer: Transferable[]): void;
};
const scope = self as unknown as Scope;

scope.onmessage = async (event) => {
  try {
    const res = await fetch(event.data.url);
    const json = (await res.json()) as {
      features: {
        geometry: { coordinates: [number, number] };
        properties: { id?: string; name?: string; city?: string; beds?: number };
      }[];
    };
    const points: ClusterPoint[] = json.features.map((f, i) => ({
      id: String(f.properties.id ?? `h${i}`),
      name: String(f.properties.name ?? "Hospital"),
      city: String(f.properties.city ?? ""),
      beds: Number(f.properties.beds ?? 0),
      lng: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
    }));
    const index = buildClusterIndex(points);
    scope.postMessage({ type: "ready", index }, indexBuffers(index));
  } catch (err) {
    scope.postMessage({ type: "error", message: String(err) }, []);
  }
};
