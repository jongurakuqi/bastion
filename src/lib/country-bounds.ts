import { iso3OfFeature, type CountryFeature } from "@/lib/country-labels";

export type LngLatBounds = [[number, number], [number, number]];

export function featureByIso3(
  features: CountryFeature[],
  iso3: string
): CountryFeature | undefined {
  const key = iso3.toUpperCase();
  return features.find((f) => iso3OfFeature(f) === key);
}

/** Axis-aligned bbox [[west, south], [east, north]] from GeoJSON geometry. */
export function bboxOfFeature(feat: CountryFeature): LngLatBounds {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const walk = (arr: unknown): void => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === "number" && typeof arr[1] === "number") {
      const lng = arr[0] as number;
      const lat = arr[1] as number;
      if (lng < minLng) minLng = lng;
      if (lat < minLat) minLat = lat;
      if (lng > maxLng) maxLng = lng;
      if (lat > maxLat) maxLat = lat;
      return;
    }
    for (const child of arr) walk(child);
  };

  walk(feat?.geometry?.coordinates);
  if (!Number.isFinite(minLng)) {
    return [
      [-10, -10],
      [10, 10],
    ];
  }
  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

/** Padding in degrees so small states remain usable. */
export function paddedBounds(bounds: LngLatBounds, iso3: string): LngLatBounds {
  const [[w, s], [e, n]] = bounds;
  const spanLng = Math.max(e - w, 0.5);
  const spanLat = Math.max(n - s, 0.5);
  const padLng = spanLng * 0.08;
  const padLat = spanLat * 0.08;
  const tiny = ["SGP", "MCO", "LUX", "BHR", "MLT", "BRN", "AND", "SMR", "VAT"];
  const boost = tiny.includes(iso3.toUpperCase()) ? 0.35 : 0;
  return [
    [w - padLng - boost, s - padLat - boost],
    [e + padLng + boost, n + padLat + boost],
  ];
}
