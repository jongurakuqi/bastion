/** Optical providers available to the server. Disabled slots stay listed and unreachable. */

import type { OpticalProvider } from "../../lib/optical/provider";
import { vantorOpenDataAllowed } from "../../lib/optical/licence";

import { gibsOpticalProvider } from "./gibs-provider";
import { sentinelOpticalProvider } from "./sentinel-provider";
import { vantorProviderVisible } from "./vantor";

const naipProvider: OpticalProvider = {
  id: "naip",
  resolutionM: 1,
  coverage: "us",
  licence: "NAIP licence and years are not verified. Layer stays off.",
  enabled: false,
  getTiles() {
    return null;
  },
  async getAcquisitionDate() {
    return null;
  },
};

const licensedProvider: OpticalProvider = {
  id: "licensed",
  resolutionM: 0.3,
  coverage: "licensed",
  licence: "Licensed slot. Empty until a contract exists.",
  enabled: false,
  getTiles() {
    return null;
  },
  async getAcquisitionDate() {
    return null;
  },
};

const vantorProvider: OpticalProvider = {
  id: "vantor-open-data",
  resolutionM: 0.3,
  coverage: "event",
  licence: "CC BY-NC 4.0. Non-commercial only.",
  enabled: false,
  getTiles() {
    return null;
  },
  async getAcquisitionDate() {
    return null;
  },
};

export function opticalProviders(env: NodeJS.ProcessEnv = process.env): OpticalProvider[] {
  const providers = [gibsOpticalProvider, sentinelOpticalProvider, naipProvider, licensedProvider];
  if (vantorOpenDataAllowed(env) && vantorProviderVisible(env)) providers.push(vantorProvider);
  return providers;
}

export function opticalProvider(id: string, env: NodeJS.ProcessEnv = process.env): OpticalProvider | null {
  return opticalProviders(env).find((provider) => provider.id === id) ?? null;
}
