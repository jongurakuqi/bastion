"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Map as MapLibreMap, Popup, FilterSpecification } from "maplibre-gl";
import type { ChokepointId, ChokepointReading } from "@/lib/chokepoints";
import { CHOKEPOINT_DEFS } from "@/lib/chokepoints";
import type { VesselKind, VesselPosition } from "@/lib/marinetraffic";
import {
  CHOKEPOINT_DISPLAY,
  dailyCrossingCounts,
  dateRangeLabel,
  formatDayCol,
  formatUtcBadge,
  LEGEND_ITEMS,
  vesselsToGeoJson,
} from "@/lib/corridor-map-utils";
import { vesselKindLabel } from "@/lib/vessel-styles";

const DARK_STYLE = "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";

const ZOOM: Record<ChokepointId, number> = {
  hormuz: 8.4,
  malacca: 8.1,
  suez: 8.6,
  panama: 8.8,
  bab: 8.3,
};

type Props = {
  chokepointId: ChokepointId;
  onBack: () => void;
};

type FleetResponse = {
  all?: VesselPosition[];
  available?: boolean;
  provider?: string | null;
  reason?: string;
};

export default function ChokepointCorridorMap({ chokepointId, onBack }: Props) {
  const def = CHOKEPOINT_DEFS.find((c) => c.id === chokepointId)!;
  const display = CHOKEPOINT_DISPLAY[chokepointId];
  const mapHost = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);

  const [vessels, setVessels] = useState<VesselPosition[]>([]);
  const [aisAvailable, setAisAvailable] = useState(false);
  const [aisProvider, setAisProvider] = useState<string | null>(null);
  const [aisReason, setAisReason] = useState<string | undefined>();
  const [reading, setReading] = useState<ChokepointReading | null>(null);
  const [headline, setHeadline] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [timePhase, setTimePhase] = useState(1);
  const [playing, setPlaying] = useState(true);
  const [activeKinds, setActiveKinds] = useState<Set<VesselKind>>(
    () => new Set(["tanker", "cargo", "container", "lng", "other"])
  );
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const loadVessels = useCallback(() => {
    fetch(`/api/vessels?chokepoint=${chokepointId}`)
      .then((r) => r.json())
      .then((j: FleetResponse) => {
        setVessels(j.all ?? []);
        setAisAvailable(Boolean(j.available));
        setAisProvider(j.provider ?? null);
        setAisReason(j.reason);
      })
      .catch(() => {
        setVessels([]);
        setAisAvailable(false);
      });
  }, [chokepointId]);

  useEffect(() => {
    loadVessels();
    const id = setInterval(loadVessels, 60_000);
    return () => clearInterval(id);
  }, [loadVessels]);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/chokepoints/${chokepointId}`)
      .then((r) => r.json())
      .then((payload: { reading?: ChokepointReading }) => {
        if (!cancelled && payload.reading) {
          setReading(payload.reading);
          const h = payload.reading.detail.matchedHeadlines[0];
          if (h) setHeadline(h);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [chokepointId]);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setTimePhase((p) => {
        const next = p + 0.008;
        return next > 1 ? 0 : next;
      });
    }, 80);
    return () => clearInterval(id);
  }, [playing]);

  const daily = useMemo(
    () =>
      dailyCrossingCounts(
        vessels.length,
        reading?.detail.vessels.available
          ? reading.detail.trafficBaselineMean * 8
          : def.vesselBaseline.mean
      ),
    [vessels.length, reading, def.vesselBaseline.mean]
  );

  const geo = useMemo(
    () => vesselsToGeoJson(vessels, activeKinds, timePhase),
    [vessels, activeKinds, timePhase]
  );

  const kindFilter = useMemo((): FilterSpecification => {
    const kinds = [...activeKinds];
    if (kinds.length === 0) return ["==", ["get", "kind"], ""] as FilterSpecification;
    return ["in", ["get", "kind"], ["literal", kinds]] as FilterSpecification;
  }, [activeKinds]);

  // Init MapLibre
  useEffect(() => {
    if (!mapHost.current) return;
    let cancelled = false;

    import("maplibre-gl").then((maplibregl) => {
      if (cancelled || !mapHost.current) return;

      mapRef.current?.remove();
      const map = new maplibregl.Map({
        container: mapHost.current,
        style: DARK_STYLE,
        center: [def.lng, def.lat],
        zoom: ZOOM[chokepointId],
        pitch: 0,
        bearing: 0,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
      map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");

      map.on("load", () => {
        map.addSource("vessel-trails", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addSource("vessel-ships", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });
        map.addSource("vessel-focus", {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
        });

        map.addLayer({
          id: "vessel-trails-glow",
          type: "line",
          source: "vessel-trails",
          paint: {
            "line-color": ["get", "color"],
            "line-width": 4,
            "line-opacity": 0.15,
            "line-blur": 3,
          },
        });

        map.addLayer({
          id: "vessel-trails",
          type: "line",
          source: "vessel-trails",
          paint: {
            "line-color": ["get", "color"],
            "line-width": 1.8,
            "line-opacity": 0.72,
          },
        });

        map.addLayer({
          id: "vessel-focus-ring",
          type: "circle",
          source: "vessel-focus",
          paint: {
            "circle-radius": 22,
            "circle-color": "transparent",
            "circle-stroke-color": "#ef4444",
            "circle-stroke-width": 2,
            "circle-opacity": 0.9,
          },
        });

        map.addLayer({
          id: "vessel-ships",
          type: "circle",
          source: "vessel-ships",
          paint: {
            "circle-radius": 5,
            "circle-color": ["get", "color"],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 1,
            "circle-opacity": 0.95,
          },
        });

        map.on("mouseenter", "vessel-ships", () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", "vessel-ships", () => {
          map.getCanvas().style.cursor = "";
        });

        map.on("click", "vessel-ships", (e) => {
          const f = e.features?.[0];
          if (!f) return;
          const props = f.properties as Record<string, string | number>;
          const id = String(props.id);
          setPinnedId((prev) => (prev === id ? null : id));

          popupRef.current?.remove();
          popupRef.current = new maplibregl.Popup({ closeButton: true, offset: 12 })
            .setLngLat(e.lngLat)
            .setHTML(
              `<div style="font-family:system-ui,sans-serif;padding:4px 2px">
                <div style="font-weight:700;color:${props.color};font-size:12px">${vesselKindLabel(String(props.kind) as VesselKind)}</div>
                <div style="font-size:11px;margin-top:4px;color:#111">${props.name}</div>
                <div style="font-size:10px;color:#555;margin-top:2px">MMSI ${props.mmsi} · ${props.speedKn ?? "—"} kn</div>
              </div>`
            )
            .addTo(map);
        });

        setMapReady(true);
      });

      mapRef.current = map;
    });

    return () => {
      cancelled = true;
      popupRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, [chokepointId, def.lat, def.lng]);

  // Update GeoJSON sources
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const trailsSrc = map.getSource("vessel-trails") as import("maplibre-gl").GeoJSONSource | undefined;
    const shipsSrc = map.getSource("vessel-ships") as import("maplibre-gl").GeoJSONSource | undefined;
    const focusSrc = map.getSource("vessel-focus") as import("maplibre-gl").GeoJSONSource | undefined;

    trailsSrc?.setData(geo.trails as never);
    shipsSrc?.setData(geo.ships as never);

    if (pinnedId && focusSrc) {
      const ship = geo.ships.features.find((f) => f.properties?.id === pinnedId);
      focusSrc.setData(
        ship ? ({ type: "FeatureCollection", features: [ship] } as never) : ({ type: "FeatureCollection", features: [] } as never)
      );
    } else {
      focusSrc?.setData({ type: "FeatureCollection", features: [] } as never);
    }

    if (map.getLayer("vessel-trails")) {
      map.setFilter("vessel-trails", kindFilter);
      map.setFilter("vessel-trails-glow", kindFilter);
      map.setFilter("vessel-ships", kindFilter);
    }
  }, [geo, mapReady, kindFilter, pinnedId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !map.getLayer("vessel-ships")) return;
    map.setPaintProperty("vessel-ships", "circle-radius", [
      "case",
      ["==", ["get", "id"], pinnedId ?? ""],
      8,
      5,
    ]);
  }, [pinnedId, mapReady]);

  const toggleKind = (k: VesselKind) => {
    setActiveKinds((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next.size === 0 ? new Set([k]) : next;
    });
  };

  const counts = useMemo(() => {
    const m: Record<VesselKind, number> = { tanker: 0, cargo: 0, container: 0, lng: 0, other: 0 };
    for (const v of vessels) m[v.kind]++;
    return m;
  }, [vessels]);

  return (
    <div className="corridor-kpler fixed inset-0 z-[48] flex flex-col bg-[#141414]">
      <div className="corridor-kpler-top relative z-20 shrink-0 px-5 pb-2 pt-4 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 bg-[#ef4444]" aria-hidden />
              <span className="font-sans text-[10px] tracking-[0.2em] text-[#d4d4d4]">
                Flashpoint: Markets in Motion
              </span>
            </div>
            <h1 className="font-sans text-2xl font-bold tracking-tight text-white md:text-[2.35rem]">
              {display.title}
            </h1>
            <p className="mt-1 font-sans text-sm text-[#f97316] md:text-base">
              Vessel Crossings{" "}
              <span className="text-[#fb923c]">{dateRangeLabel(daily)}</span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {headline && (
              <div className="max-w-[260px] rounded-full border border-white/25 bg-white/5 px-4 py-2 text-right font-sans text-[11px] leading-snug text-white/90">
                {headline.length > 80 ? `${headline.slice(0, 80)}…` : headline}
              </div>
            )}
            <button
              type="button"
              onClick={onBack}
              className="rounded-full border border-white/20 px-3 py-1 font-mono text-[10px] text-white/70 transition hover:border-white/50 hover:text-white"
            >
              ← Globe
            </button>
          </div>
        </div>

        <div
          className={`mt-3 inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[10px] ${
            aisAvailable && vessels.length > 0
              ? "bg-emerald-500/15 text-emerald-300"
              : "bg-amber-500/15 text-amber-200"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${aisAvailable && vessels.length > 0 ? "bg-emerald-400" : "bg-amber-400"}`}
          />
          {aisProvider ?? "AIS"} ·{" "}
          {vessels.length > 0
            ? `${vessels.length} ships in corridor`
            : aisReason ?? "Add VESSELFINDER_USERKEY or MARINETRAFFIC_API_KEY to .env.local"}
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        <div ref={mapHost} className="absolute inset-0" />

        <div className="corridor-kpler-legend pointer-events-auto absolute left-4 top-4 z-10 md:left-6">
          <ul className="space-y-2">
            {LEGEND_ITEMS.map(({ kind, label, color }) => {
              const on = activeKinds.has(kind);
              return (
                <li key={kind}>
                  <button
                    type="button"
                    onClick={() => toggleKind(kind)}
                    className={`flex w-full min-w-[180px] items-center gap-2 rounded px-1 py-0.5 text-left transition ${on ? "opacity-100" : "opacity-30"}`}
                  >
                    <Chevron color={color} />
                    <span className="font-sans text-[11px] text-white">{label}</span>
                    <span className="ml-auto font-mono text-[10px] text-white/40">{counts[kind]}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="pointer-events-auto absolute bottom-6 left-1/2 z-10 w-[min(440px,92vw)] -translate-x-1/2">
          <div className="mb-2 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="corridor-zoom-btn px-3 text-[10px]"
            >
              {playing ? "Pause" : "Play"}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(timePhase * 100)}
              onChange={(e) => {
                setPlaying(false);
                setTimePhase(Number(e.target.value) / 100);
              }}
              className="corridor-time-slider flex-1"
              aria-label="Scrub vessel positions along AIS course"
            />
          </div>
          <div className="corridor-time-badge mx-auto w-fit rounded-full border border-white/30 bg-black/75 px-5 py-2 font-mono text-xs text-white">
            {formatUtcBadge(now)}
          </div>
        </div>
      </div>

      <footer className="corridor-kpler-footer shrink-0 border-t border-[#7f1d1d] bg-[#1a1a1a] px-4 py-3 md:px-8">
        <div className="mb-2 font-mono text-[11px] font-bold tracking-[0.25em] text-[#ef4444]">
          VESSEL CROSSINGS
        </div>
        <div className="grid grid-cols-5 gap-1 md:gap-2">
          {daily.map((day, i) => {
            const col = formatDayCol(day.date);
            const sel = selectedDay === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelectedDay(sel ? null : i)}
                className={`rounded border px-2 py-2 text-center transition ${
                  sel ? "border-[#ef4444] bg-[#ef4444]/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"
                }`}
              >
                <div className="font-sans text-[10px] text-white/70">{col.line1}</div>
                <div className="font-sans text-[10px] text-white/50">{col.line2}</div>
                <div className="mt-1 font-sans text-2xl font-bold text-white md:text-3xl">{day.count}</div>
              </button>
            );
          })}
        </div>
        <section
          className="mt-2 rounded border border-dashed border-white/15 px-3 py-2"
          data-chokepoint-news-slot={chokepointId}
        >
          <span className="font-mono text-[9px] tracking-wider text-[#f97316]">
            {display.title.toUpperCase()} · CORRIDOR NEWS FEED
          </span>
        </section>
      </footer>
    </div>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden className="shrink-0">
      <path d="M2 7 L10 3 L10 11 Z" fill={color} />
    </svg>
  );
}
