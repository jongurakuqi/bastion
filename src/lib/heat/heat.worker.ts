/**
 * Browser worker for the heat grid. The map does not mount this in phase 1.
 * Aggregation stays off the main thread. Drawing stays out of this file.
 */

import { onHeatMessage, type HeatRequest } from "./aggregate";

self.onmessage = (event: MessageEvent<HeatRequest>) => {
  self.postMessage(onHeatMessage(event.data));
};
