"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import { bboxOfFeature, featureByIso3, paddedBounds } from "@/lib/country-bounds";
import { loadCountryFeatures } from "@/lib/globe-geo-client";
import {
  attachDayNightLayers,
  refreshDayNightData,
  setDayNightVisible,
} from "@/lib/map-day-night-layers";
import { OSIRIS_MAP } from "@/lib/osiris-map-config";
import { syncStreetViewToUrl } from "@/lib/street-view-url";

export type CountryStreetsTarget = {
  iso3: string;
  countryName: string;
  lat: number;
  lng: number;
};

type Props = {
  target: CountryStreetsTarget;
  onBack: () => void;
  showDayNight?: boolean;
};

function readMapZoomFromUrl(): number | null {
  if (typeof window === "undefined") return null;
  const z = Number(new URLSearchParams(window.location.search).get("zoom"));
  return Number.isFinite(z) ? z : null;
}

export default function CountryStreetsView({ target, onBack, showDayNight = true }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const urlTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const syncUrl = useCallback(
    (map: MapLibreMap) => {
      const c = map.getCenter();
      syncStreetViewToUrl(target, { lat: c.lat, lng: c.lng }, map.getZoom());
    },
    [target]
  );

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    setLoadError(null);
    setReady(false);

    (async () => {
      const maplibregl = (await import("maplibre-gl")).default;
      await import("maplibre-gl/dist/maplibre-gl.css");
      if (cancelled || !hostRef.current) return;

      const features = await loadCountryFeatures();
      const feat = featureByIso3(features, target.iso3);
      if (!feat) {
        setLoadError(`No boundary data for ${target.iso3}`);
        return;
      }

      const bounds = paddedBounds(bboxOfFeature(feat), target.iso3);
      const initialZoom = readMapZoomFromUrl();
      const map = new maplibregl.Map({
        container: host,
        style: OSIRIS_MAP.darkStyle,
        center: [target.lng, target.lat],
        zoom: initialZoom ?? 5,
        minZoom: OSIRIS_MAP.minZoom,
        maxZoom: OSIRIS_MAP.maxZoom,
        attributionControl: false,
      });

      mapRef.current = map;
      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "bottom-right");

      const attachCountry = () => {
        if (!map.getSource("country-focus")) {
          map.addSource("country-focus", {
            type: "geojson",
            data: feat,
          });
          map.addLayer({
            id: "country-focus-fill",
            type: "fill",
            source: "country-focus",
            paint: {
              "fill-color": "#5eead4",
              "fill-opacity": 0.06,
            },
          });
          map.addLayer({
            id: "country-focus-outline",
            type: "line",
            source: "country-focus",
            paint: {
              "line-color": "rgba(94,234,212,0.55)",
              "line-width": 2,
            },
          });
        } else {
          (map.getSource("country-focus") as GeoJSONSource).setData(feat);
        }

        map.fitBounds(bounds, {
          padding: { top: 100, bottom: 48, left: 48, right: 340 },
          maxZoom: 10,
          duration: 0,
        });

        if (initialZoom != null && initialZoom > 10) {
          map.setZoom(initialZoom);
        }

        attachDayNightLayers(map);
        setDayNightVisible(map, showDayNight);
        if (showDayNight) refreshDayNightData(map);

        syncUrl(map);
        setReady(true);
      };

      map.on("load", attachCountry);
      map.on("style.load", attachCountry);

      map.on("moveend", () => {
        if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
        urlTimerRef.current = setTimeout(() => syncUrl(map), 350);
        if (map.getZoom() < 4.2) {
          onBack();
        }
      });

      map.once("load", () => {
        if (!cancelled) syncStreetViewToUrl(target, { lat: target.lat, lng: target.lng }, map.getZoom());
      });
    })().catch(() => {
      if (!cancelled) setLoadError("Map failed to load");
    });

    return () => {
      cancelled = true;
      if (urlTimerRef.current) clearTimeout(urlTimerRef.current);
      mapRef.current?.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, [target.iso3, target.lat, target.lng, target.countryName, onBack, syncUrl, showDayNight]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    setDayNightVisible(map, showDayNight);
    if (!showDayNight) return;
    refreshDayNightData(map);
    const id = setInterval(() => refreshDayNightData(map), 30_000);
    return () => clearInterval(id);
  }, [ready, showDayNight]);

  return (
    <div
      className="country-streets-view absolute inset-0 z-[25] flex flex-col"
      style={{ paddingTop: "var(--console-chrome-h, 140px)" }}
    >
      <header className="country-streets-bar pointer-events-auto flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[rgba(5,8,14,0.92)] px-4 py-2.5 backdrop-blur-md">
        <div className="min-w-0">
          <p className="hud-label">Streets & places</p>
          <h2 className="glow-text flex items-center gap-2 truncate font-mono text-sm font-semibold text-[var(--accent)] md:text-base">
            <span>{target.countryName}</span>
            <span className="text-[var(--accent-dim)]">{target.iso3}</span>
          </h2>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="shrink-0 rounded border border-[var(--border)] px-3 py-1.5 font-mono text-[10px] tracking-wider text-[var(--accent)] transition-colors hover:border-[var(--border-strong)]"
        >
          ← Back to globe
        </button>
      </header>

      <div
        ref={hostRef}
        className="country-streets-map min-h-0 flex-1 touch-none"
        onWheel={(e) => e.stopPropagation()}
      />

      {!ready && !loadError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[rgba(2,4,8,0.5)]">
          <span className="hud-label animate-pulse">Loading streets…</span>
        </div>
      )}
      {loadError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rounded border border-[var(--danger)]/40 bg-[var(--panel)] px-4 py-2 text-sm text-[var(--danger)]">
            {loadError}
          </span>
        </div>
      )}

      <footer className="pointer-events-none absolute bottom-4 left-4 z-10 max-w-md rounded border border-[var(--border)] bg-[rgba(5,8,14,0.88)] px-3 py-2 backdrop-blur-sm">
        <p className="hud-label text-[9px] leading-relaxed text-[var(--accent-dim)]">
          Scroll to zoom · drag to pan · z12+ shows roads & place names · zoom out to return to globe
        </p>
      </footer>
    </div>
  );
}
