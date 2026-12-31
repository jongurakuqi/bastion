/** Earth Search lookup for one Sentinel-2 L2A visual scene. */

import { shiftDate } from "../../lib/gibs/dates";

import { assertAllowedOpticalUrl } from "./allow";

export const EARTH_SEARCH_URL = "https://earth-search.aws.element84.com/v1/search";

export type SentinelScene = {
  id: string;
  date: string;
  cloudCover: number;
  visualHref: string;
  epsg: number;
  bbox: [number, number, number, number];
};

type StacFeature = {
  id?: string;
  bbox?: number[];
  properties?: {
    datetime?: string;
    "eo:cloud_cover"?: number;
    "proj:epsg"?: number;
  };
  assets?: { visual?: { href?: string } };
};

export async function searchSentinelScene(input: {
  date: string;
  west: number;
  south: number;
  east: number;
  north: number;
}): Promise<SentinelScene | null> {
  const start = shiftDate(input.date, -5);
  const lon = (input.west + input.east) / 2;
  const lat = (input.south + input.north) / 2;
  const body = {
    collections: ["sentinel-2-l2a"],
    intersects: { type: "Point", coordinates: [lon, lat] },
    datetime: `${start}T00:00:00Z/${input.date}T23:59:59Z`,
    limit: 12,
  };
  assertAllowedOpticalUrl(EARTH_SEARCH_URL);
  const response = await fetch(EARTH_SEARCH_URL, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/geo+json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Earth Search HTTP ${response.status}`);
  const json = (await response.json()) as { features?: StacFeature[] };
  const scenes = (json.features ?? [])
    .map(readScene)
    .filter((scene): scene is SentinelScene => scene != null)
    .filter((scene) => lon >= scene.bbox[0] && lon <= scene.bbox[2] && lat >= scene.bbox[1] && lat <= scene.bbox[3])
    .sort((a, b) => a.cloudCover - b.cloudCover || b.date.localeCompare(a.date));
  return scenes[0] ?? null;
}

function readScene(feature: StacFeature): SentinelScene | null {
  const href = feature.assets?.visual?.href;
  const datetime = feature.properties?.datetime;
  const epsg = feature.properties?.["proj:epsg"];
  const bbox = feature.bbox;
  if (!feature.id || !href || !datetime || !epsg || !bbox || bbox.length < 4) return null;
  assertAllowedOpticalUrl(href);
  return {
    id: feature.id,
    date: datetime.slice(0, 10),
    cloudCover: feature.properties?.["eo:cloud_cover"] ?? 100,
    visualHref: href,
    epsg,
    bbox: [bbox[0]!, bbox[1]!, bbox[2]!, bbox[3]!],
  };
}
