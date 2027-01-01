"use client";

import { memo, useEffect, useMemo, useRef, useState } from "react";

import { dailyAgeBadge } from "@/lib/gibs/age";
import { shiftDate, utcToday } from "@/lib/gibs/dates";
import { detectionLabelBox, placeLabels, type MapLabel } from "@/lib/satellite/labels";
import { mergeAcquisitions, type Acquisition } from "@/lib/satellite/timeline";
import { WATER_CHIPS, type WaterLayerId } from "@/lib/satellite/water-layers";
import { PHONE_LAYOUT_QUERY, TABLET_LAYOUT_QUERY } from "@/lib/ui/viewport-layout";

export type SatelliteTool = "scenes" | "layers" | "measure" | "aoi" | "compare";

export type GibsCatalogLayer = {
  role: "modis" | "viirs" | "blue-marble";
  id: string;
  title: string;
  maxZoom: number;
  date: string;
  windowMissed: boolean;
};

export type RadarScene = {
  id: string;
  title: string;
  date: string;
  maxZoom: number;
  source: "Sentinel-1";
};

export type GibsCatalog = {
  layers: GibsCatalogLayer[];
  radar?: RadarScene | null;
  attribution: string;
  sourceUrl: string;
  note: string;
};

const TOOLS: { id: SatelliteTool; label: string; hint: string }[] = [
  { id: "scenes", label: "Scenes", hint: "Scene catalogue" },
  { id: "layers", label: "Layers", hint: "Water layers" },
  { id: "measure", label: "Measure", hint: "Distance and area" },
  { id: "aoi", label: "AOI", hint: "Area of interest" },
  { id: "compare", label: "Compare", hint: "Swipe compare" },
];

type Place = { name: string; lng: number; lat: number; pop: number };

type Props = {
  regionLabel: string;
  band: string;
  catalog: GibsCatalog | null;
  catalogError: string | null;
  waterLayer: WaterLayerId;
  date: string;
  radarDate: string | null;
  radarPicture: boolean;
  zoom: number;
  flat: boolean;
  warning: string | null;
  cached: boolean;
  project: (lng: number, lat: number) => { x: number; y: number } | null;
  onWaterLayer: (layer: WaterLayerId) => void;
  onDate: (date: string) => void;
};

function recentDates(end: string, count: number): string[] {
  const dates: string[] = [];
  for (let i = count - 1; i >= 0; i--) dates.push(shiftDate(end, -i));
  return dates;
}

