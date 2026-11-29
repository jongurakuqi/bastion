/**
 * Worker: fetches the 1:110m country polygons and builds the globe's land dots.
 * Posts back a typed array it no longer owns.
 */

import { type GeoFeature, landDots } from "./globe";

type Scope = {
  onmessage: ((e: MessageEvent<{ url: string; stepDeg: number }>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};
const scope = self as unknown as Scope;

scope.onmessage = async (event) => {
  try {
    const res = await fetch(event.data.url);
    const geo = (await res.json()) as { features: GeoFeature[] };
    const dots = landDots(geo.features, event.data.stepDeg);
    scope.postMessage({ ok: true, dots }, [dots.buffer]);
  } catch (err) {
    scope.postMessage({ ok: false, error: String(err) });
  }
};
