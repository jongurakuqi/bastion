/**
 * Runtime side of the far-zoom geography: lazy 1:10m geometry, night shadow, soft hover
 * highlight and click selection on countries.
 */

import type { Map as MapLibreMap, MapMouseEvent } from "maplibre-gl";

import { NightLayer } from "./NightLayer";
import {
  GEO_DETAIL_SOURCES,
  GEO_LABEL_BOTTOM,
  GEO_SRC,
  detailLayers,
  hitLayerFor,
} from "./geo-style";

export type CountryMeta = {
  iso: string;
  name: string;
  lng: number;
  lat: number;
  pop: number;
  area: number;
  continent: string;
  rank: number;
  main: boolean;
};

let metaPromise: Promise<CountryMeta[]> | null = null;

/** One entry per country, straight from the label file the map draws from. */
export function loadCountryMeta(): Promise<CountryMeta[]> {
  if (!metaPromise) {
    metaPromise = fetch("/data/geo/label-countries.json")
      .then((r) => r.json())
      .then((fc: GeoJSON.FeatureCollection) =>
        fc.features.map((f) => {
          const p = f.properties ?? {};
          const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates as [number, number];
          return {
            iso: String(p.iso),
            name: String(p.name),
            lng,
            lat,
            pop: Number(p.pop) || 0,
            area: Number(p.area) || 0,
            continent: String(p.continent ?? ""),
            rank: Number(p.rank) || 999,
            main: p.main === 1,
          } satisfies CountryMeta;
        }),
      )
      .catch(() => {
        metaPromise = null;
        return [];
      });
  }
  return metaPromise;
}

type Options = {
  /** True when something else (a marker, a cluster) already took this click. */
  consumed: () => boolean;
  onSelect: (iso: string | null) => void;
};

const DETAIL_ZOOM = 3.4;

export class GeoRuntime {
  private hover: string | null = null;
  private selected: string | null = null;
  private detail = false;
  private arm = 0;
  private disposed = false;
  private raf = 0;
  private pt: { x: number; y: number } | null = null;

  constructor(
    private map: MapLibreMap,
    private opts: Options,
  ) {
    // Under every label, over the land: the shadow never dims text.
    if (!map.getLayer("geo-night")) {
      try {
        map.addLayer(new NightLayer(), GEO_LABEL_BOTTOM);
      } catch {
        /* optional */
      }
    }
    map.on("zoom", this.onZoom);
    map.on("mousemove", this.onMove);
    map.on("mouseout", this.onOut);
    map.on("click", this.onClick);
    // The closer coast and borders load while the globe is still on screen, so
    // arriving at a country does not wait on a download.
    this.arm = window.setTimeout(() => this.addDetail(), 700);
    this.onZoom();
  }

  get hasDetail() {
    return this.detail;
  }

  private sources(): string[] {
    return this.detail ? [GEO_SRC.c110, GEO_SRC.c50, GEO_SRC.c10] : [GEO_SRC.c110, GEO_SRC.c50];
  }

  private setState(iso: string, state: Record<string, boolean>) {
    for (const source of this.sources()) {
      try {
        this.map.setFeatureState({ source, id: iso }, state);
      } catch {
        /* source not ready */
      }
    }
  }

  private onZoom = () => {
    if (this.detail || this.disposed || this.map.getZoom() < DETAIL_ZOOM) return;
    this.addDetail();
  };

  /** The 1:10m set is a few MB. It starts during the globe view, and again if the camera gets there first. */
  private addDetail() {
    const map = this.map;
    if (this.detail || this.disposed) return;
    this.detail = true;
    for (const [id, spec] of Object.entries(GEO_DETAIL_SOURCES)) {
      if (!map.getSource(id)) map.addSource(id, spec);
    }
    for (const layer of detailLayers()) {
      if (!map.getLayer(layer.id)) map.addLayer(layer, "geo-graticule");
    }
    if (this.selected) this.setState(this.selected, { selected: true });
  }

  private query(x: number, y: number): string | null {
    const map = this.map;
    const layer = hitLayerFor(map.getZoom(), this.detail);
    if (!map.getLayer(layer)) return null;
    try {
      const f = map.queryRenderedFeatures([x, y], { layers: [layer] })[0];
      const iso = f?.properties?.iso ?? f?.id;
      return iso ? String(iso) : null;
    } catch {
      return null;
    }
  }

  private onMove = (e: MapMouseEvent) => {
    this.pt = { x: e.point.x, y: e.point.y };
    if (!this.raf) this.raf = requestAnimationFrame(this.runHover);
  };

  private runHover = () => {
    this.raf = 0;
    const pt = this.pt;
    if (!pt || this.map.isMoving()) return;
    // Hover only matters while countries are drawn as shapes.
    const iso = this.map.getZoom() < 8 ? this.query(pt.x, pt.y) : null;
    if (iso === this.hover) return;
    if (this.hover) this.setState(this.hover, { hover: false });
    this.hover = iso;
    if (iso) this.setState(iso, { hover: true });
  };

  private onOut = () => {
    this.pt = null;
    if (this.hover) this.setState(this.hover, { hover: false });
    this.hover = null;
  };

  private onClick = (e: MapMouseEvent) => {
    const { x, y } = e.point;
    // Let the marker and cluster handlers run first; they flag the click when they take it.
    setTimeout(() => {
      if (this.disposed || this.opts.consumed() || this.map.getZoom() >= 8) return;
      const iso = this.query(x, y);
      this.select(iso === this.selected ? null : iso);
    }, 0);
  };

  select(iso: string | null) {
    if (iso === this.selected) return;
    if (this.selected) this.setState(this.selected, { selected: false });
    this.selected = iso;
    if (iso) this.setState(iso, { selected: true });
    this.opts.onSelect(iso);
  }

  dispose() {
    this.disposed = true;
    window.clearTimeout(this.arm);
    cancelAnimationFrame(this.raf);
    this.map.off("zoom", this.onZoom);
    this.map.off("mousemove", this.onMove);
    this.map.off("mouseout", this.onOut);
    this.map.off("click", this.onClick);
  }
}
