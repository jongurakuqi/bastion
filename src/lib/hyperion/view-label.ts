/** Breadcrumb labels for the Hyperion search field, matching the design zoom bands. */

export function hyperionZoomBand(zoom: number, globe: boolean): string {
  if (globe || zoom < 3) return "Globe";
  if (zoom < 5) return "Overview";
  if (zoom < 7) return "Country zoom";
  if (zoom < 9) return "Region zoom";
  if (zoom < 11) return "City zoom";
  if (zoom < 13) return "Basin zoom";
  return "Berth zoom";
}

export function hyperionCrumb(placeName: string | null, zoom: number, globe: boolean): string {
  return `Hyperion / ${placeName ?? "World"} / ${hyperionZoomBand(zoom, globe)}`;
}
