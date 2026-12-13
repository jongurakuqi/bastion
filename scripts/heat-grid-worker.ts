import { parentPort } from "node:worker_threads";

import { onHeatMessage, type HeatRequest } from "../src/lib/heat/aggregate.ts";

parentPort?.on("message", (message: HeatRequest) => {
  parentPort?.postMessage(onHeatMessage(message));
});
