import type { GlobePov } from "@/lib/globe-navigation";

export type StreetViewState = {
  iso3: string;
  countryName: string;
  lat: number;
  lng: number;
};

export function readStreetViewFromUrl(): StreetViewState | null {
  if (typeof window === "undefined") return null;
  const p = new URLSearchParams(window.location.search);
  if (p.get("view") !== "streets") return null;
  const iso3 = (p.get("country") || "").toUpperCase();
  if (!iso3 || iso3.length !== 3) return null;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lon"));
  const name = p.get("name") || iso3;
  return {
    iso3,
    countryName: name,
    lat: Number.isFinite(lat) ? lat : 0,
    lng: Number.isFinite(lng) ? lng : 0,
  };
}

export function syncStreetViewToUrl(
  state: StreetViewState,
  mapCenter?: { lat: number; lng: number },
  mapZoom?: number
) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.set("view", "streets");
  url.searchParams.set("country", state.iso3);
  url.searchParams.set("name", state.countryName);
  const lat = mapCenter?.lat ?? state.lat;
  const lng = mapCenter?.lng ?? state.lng;
  url.searchParams.set("lat", lat.toFixed(4));
  url.searchParams.set("lon", lng.toFixed(4));
  if (mapZoom != null && Number.isFinite(mapZoom)) {
    url.searchParams.set("zoom", mapZoom.toFixed(2));
  }
  window.history.replaceState({}, "", url);
}

export function clearStreetViewUrl(pov?: GlobePov) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  url.searchParams.delete("view");
  url.searchParams.delete("country");
  url.searchParams.delete("name");
  if (pov) {
    url.searchParams.set("lat", pov.lat.toFixed(4));
    url.searchParams.set("lon", pov.lng.toFixed(4));
    const zoom = Math.log(2.85 / Math.max(pov.altitude, 0.12)) / Math.log(1.42);
    url.searchParams.set("zoom", zoom.toFixed(2));
  }
  window.history.replaceState({}, "", url);
}
