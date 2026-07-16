// NASA Earth observation feeds for the live globe:
// - GIBS WMS textures (Blue Marble + VIIRS city lights)
// - EPIC natural-color full-disk metadata (DSCOVR)
// - EONET open natural events (wildfires, storms, volcanoes, …)

import { unstable_cache } from "next/cache";

export type EpicImage = {
  date: string;
  caption: string;
  imageUrl: string;
  thumbnailUrl: string;
};

export type EonetEvent = {
  id: string;
  title: string;
  category: string;
  lat: number;
  lng: number;
  date: string | null;
};

export type NasaEarthSnapshot = {
  epic: EpicImage | null;
  events: EonetEvent[];
  textures: {
    blueMarble: string;
    cityLights: string;
  };
  generatedAt: string;
};

/** NASA GIBS Blue Marble — high-res daytime Earth texture (keyless WMS). */
export const GIBS_BLUE_MARBLE =
  "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/?service=Wms&version=1.1.1&request=GetMap&layers=BlueMarble_NextGeneration&width=4096&height=2048&bbox=-180,-90,180,90&srs=EPSG:4326&format=image/jpeg&TIME=default";

/** Lighter texture for react-globe (faster first paint). */
export const GIBS_BLUE_MARBLE_GLOBE =
  "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/?service=Wms&version=1.1.1&request=GetMap&layers=BlueMarble_NextGeneration&width=2048&height=1024&bbox=-180,-90,180,90&srs=EPSG:4326&format=image/jpeg&TIME=default";

/** NASA GIBS VIIRS city lights — emissive night-lights overlay (keyless WMS). */
export const GIBS_CITY_LIGHTS =
  "https://gibs.earthdata.nasa.gov/wms/epsg4326/best/?service=Wms&version=1.1.1&request=GetMap&layers=VIIRS_CityLights_2012&width=4096&height=2048&bbox=-180,-90,180,90&srs=EPSG:4326&format=image/jpeg&TIME=default";

function nasaKey(): string {
  return process.env.NASA_API_KEY?.trim() || "DEMO_KEY";
}

type EpicRaw = {
  date?: string;
  caption?: string;
  image?: string;
};

async function fetchEpic(): Promise<EpicImage | null> {
  const key = nasaKey();
  const res = await fetch(`https://api.nasa.gov/EPIC/api/natural?api_key=${key}`, {
    next: { revalidate: 3600 },
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as EpicRaw[];
  const latest = rows?.[0];
  if (!latest?.date || !latest.image) return null;
  const base = `https://api.nasa.gov/EPIC/archive/natural/${latest.date}`;
  return {
    date: latest.date,
    caption: latest.caption || "Earth from DSCOVR EPIC",
    imageUrl: `${base}/png/${latest.image}.png?api_key=${key}`,
    thumbnailUrl: `${base}/thumb/${latest.image}.jpg?api_key=${key}`,
  };
}

type EonetGeometry = {
  type?: string;
  coordinates?: number[];
  date?: string;
};

type EonetRaw = {
  id?: string;
  title?: string;
  categories?: { id?: string; title?: string }[];
  geometry?: EonetGeometry[];
};

async function fetchEonetEvents(max = 12): Promise<EonetEvent[]> {
  const res = await fetch(
    "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=24",
    { next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000) }
  );
  if (!res.ok) return [];
  const json = (await res.json()) as { events?: EonetRaw[] };
  const out: EonetEvent[] = [];
  for (const ev of json.events ?? []) {
    const geom = ev.geometry?.find((g) => g.type === "Point" && g.coordinates?.length === 2);
    if (!geom?.coordinates || !ev.id) continue;
    const [lng, lat] = geom.coordinates;
    out.push({
      id: ev.id,
      title: ev.title || ev.id,
      category: ev.categories?.[0]?.title || ev.categories?.[0]?.id || "Event",
      lat,
      lng,
      date: geom.date ?? null,
    });
    if (out.length >= max) break;
  }
  return out;
}

export async function getNasaEarthSnapshot(): Promise<NasaEarthSnapshot> {
  const hasEpicKey = Boolean(process.env.NASA_API_KEY?.trim());
  const [epic, events] = await Promise.all([
    hasEpicKey ? fetchEpic() : Promise.resolve(null),
    fetchEonetEvents(),
  ]);
  return {
    epic,
    events,
    textures: {
      blueMarble: GIBS_BLUE_MARBLE_GLOBE,
      cityLights: GIBS_CITY_LIGHTS,
    },
    generatedAt: new Date().toISOString(),
  };
}

const getCachedNasaEarthSnapshot = unstable_cache(
  getNasaEarthSnapshot,
  ["nasa-earth-v1"],
  { revalidate: 3600 }
);

/** Server-side cached NASA bundle (GIBS + EPIC + EONET). */
export async function getNasaEarthForConsole(): Promise<NasaEarthSnapshot> {
  return getCachedNasaEarthSnapshot();
}
