/** Licence gate for optical imagery. Vantor Open Data stays closed unless the non-commercial flag is set. */

export type LicenceMode = "commercial" | "noncommercial";

export function licenceMode(env: NodeJS.ProcessEnv = process.env): LicenceMode {
  return env.LICENCE_MODE === "noncommercial" ? "noncommercial" : "commercial";
}

export function vantorOpenDataAllowed(env: NodeJS.ProcessEnv = process.env): boolean {
  return licenceMode(env) === "noncommercial";
}

export function assertVantorOpenDataClosed(env: NodeJS.ProcessEnv = process.env): void {
  if (!vantorOpenDataAllowed(env)) {
    throw new Error("Vantor Open Data is closed unless LICENCE_MODE=noncommercial.");
  }
}
