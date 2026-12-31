/** Vantor Open Data fetch. Closed unless LICENCE_MODE=noncommercial. Phase A does not download tiles. */

import { assertVantorOpenDataClosed, vantorOpenDataAllowed } from "../../lib/optical/licence";

export function vantorProviderVisible(env: NodeJS.ProcessEnv = process.env): boolean {
  return vantorOpenDataAllowed(env);
}

export async function fetchVantorOpenDataTile(env: NodeJS.ProcessEnv = process.env): Promise<never> {
  assertVantorOpenDataClosed(env);
  throw new Error("Vantor Open Data is gated and not wired.");
}
