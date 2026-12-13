/**
 * H3 cells. Hierarchical and approximately equal-area.
 * Twelve pentagons at every resolution are smaller than the hexes.
 * Callers multiply by the cell's own area so the integral does not assume equal area.
 * This module only indexes points. It does not walk every child of a base cell.
 */

import { cellArea, cellToParent, isPentagon, latLngToCell } from "h3-js";

export function cellAt(lat: number, lng: number, resolution: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90) return null;
  const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
  try {
    return latLngToCell(lat, wrapped, resolution);
  } catch {
    /* H3 rejects a coordinate it cannot index. The caller counts it as unplaced. */
    return null;
  }
}

export function areaM2(id: string): number {
  return cellArea(id, "m2");
}

/** Parent at `resolution`, which must be coarser than the child's resolution. */
export function parentOf(id: string, resolution: number): string {
  return cellToParent(id, resolution);
}

export function cellIsPentagon(id: string): boolean {
  return isPentagon(id);
}