function SatelliteShell({
  regionLabel,
  band,
  catalog,
  catalogError,
  waterLayer,
  date,
  radarDate,
  radarPicture,
  zoom,
  flat,
  warning,
  cached,
  project,
  onWaterLayer,
  onDate,
}: Props) {
  const [tool, setTool] = useState<SatelliteTool>("layers");
  const [panelOpen, setPanelOpen] = useState(true);
  const [snap, setSnap] = useState<"peek" | "half" | "full">("peek");
  const [phone, setPhone] = useState(false);
  const [tablet, setTablet] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [labelTick, setLabelTick] = useState(0);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const radarOn = waterLayer !== "true-colour";
  const badge = radarOn ? (radarPicture ? "Radar view" : "SAR-style display") : "True colour";
  const age = dailyAgeBadge(date, new Date(), cached, Boolean(warning));
  const overzoom = radarOn && flat && zoom > 12.05;

  useEffect(() => {
    const phoneMedia = window.matchMedia(PHONE_LAYOUT_QUERY);
    const tabletMedia = window.matchMedia(TABLET_LAYOUT_QUERY);
    const sync = () => {
      const nextPhone = phoneMedia.matches;
      setPhone(nextPhone);
      setTablet(!nextPhone && tabletMedia.matches);
    };
    sync();
    phoneMedia.addEventListener("change", sync);
    tabletMedia.addEventListener("change", sync);
    return () => {
      phoneMedia.removeEventListener("change", sync);
      tabletMedia.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    let stop = false;
    void fetch("/data/geo/label-places.json")
      .then((response) => response.json())
      .then((body: { features?: { properties?: { name?: string; pop?: number }; geometry?: { coordinates?: number[] } }[] }) => {
        if (stop) return;
        const next: Place[] = [];
        for (const feature of body.features ?? []) {
          const name = feature.properties?.name;
          const coords = feature.geometry?.coordinates;
          if (!name || !coords || coords.length < 2) continue;
          next.push({ name, lng: coords[0]!, lat: coords[1]!, pop: feature.properties?.pop ?? 0 });
        }
        setPlaces(next);
      })
      .catch(() => {
        if (!stop) setPlaces([]);
      });
    return () => {
      stop = true;
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setLabelTick((value) => value + 1), 400);
    return () => window.clearInterval(timer);
  }, []);

  const acquisitions = useMemo(() => {
    const end = utcToday();
    const items: Acquisition[] = [];
    for (const day of recentDates(end, 14)) {
      items.push({ id: `s2-${day}`, lane: "S2", date: day, clearSky: day === date ? 0.8 : 0.55 });
      if (radarDate) items.push({ id: `s1-${day}`, lane: "S1", date: day, clearSky: 1 });
    }
    return items;
  }, [date, radarDate]);
  const bars = useMemo(() => mergeAcquisitions(acquisitions), [acquisitions]);
  const timelineDates = useMemo(() => [...new Set(bars.map((bar) => bar.date))].sort(), [bars]);

  const stepDate = (delta: number) => {
    const index = timelineDates.indexOf(date);
    const next = timelineDates[Math.max(0, Math.min(timelineDates.length - 1, (index < 0 ? timelineDates.length - 1 : index) + delta))];
    if (next) onDate(next);
  };

  const [labels, setLabels] = useState<MapLabel[]>([]);
  useEffect(() => {
    const raw: MapLabel[] = [];
    const ranked = [...places].sort((a, b) => b.pop - a.pop).slice(0, 80);
    const origin = mapRef.current?.getBoundingClientRect();
    for (const place of ranked) {
      const point = project(place.lng, place.lat);
      if (!point || !origin) continue;
      const x = point.x - origin.left;
      const y = point.y - origin.top;
      if (x < -40 || y < -20 || x > origin.width + 40 || y > origin.height + 20) continue;
      raw.push({
        id: place.name,
        kind: "settlement",
        text: place.name,
        x,
        y,
        width: Math.min(120, 8 + place.name.length * 6),
        height: 14,
      });
    }
    const panelRects = ["[data-sat-region='panel']", ".bastion-nav", ".sat-badge", ".sat-age", ".sat-furniture"].flatMap((selector) => {
      const node = document.querySelector(selector);
      if (!node || !origin) return [];
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      return [{ x: rect.x - origin.left, y: rect.y - origin.top, width: rect.width, height: rect.height }];
    });
    setLabels(placeLabels(raw, band, panelRects).filter((label) => !label.hidden));
  }, [places, project, band, labelTick, panelOpen, snap]);

  const leftTitle = TOOLS.find((item) => item.id === tool)?.hint ?? "Layers";
  const showPanel = panelOpen && (!phone || snap !== "peek" || panelOpen);

  return (
    <div
      className={`sat-shell ${phone ? "is-phone" : ""} ${tablet ? "is-tablet" : ""} ${panelOpen ? "is-panel" : ""}`}
      data-satellite-shell=""
      data-sat-snap={phone ? snap : "docked"}
    >
      <div className="sat-rail" role="toolbar" aria-label="Satellite tools" data-sat-region="rail">
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.hint}
            aria-pressed={tool === item.id}
            aria-label={item.label}
            className={tool === item.id ? "is-on" : ""}
            onClick={() => {
              setTool(item.id);
              setPanelOpen(true);
              if (phone) setSnap("half");
            }}
          >
            <span>{item.label}</span>
          </button>
        ))}
      </div>

      <div className="sat-chips" role="toolbar" aria-label="Water layers" data-sat-region="chips">
        <span className="sat-near">Near-live</span>
        {WATER_CHIPS.map((chip) => (
          <button
            key={chip.id}
            type="button"
            aria-pressed={waterLayer === chip.id}
            className={waterLayer === chip.id ? "is-on" : ""}
            onClick={() => onWaterLayer(chip.id)}
          >
            {chip.label}
          </button>
        ))}
      </div>

      <div className="sat-map" data-sat-region="map" ref={mapRef}>
        <p className="sat-badge" data-look-badge="">
          {badge}
        </p>
        <p className={`sat-age is-${age.tone}`} data-age-badge="">
          Acquired {date} - {age.text.includes("ago") ? age.text.split(" - ").find((part) => part.includes("ago")) : age.text}
        </p>
        {overzoom && <p className="sat-limit">Source detail limit: about 10 m</p>}
        {!flat && <p className="sat-limit">Radar view is on the 2D map. Switch to 2D to see it.</p>}
        {warning && (
          <p className="sat-warn" role="status">
            {warning}
          </p>
        )}
        {catalogError && <p className="sat-warn">{catalogError}</p>}
        <div className="sat-labels" aria-hidden="true">
          {labels.map((label) => (
            <span key={label.id} className="sat-label" style={{ transform: `translate(${Math.round(label.x)}px, ${Math.round(label.y)}px)` }}>
              {label.text}
            </span>
          ))}
        </div>
        <div className="sat-furniture" data-sat-region="furniture">
          <span>{regionLabel}</span>
          <a href={catalog?.sourceUrl ?? "https://nasa-gibs.github.io/gibs-api-docs/"} target="_blank" rel="noopener noreferrer">
            Imagery: NASA GIBS / EOSDIS
          </a>
          <span>Derived, not ground truth</span>
        </div>
      </div>

      {showPanel && (
        <aside className="sat-panel glass-panel" aria-label={leftTitle} data-sat-region="panel">
          <header className="sat-panel-head">
            <h2>{leftTitle}</h2>
            <button
              type="button"
              className="sat-panel-close"
              onClick={() => {
                if (phone) setSnap(snap === "full" ? "half" : snap === "half" ? "peek" : "half");
                else setPanelOpen(false);
              }}
            >
              {phone ? "Resize" : "Close"}
            </button>
          </header>
          {phone && (
            <div className="sat-snaps" role="group" aria-label="Sheet height">
              {(["peek", "half", "full"] as const).map((item) => (
                <button key={item} type="button" aria-pressed={snap === item} onClick={() => setSnap(item)}>
                  {item}
                </button>
              ))}
            </div>
          )}
          <div className="sat-panel-body">
            {!catalog && !catalogError && <p className="sat-empty">Looking for the newest radar scene.</p>}
            {tool === "layers" && (
              <ul className="sat-layer-list">
                {WATER_CHIPS.map((chip) => (
                  <li key={chip.id}>
                    <span>{chip.label}</span>
                    <em>{chip.id === waterLayer ? "on" : "off"}</em>
                  </li>
                ))}
              </ul>
            )}
            {tool === "scenes" && (
              <p className="sat-empty">
                {radarDate ? `Sentinel-1 scene ${radarDate}.` : "No radar scene in the last 12 days."} Optical composites stay on the true colour chip.
              </p>
            )}
            {tool !== "layers" && tool !== "scenes" && (
              <p className="sat-empty">{leftTitle} stays in this panel. Measurement and the area of interest come in a later phase.</p>
            )}
            <dl className="sat-facts">
              <div>
                <dt>Source</dt>
                <dd>{radarOn ? "Sentinel-1 via NASA GIBS" : "NASA GIBS / EOSDIS"}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{date}</dd>
              </div>
              <div>
                <dt>Look</dt>
                <dd>{badge}</dd>
              </div>
            </dl>
            <p className="sat-derived">Derived, not ground truth</p>
          </div>
        </aside>
      )}

      {!panelOpen && !phone && (
        <button type="button" className="sat-panel-open" onClick={() => setPanelOpen(true)}>
          Panel
        </button>
      )}

      <div
        className="sat-timeline"
        aria-label="Acquisition timeline"
        data-sat-region="timeline"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            stepDate(-1);
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            stepDate(1);
          }
        }}
      >
        <p className="sat-legend">Bar height = clear sky (S2). Radar ignores cloud (S1).</p>
        {(["S1", "S2"] as const).map((lane) => (
          <div key={lane} className="sat-lane" data-lane={lane}>
            <span className="sat-lane-name">{lane}</span>
            <div className="sat-lane-bars">
              {bars
                .filter((bar) => bar.lane === lane)
                .map((bar) => (
                  <button
                    key={`${bar.lane}-${bar.date}`}
                    type="button"
                    className={`sat-bar ${bar.date === date ? "is-selected" : ""}`}
                    style={{ ["--bar-h" as string]: `${Math.round(bar.height * 28)}px` }}
                    aria-pressed={bar.date === date}
                    aria-label={`${lane} ${bar.date}${bar.count > 1 ? `, ${bar.count} scenes` : ""}`}
                    onClick={() => onDate(bar.date)}
                  >
                    {bar.count > 1 ? bar.count : ""}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(SatelliteShell);

/** Kept for the label test fixture. Detection text sits beside the box. */
export function sampleDetectionLabel(box: { x: number; y: number; width: number; height: number }) {
  return detectionLabelBox(box, 112, 14);
}
