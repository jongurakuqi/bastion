/**
 * Pick the starting chips from the capabilities layer list.
 * A family match is required. The chosen identifier is whichever matching daily
 * layer has the newest picture, so a stale family member is not preferred by name.
 */

import type { GibsLayer } from "./wmts";

export type GibsRole = "modis" | "viirs" | "blue-marble";

export const ROLE_LABEL: Record<GibsRole, string> = {
  modis: "MODIS daily",
  viirs: "VIIRS daily",
  "blue-marble": "Blue Marble",
};

function isGranule(layer: GibsLayer): boolean {
  return /granule/i.test(layer.id) || /granule/i.test(layer.title);
}

function isTrueColour(layer: GibsLayer): boolean {
  return /true[ _-]?colou?r/i.test(layer.id) || /true[ _-]?colou?r/i.test(layer.title);
}

export function familyLayers(layers: readonly GibsLayer[], role: GibsRole): GibsLayer[] {
  if (role === "blue-marble") {
    return layers.filter((layer) => /^BlueMarble_/i.test(layer.id) && !layer.hasTime);
  }
  const family = role === "modis" ? /MODIS/i : /VIIRS/i;
  return layers.filter((layer) => family.test(layer.id) && layer.hasTime && isTrueColour(layer) && !isGranule(layer));
}

export function preferBlueMarble(layers: readonly GibsLayer[]): GibsLayer | null {
  const family = familyLayers(layers, "blue-marble");
  return (
    family.find((layer) => layer.id === "BlueMarble_NextGeneration") ??
    family.find((layer) => /Bathymetry/i.test(layer.id)) ??
    family[0] ??
    null
  );
}
