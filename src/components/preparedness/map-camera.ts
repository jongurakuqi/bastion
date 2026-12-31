/**
 * MapCamera — the one controller that moves the globe.
 *
 * State lives in CameraRig (longitude, latitude, altitude, heading, pitch).
 * This class turns that state into a MapLibre view every frame, and it is the
 * only place that calls jumpTo. Search, the minimap, scenario flights and the
 * nav widget all come through flyTo / zoomBy / panBy / orbit / lookAt / stop.
 *
 * Wheel, trackpad and pinch deltas are summed and applied once per frame.
 * Any new input cancels a flight first, so an animation never fights the user.
 */

import type { Map as MapLibreMap } from "maplibre-gl";

import {
  CameraRig,
  MAX_ALT,
  MIN_ALT,
  PEOPLE_PER_DOT,
  altitudeFor,
  autoPitch,
  cameraDistancePx,
  notchesFromWheel,
  zoomFor,
  type BandId,
  type CameraState,
} from "@/lib/camera/rig";
import { getPrefs } from "@/lib/ui/prefs";
import type { CountryEntry } from "@/lib/preparedness/camera-data";
import type { MapViewMode } from "./ViewModeToggle";

export const MAX_ZOOM = 18;
export const MAX_PITCH = 75;
/** Fraction of the shorter screen side the whole globe fills at "home". */
const GLOBE_FIT = 0.74;
/** Radius in px of a world of zoom 0 on a globe: 512 / (2π). */
const GLOBE_R0 = 512 / (2 * Math.PI);
/** MapLibre is fully flat from this zoom up. */
const GLOBE_END = 7.5;

function wrapLng(lng: number): number {
  return ((((lng + 180) % 360) + 360) % 360) - 180;
}

/** Screen y of the tilted horizon. Above this, a drag ray misses the ground. */
function horizonY(height: number, pitchDeg: number): number {
  if (pitchDeg < 2) return -1e9;
  const D = cameraDistancePx(height);
  const rad = (d: number) => (d * Math.PI) / 180;
  const px = D * Math.min(Math.tan(rad(90 - pitchDeg)) * 0.85, Math.tan(rad(89.25 - pitchDeg)));
  return height / 2 - px;
}

function latAdj(lat: number): number {
  const c = Math.cos((Math.max(-84, Math.min(84, lat)) * Math.PI) / 180);
  return Math.log2(c);
}

export type CameraView = {
  zoom: number;
  bearing: number;
  pitch: number;
  lng: number;
  lat: number;
  /** Metres above the ground. The number the rig owns. */
  altitude: number;
  band: BandId;
  /** 0 at the fine edge of the band, 1 at the coarse edge. */
  blend: number;
  /** People one dot stands for in this band. */
  people: number;
  minZoom: number;
  maxZoom: number;
  /** Place under the centre of the screen. Refreshed at ~5 Hz, not every frame. */
  label: string;
};

export type Hotspot = {
  id: string;
  name: string;
  lng: number;
  lat: number;
  /** Relative growth of infectious people over the last sim day. */
  growth: number;
  infectious: number;
};

export type FlyTarget = {
  lng?: number;
  lat?: number;
  zoom?: number;
  bearing?: number;
  pitch?: number;
  /** [west, south, east, north]; the camera frames the whole box. */
  bounds?: [number, number, number, number];
  /** Never zoom closer than this when framing bounds. */
  maxZoom?: number;
  /** Never end farther out than this. */
  minZoom?: number;
  padding?: number;
  ms?: number;
};

function haversineKm(aLng: number, aLat: number, bLng: number, bLat: number) {
  const r = Math.PI / 180;
  const dLat = (bLat - aLat) * r;
  const dLng = (bLng - aLng) * r;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function typing(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || !el.tagName) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export class MapCamera {
  readonly map: MapLibreMap;
  readonly rig: CameraRig;
  readonly view: CameraView = {
    zoom: 0,
    bearing: 0,
    pitch: 0,
    lng: 0,
    lat: 0,
    altitude: MAX_ALT,
    band: "GLOBE",
    blend: 1,
    people: PEOPLE_PER_DOT.GLOBE,
    minZoom: 1,
    maxZoom: MAX_ZOOM,
    label: "",
  };

  /** Country names and centroids, read from the basemap tiles once they have loaded. */
  countries: CountryEntry[] = [];

  /** Set by the owner. */
  getMode: () => MapViewMode = () => "3d";
  hotspots: () => Hotspot[] = () => [];
  labelAt: (lng: number, lat: number) => string = () => "";
  onDeselect: () => void = () => {};
  onHotspot: (h: Hotspot, rank: number, total: number) => void = () => {};
  onNotice: (text: string) => void = () => {};

  private listeners = new Set<(v: CameraView) => void>();
  private hotspotCursor = -1;
  private lastLabelAt = 0;
  private minNorm = 1;
  private keys = new Set<string>();
  private zoomHeld = 0;
  private shift = false;
  private vel = { x: 0, y: 0, b: 0, p: 0, z: 0 };
  private raf = 0;
  private lastFrame = 0;
  private disposers: (() => void)[] = [];
  private pushing = false;

  private pendingZoom = 0;
  private pendingPanX = 0;
  private pendingPanY = 0;

  private pointers = new Map<number, { x: number; y: number }>();
  private pinchDist = 0;
  private drag: { id: number; x: number; y: number; button: number; samples: { t: number; x: number; y: number }[] } | null = null;
  private captured = new Set<number>();
  private anchorClient: [number, number] | null = null;
  private pendingHold: { lng: number; lat: number; x: number; y: number } | null = null;
  private lastCameraChangeAt = 0;
  private lastZoomIntentAt = 0;
  private lastZoomIntentDir = 0;
  private recoveries = 0;
  private events = 0;
  private watchdog = 0;
  private attachedListeners = 0;
  private lockSince = 0;

  /** Set by the owner when the first click of a double-click already acted on a marker. */
  clickConsumedAt = 0;

  constructor(map: MapLibreMap) {
    this.map = map;
    const c = map.getCenter();
    const height = map.getCanvas().clientHeight || 800;
    const got = (map as unknown as { transform?: { getCameraAltitude?: () => number } }).transform?.getCameraAltitude?.();
    const alt = Number.isFinite(got) ? (got as number) : altitudeFor(map.getZoom(), c.lat, map.getPitch(), height);
    this.rig = new CameraRig(
      {
        lng: c.lng,
        lat: c.lat,
        altitude: Math.min(MAX_ALT, Math.max(MIN_ALT, alt)),
        heading: map.getBearing(),
        pitch: map.getPitch(),
      },
      height,
    );
    this.configureInput();
    this.attach();
    this.applyLimits();
    this.emit();
  }

  // ------------------------------------------------------------ configuration

  private configureInput() {
    const m = this.map;
    // The rig owns the gestures. MapLibre's handlers would queue their own animations.
    m.getCanvas().style.cursor = "grab";
    m.scrollZoom.disable();
    m.dragPan.disable();
    m.dragRotate.disable();
    m.touchZoomRotate.disable();
    m.touchPitch?.disable();
    m.boxZoom.disable();
    m.doubleClickZoom.disable();
    m.keyboard.disable();
    m.setMaxPitch(MAX_PITCH);
    m.setMaxZoom(22);
    m.setMinZoom(0);
    const canvas = m.getCanvas();
    canvas.style.touchAction = "none";
  }

  /** Whole-globe view for the current size and projection, capped at 3 Earth radii. */
  homeView(): { lng: number; lat: number; zoom: number; norm: number; altitude: number } {
    const box = this.map.getContainer();
    const w = box.clientWidth || 1280;
    const h = box.clientHeight || 800;
    const lat = 22;
    const lng = this.getMode() === "2d" ? 8 : 10;
    let zoom: number;
    if (this.getMode() === "2d") zoom = Math.max(1.0, Math.log2(Math.max(w, h * 1.15) / 512));
    else {
      const radius = (GLOBE_FIT * Math.min(w, h)) / 2;
      const norm = Math.max(0.9, Math.log2(radius / GLOBE_R0));
      zoom = norm + latAdj(lat);
    }
    const capZoom = zoomFor(MAX_ALT, lat, 0, h);
    if (zoom < capZoom) zoom = capZoom;
    const altitude = Math.min(MAX_ALT, altitudeFor(zoom, lat, 0, h));
    const norm = this.getMode() === "3d" && zoom < GLOBE_END ? zoom - latAdj(lat) : zoom;
    return { lng, lat, zoom, norm, altitude };
  }

  /** Keeps the slider and the globe view lined up with the altitude cap. */
  applyLimits() {
    const home = this.homeView();
    this.minNorm = this.getMode() === "2d" ? home.norm : Math.max(0.9, home.norm - 0.15);
    this.view.minZoom = this.minNorm;
    this.view.maxZoom = MAX_ZOOM;
    const wasFlat = this.rig.flat;
    this.rig.flat = this.getMode() === "2d";
    if (this.rig.flat) {
      this.rig.pitchUser = 0;
      this.rig.state.pitch = 0;
    } else if (wasFlat) {
      this.rig.pitchUser = null;
    }
    this.map.setMinZoom(0);
    this.map.setMaxZoom(22);
    this.map.setMaxPitch(this.rig.flat ? 0 : MAX_PITCH);
    const minReading = this.toReading(this.minNorm, this.rig.state.lat);
    this.rig.setZoomLimits(minReading, MAX_ZOOM);
  }

  /** Jumps to the whole-globe view. */
  settleHome() {
    const h = this.homeView();
    this.applyLimits();
    this.rig.stop();
    if (!this.rig.flat) this.rig.pitchUser = null;
    this.rig.state.lng = h.lng;
    this.rig.state.lat = h.lat;
    this.rig.state.heading = 0;
    this.rig.state.pitch = 0;
    this.rig.setAltitude(h.altitude);
    this.rig.state.pitch = 0;
    this.push();
  }

  /** MapLibre zoom -> normalised zoom at a latitude. */
  private toNorm(reading: number, lat: number): number {
    return this.getMode() === "3d" && reading < GLOBE_END ? reading - latAdj(lat) : reading;
  }

  /** Normalised zoom -> the number MapLibre expects at a latitude. */
  private toReading(norm: number, lat: number): number {
    if (this.getMode() !== "3d") return norm;
    const candidate = norm + latAdj(lat);
    return candidate < GLOBE_END ? candidate : norm;
  }

  private height(): number {
    return this.map.getCanvas().clientHeight || this.rig.height || 800;
  }

  // -------------------------------------------------------------- subscriptions

  subscribe(fn: (v: CameraView) => void): () => void {
    this.listeners.add(fn);
    fn(this.view);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit = () => {
    const m = this.map;
    const v = this.view;
    const s = this.rig.state;
    const c = m.getCenter();
    v.zoom = this.toNorm(m.getZoom(), c.lat);
    v.bearing = s.heading;
    v.pitch = s.pitch;
    v.lng = s.lng;
    v.lat = s.lat;
    v.altitude = s.altitude;
    v.band = this.rig.band;
    v.blend = this.rig.blend;
    v.people = PEOPLE_PER_DOT[this.rig.band];
    const now = performance.now();
    if (now - this.lastLabelAt > 200) {
      this.lastLabelAt = now;
      v.label = this.labelAt(s.lng, s.lat);
    }
    for (const fn of this.listeners) fn(v);
  };

  private refreshLabel = () => {
    const s = this.rig.state;
    const label = this.labelAt(s.lng, s.lat);
    this.lastLabelAt = performance.now();
    if (label === this.view.label) return;
    this.view.label = label;
    for (const fn of this.listeners) fn(this.view);
  };

  // ------------------------------------------------------------------ attaching

  private attach() {
    const m = this.map;
    m.on("moveend", this.refreshLabel);
    m.on("idle", this.refreshLabel);
    m.on("resize", () => {
      this.applyLimits();
      this.push();
      this.emit();
    });
    this.disposers.push(() => {
      m.off("moveend", this.refreshLabel);
      m.off("idle", this.refreshLabel);
    });

    const container = m.getCanvasContainer();
    container.addEventListener("wheel", this.onWheel, { capture: true, passive: false });
    container.addEventListener("pointerdown", this.onPointerDown);
    container.addEventListener("pointermove", this.onPointerMove);
    container.addEventListener("pointerup", this.onPointerUp);
    container.addEventListener("pointercancel", this.onPointerUp);
    container.addEventListener("lostpointercapture", this.onLostCapture);
    container.addEventListener("contextmenu", this.onContext);
    this.attachedListeners += 7;
    this.disposers.push(() => {
      container.removeEventListener("wheel", this.onWheel, { capture: true });
      container.removeEventListener("pointerdown", this.onPointerDown);
      container.removeEventListener("pointermove", this.onPointerMove);
      container.removeEventListener("pointerup", this.onPointerUp);
      container.removeEventListener("pointercancel", this.onPointerUp);
      container.removeEventListener("lostpointercapture", this.onLostCapture);
      container.removeEventListener("contextmenu", this.onContext);
      this.attachedListeners -= 7;
    });

    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("resize", this.onViewport);
    document.addEventListener("visibilitychange", this.onVisibility);
    document.addEventListener("fullscreenchange", this.onViewport);
    window.visualViewport?.addEventListener("resize", this.onViewport);
    this.attachedListeners += 7;
    this.disposers.push(() => {
      window.removeEventListener("keydown", this.onKeyDown);
      window.removeEventListener("keyup", this.onKeyUp);
      window.removeEventListener("blur", this.onBlur);
      window.removeEventListener("resize", this.onViewport);
      document.removeEventListener("visibilitychange", this.onVisibility);
      document.removeEventListener("fullscreenchange", this.onViewport);
      window.visualViewport?.removeEventListener("resize", this.onViewport);
      this.attachedListeners -= 7;
    });

    m.on("dblclick", this.onDoubleClick);
    this.disposers.push(() => m.off("dblclick", this.onDoubleClick));

    const canvas = m.getCanvas();
    const onLost = (e: Event) => {
      e.preventDefault();
    };
    const onRestored = () => {
      this.map.resize();
      this.push();
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    this.attachedListeners += 2;
    this.disposers.push(() => {
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      this.attachedListeners -= 2;
    });

    this.watchdog = window.setInterval(this.onWatch, 250);
    this.disposers.push(() => {
      window.clearInterval(this.watchdog);
      this.watchdog = 0;
    });
    this.lastCameraChangeAt = performance.now();
  }

  dispose() {
    this.releaseInput();
    for (const d of this.disposers) d();
    this.disposers = [];
    this.listeners.clear();
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.attachedListeners = 0;
  }

  /** Listener count owned by this controller. Used by the camera lab. */
  get listenerCount(): number {
    return this.attachedListeners;
  }

  get recoveryCount(): number {
    return this.recoveries;
  }

  get eventCount(): number {
    return this.events;
  }

  // ---------------------------------------------------------------------- input

  private onContext = (e: Event) => {
    e.preventDefault();
  };

  private onWheel = (e: WheelEvent) => {
    // The map surface owns the wheel. A passive listener, or a missing preventDefault,
    // lets the page zoom and fight the camera.
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.altKey || e.metaKey) return;
    this.events += 1;
    const legacy = (e as WheelEvent & { wheelDeltaY?: number }).wheelDeltaY;
    const n = notchesFromWheel({
      deltaX: e.deltaX,
      deltaY: e.deltaY,
      deltaMode: e.deltaMode,
      ctrlKey: e.ctrlKey,
      wheelDeltaY: legacy,
    });
    if (!n.pan && n.notches === 0) return;
    this.rig.stop();
    this.vel.x = this.vel.y = this.vel.b = this.vel.p = this.vel.z = 0;
    this.anchorClient = [e.clientX, e.clientY];
    if (n.pan) {
      this.pendingPanX += e.deltaX;
      this.pendingPanY += e.deltaY;
    } else {
      this.pendingZoom += n.notches;
      this.noteZoomIntent(n.notches);
    }
    this.kick();
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest("button, input, a, textarea, select")) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 2) {
      this.drag = null;
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a!.x - b!.x, a!.y - b!.y) || 1;
      return;
    }
    if (this.pointers.size > 2) return;
    this.rig.stop();
    this.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      button: e.button,
      samples: [{ t: performance.now(), x: e.clientX, y: e.clientY }],
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      this.captured.add(e.pointerId);
    } catch {
      /* the drag still tracks pointermove */
    }
    this.lockSince = performance.now();
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.pointers.has(e.pointerId)) return;
    const prev = this.pointers.get(e.pointerId)!;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size >= 2) {
      const pts = [...this.pointers.values()];
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y) || 1;
      const midX = (pts[0]!.x + pts[1]!.x) / 2;
      const midY = (pts[0]!.y + pts[1]!.y) / 2;
      const box = this.map.getCanvas().getBoundingClientRect();
      const notches = Math.log(dist / this.pinchDist) / Math.log(1 / 0.82);
      this.pinchDist = dist;
      if (Number.isFinite(notches) && Math.abs(notches) > 0.01) {
        const ll = this.map.unproject([midX - box.left, midY - box.top]);
        this.rig.zoomBy(notches, { lng: ll.lng, lat: ll.lat }, this.height());
      }
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      this.rig.panBy(-dx, -dy, this.height());
      this.push();
      return;
    }
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    d.samples.push({ t: performance.now(), x: e.clientX, y: e.clientY });
    if (d.samples.length > 24) d.samples.shift();
    if (d.button === 2 || e.ctrlKey) this.rig.orbit(dx * 0.4, -dy * 0.25);
    else {
      this.slide(-dx, -dy, e.clientX, e.clientY);
      this.map.getCanvas().style.cursor = "grabbing";
    }
    this.push();
  };

  private onLostCapture = (e: PointerEvent) => {
    this.captured.delete(e.pointerId);
    this.onPointerUp(e);
  };

  private onPointerUp = (e: PointerEvent) => {
    const d = this.drag;
    this.pointers.delete(e.pointerId);
    this.captured.delete(e.pointerId);
    if (this.pointers.size === 0) this.lockSince = 0;
    if (this.pointers.size < 2) this.pinchDist = 0;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    this.map.getCanvas().style.cursor = "grab";
    if (d.button !== 0 || getPrefs().reduceMotion) return;
    const now = performance.now();
    const recent = d.samples.filter((s) => now - s.t <= 160);
    if (recent.length < 2) return;
    const a = recent[0]!;
    const b = recent[recent.length - 1]!;
    const dt = (b.t - a.t) / 1000;
    if (dt < 0.016) return;
    this.rig.fling(-(b.x - a.x) / dt, -(b.y - a.y) / dt, now);
    this.kick();
  };

  /**
   * Drag so the ground under the pointer stays under the pointer.
   * Near the horizon the ray misses the ground, and the move falls back to
   * the centre scale so the map cannot jump.
   */
  private slide(dx: number, dy: number, clientX: number, clientY: number) {
    const h = this.height();
    const box = this.map.getCanvas().getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    const top = horizonY(h, this.rig.state.pitch);
    if (y <= top + 12 || y + dy <= top + 12) {
      this.rig.panBy(dx, dy, h);
      return;
    }
    let dlng = 0;
    let dlat = 0;
    try {
      const from = this.map.unproject([x + dx, y + dy]);
      const to = this.map.unproject([x, y]);
      dlng = from.lng - to.lng;
      dlat = from.lat - to.lat;
    } catch {
      this.rig.panBy(dx, dy, h);
      return;
    }
    if (dlng > 180) dlng -= 360;
    if (dlng < -180) dlng += 360;
    if (!Number.isFinite(dlng) || !Number.isFinite(dlat)) {
      this.rig.panBy(dx, dy, h);
      return;
    }
    const beforeLng = this.rig.state.lng;
    const beforeLat = this.rig.state.lat;
    this.rig.panBy(dx, dy, h);
    let saneLng = this.rig.state.lng - beforeLng;
    if (saneLng > 180) saneLng -= 360;
    if (saneLng < -180) saneLng += 360;
    const sane = Math.hypot(saneLng, this.rig.state.lat - beforeLat);
    const grab = Math.hypot(dlng, dlat);
    if (sane > 1e-12 && grab > sane * 3.5) return;
    this.rig.state.lng = wrapLng(beforeLng + dlng);
    this.rig.state.lat = Math.max(-85, Math.min(85, beforeLat + dlat));
  }

  // ------------------------------------------------------------------ double click

  private onDoubleClick = (e: { lngLat: { lng: number; lat: number }; originalEvent: MouseEvent; preventDefault: () => void }) => {
    e.preventDefault();
    if (performance.now() - this.clickConsumedAt < 450) return;
    const out = e.originalEvent.shiftKey;
    const s = this.rig.state;
    const factor = (0.82) ** (out ? -4 : 4);
    const alt = Math.min(MAX_ALT, Math.max(MIN_ALT, s.altitude * factor));
    const held = this.rig.pitchUser;
    this.flyTo(
      { lng: e.lngLat.lng, lat: e.lngLat.lat, heading: s.heading, ...(held != null ? { pitch: held } : {}) },
      alt,
      480,
    );
  };

  // -------------------------------------------------------------------- keyboard

  private onKeyDown = (e: KeyboardEvent) => {
    if (document.body.dataset.modal) return;
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const zoomIn = k === "+" || k === "=" || e.code === "NumpadAdd";
    const zoomOut = k === "-" || k === "_" || e.code === "NumpadSubtract";
    if (zoomIn || zoomOut) {
      e.preventDefault();
      this.events += 1;
      this.noteZoomIntent(zoomIn ? 1 : -1);
      if (e.repeat) {
        this.zoomHeld = zoomIn ? 1 : -1;
        this.kick();
      } else this.zoomBy(zoomIn ? 3.2 : -3.2);
      return;
    }
    switch (k) {
      case "ArrowLeft":
      case "ArrowRight":
      case "ArrowUp":
      case "ArrowDown":
        e.preventDefault();
        this.shift = e.shiftKey;
        this.keys.add(k);
        this.stop();
        this.kick();
        return;
      case "n":
      case "N":
        this.northUp();
        return;
      case "h":
      case "H":
      case "Home":
      case "0":
        this.resetView();
        return;
      case "f":
      case "F":
        void this.toggleFullscreen();
        return;
      case "`":
        return;
      case "Escape":
        this.releaseInput();
        this.onDeselect();
        return;
      default:
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key);
    this.shift = e.shiftKey;
    if (e.key === "+" || e.key === "=" || e.key === "-" || e.key === "_" || e.code === "NumpadAdd" || e.code === "NumpadSubtract") {
      this.zoomHeld = 0;
    }
  };

  private onBlur = () => {
    this.releaseInput();
  };

  private onVisibility = () => {
    this.releaseInput();
    if (!document.hidden) {
      this.onViewport();
      this.kick();
    }
  };

  private onViewport = () => {
    try {
      this.map.resize();
    } catch {
      /* the map may still be settling */
    }
    this.applyLimits();
    this.push();
  };

  /** Clear held keys, pointers and capture. Does not move the camera. */
  private releaseInput() {
    this.keys.clear();
    this.zoomHeld = 0;
    this.shift = false;
    const box = this.map.getCanvasContainer();
    for (const id of this.captured) {
      try {
        if (box.hasPointerCapture(id)) box.releasePointerCapture(id);
      } catch {
        /* already released */
      }
    }
    this.captured.clear();
    this.pointers.clear();
    this.drag = null;
    this.pinchDist = 0;
    this.lockSince = 0;
    this.map.getCanvas().style.cursor = "grab";
  }

  private noteZoomIntent(dir: number) {
    this.lastZoomIntentAt = performance.now();
    this.lastZoomIntentDir = dir === 0 ? this.lastZoomIntentDir : Math.sign(dir);
  }

  private onWatch = () => {
    const now = performance.now();
    if (this.lockSince && now - this.lockSince > 500 && this.pointers.size === 0) {
      this.releaseInput();
    }
    if (this.pointers.size > 0 && this.lockSince && now - this.lockSince > 500) {
      // A held drag is user input, not a lock. Refresh the stamp so a live drag is kept.
      this.lockSince = now;
    }
    const zooming = this.lastZoomIntentAt > 0 && now - this.lastZoomIntentAt < 400;
    if (!zooming) return;
    if (now - this.lastCameraChangeAt < 2000) return;
    const z = this.view.zoom;
    const wantsOut = this.lastZoomIntentDir < 0 && z > this.view.minZoom + 0.05;
    const wantsIn = this.lastZoomIntentDir > 0 && z < this.view.maxZoom - 0.05;
    if (!wantsOut && !wantsIn) return;
    this.recover();
  };

  /** Clear controller input state. The scenario and the camera pose stay put. */
  recover() {
    this.releaseInput();
    this.stop();
    this.rig.stop();
    this.pushing = false;
    this.recoveries += 1;
    this.lastCameraChangeAt = performance.now();
    this.onNotice("View reset");
    this.push();
  }

  private kick() {
    if (this.raf) return;
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /** One frame: apply the summed wheel, then keys, flight and inertia. */
  private tick = (now: number) => {
    this.raf = 0;
    try {
      this.step(now);
    } catch {
      this.pushing = false;
      this.raf = requestAnimationFrame(this.tick);
    }
  };

  private step(now: number) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    let dirty = false;

    if (this.pendingZoom !== 0 || this.pendingPanX !== 0 || this.pendingPanY !== 0) {
      const h = this.height();
      if (this.pendingZoom !== 0) {
        let anchor: { lng: number; lat: number } | null = null;
        if (this.anchorClient) {
          const box = this.map.getCanvas().getBoundingClientRect();
          const ll = this.map.unproject([this.anchorClient[0] - box.left, this.anchorClient[1] - box.top]);
          if (Number.isFinite(ll.lng) && Number.isFinite(ll.lat)) anchor = { lng: ll.lng, lat: ll.lat };
        }
        this.rig.zoomBy(this.pendingZoom, anchor, h);
        this.pendingZoom = 0;
        if (anchor && this.anchorClient) {
          const box = this.map.getCanvas().getBoundingClientRect();
          this.pendingHold = {
            lng: anchor.lng,
            lat: anchor.lat,
            x: this.anchorClient[0] - box.left,
            y: this.anchorClient[1] - box.top,
          };
        }
      }
      if (this.pendingPanX !== 0 || this.pendingPanY !== 0) {
        this.rig.panBy(this.pendingPanX, this.pendingPanY, h);
        this.pendingPanX = 0;
        this.pendingPanY = 0;
      }
      dirty = true;
    }

    const k = this.keys;
    const dirX = (k.has("ArrowRight") ? 1 : 0) - (k.has("ArrowLeft") ? 1 : 0);
    const dirY = (k.has("ArrowDown") ? 1 : 0) - (k.has("ArrowUp") ? 1 : 0);
    const turn = this.shift;
    const a = 1 - Math.exp(-dt * 11);
    const v = this.vel;
    v.x += ((turn ? 0 : dirX) - v.x) * a;
    v.y += ((turn ? 0 : dirY) - v.y) * a;
    v.b += ((turn ? dirX : 0) - v.b) * a;
    v.p += ((turn ? -dirY : 0) - v.p) * a;
    v.z += (this.zoomHeld - v.z) * a;
    if (Math.abs(v.x) > 0.01 || Math.abs(v.y) > 0.01) {
      const speed = Math.min(this.height() * 0.9, 140 + 900000 / Math.max(200, this.rig.state.altitude));
      this.rig.panBy(v.x * speed * dt, v.y * speed * dt, this.height(), false);
      dirty = true;
    }
    if (Math.abs(v.b) > 0.01 || Math.abs(v.p) > 0.01) {
      this.rig.orbit(v.b * 70 * dt, v.p * 45 * dt, false);
      dirty = true;
    }
    if (Math.abs(v.z) > 0.01) {
      this.rig.zoomBy(v.z * 2.2 * dt, null, this.height(), false);
      dirty = true;
    }

    if (this.rig.flying) {
      this.rig.tick(now, this.height());
      dirty = true;
    }

    if (dirty) {
      const before = this.poseKey();
      this.push();
      if (this.pendingHold) {
        this.holdAnchor(this.pendingHold);
        this.pendingHold = null;
      }
      if (this.poseKey() !== before) this.lastCameraChangeAt = now;
    } else this.emit();

    const moving =
      this.rig.flying ||
      k.size > 0 ||
      this.zoomHeld !== 0 ||
      Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.b), Math.abs(v.p), Math.abs(v.z)) > 0.01 ||
      this.pendingZoom !== 0;
    if (moving) this.raf = requestAnimationFrame(this.tick);
    else {
      this.raf = 0;
      v.x = v.y = v.b = v.p = v.z = 0;
    }
  }

  /** Write the rig into MapLibre. MapLibre may clamp; the rig then adopts that. */
  private push() {
    if (this.pushing) return;
    this.pushing = true;
    const s = this.rig.state;
    const h = this.height();
    if (![s.lng, s.lat, s.altitude, s.heading, s.pitch, h].every(Number.isFinite)) {
      this.rig.adopt(this.rig.state);
      this.pushing = false;
      return;
    }
    const zoom = zoomFor(s.altitude, s.lat, s.pitch, h);
    if (!Number.isFinite(zoom)) {
      this.pushing = false;
      return;
    }
    try {
      const planes = (this.map as unknown as {
        transform?: { overrideNearFarZ?: (n: number, f: number) => void; clearNearFarZOverride?: () => void };
      }).transform;
      if (zoom < 7) planes?.clearNearFarZOverride?.();
      else {
        const near = Math.max(0.5, Math.min(40, s.altitude * 0.015));
        const far = Math.max(4000, s.altitude * 8);
        planes?.overrideNearFarZ?.(near, far);
      }
      this.map.jumpTo({
        center: [s.lng, s.lat],
        zoom,
        bearing: s.heading,
        pitch: Math.min(MAX_PITCH, Math.max(0, s.pitch)),
      });
      const c = this.map.getCenter();
      const next: CameraState = {
        lng: c.lng,
        lat: c.lat,
        altitude: s.altitude,
        heading: this.map.getBearing(),
        pitch: s.pitch,
      };
      // Only take MapLibre's altitude when it refused the zoom we asked for (a hard clamp).
      if (Math.abs(this.map.getZoom() - zoom) > 0.08) {
        const alt = (this.map as unknown as { transform?: { getCameraAltitude?: () => number } }).transform?.getCameraAltitude?.();
        if (typeof alt === "number" && Number.isFinite(alt) && alt > 0) {
          next.altitude = Math.min(MAX_ALT, Math.max(MIN_ALT, alt));
        }
      }
      if (Math.abs(this.map.getPitch() - s.pitch) > 0.4) next.pitch = this.map.getPitch();
      this.rig.adopt(next);
    } catch {
      /* the map can throw while the first frame is still settling */
    } finally {
      this.pushing = false;
    }
    this.emit();
  }

  // ------------------------------------------------------------------- commands

  /** Stop a flight or a fling. The camera stays where it is. */
  stop() {
    this.rig.stop();
    this.pendingZoom = 0;
    this.pendingPanX = 0;
    this.pendingPanY = 0;
    this.vel.x = this.vel.y = this.vel.b = this.vel.p = this.vel.z = 0;
    this.map.stop();
  }

  /**
   * Positive delta zooms in, one unit per wheel notch. The ground point under
   * `anchor` (a screen point in canvas pixels) stays under that pixel.
   */
  zoomBy(delta: number, anchor?: { x: number; y: number } | null) {
    this.stop();
    this.noteZoomIntent(delta);
    let ll: { lng: number; lat: number } | null = null;
    if (anchor) {
      const p = this.map.unproject([anchor.x, anchor.y]);
      if (Number.isFinite(p.lng) && Number.isFinite(p.lat)) ll = { lng: p.lng, lat: p.lat };
    }
    const before = this.poseKey();
    this.rig.zoomBy(delta, ll, this.height());
    this.push();
    if (ll && anchor) this.holdAnchor({ lng: ll.lng, lat: ll.lat, x: anchor.x, y: anchor.y });
    if (this.poseKey() !== before) this.lastCameraChangeAt = performance.now();
  }

  /** Nudge the centre until the anchored ground point is back under the cursor. */
  private holdAnchor(hold: { lng: number; lat: number; x: number; y: number }) {
    for (let i = 0; i < 12; i++) {
      let p: { x: number; y: number };
      try {
        p = this.map.project([hold.lng, hold.lat]);
      } catch {
        return;
      }
      const dx = p.x - hold.x;
      const dy = p.y - hold.y;
      if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
      if (Math.hypot(dx, dy) <= 0.15) return;
      this.rig.panBy(dx, dy, this.height(), false);
      this.push();
    }
  }

  private poseKey(): string {
    const s = this.rig.state;
    return `${s.lng}|${s.lat}|${s.altitude}|${s.heading}|${s.pitch}`;
  }

  panBy(dx: number, dy: number) {
    this.stop();
    this.rig.panBy(dx, dy, this.height());
    this.push();
  }

  orbit(dHeading: number, dPitch: number) {
    this.stop();
    this.rig.orbit(dHeading, dPitch);
    this.push();
  }

  /** Put `lng, lat` under the camera without animating. Used by the minimap drag. */
  lookAt(lng: number, lat: number) {
    this.stop();
    this.rig.state.lng = lng;
    this.rig.state.lat = Math.max(-85, Math.min(85, lat));
    this.push();
  }

  /**
   * Fly so `target` sits under the camera at `altitude` metres. Duration is
   * milliseconds. New input cancels it.
   */
  flyTo(target: { lng: number; lat: number; heading?: number; pitch?: number }, altitude: number, duration: number) {
    this.stop();
    this.rig.flyTo(target, altitude, duration, performance.now());
    if (duration <= 0) this.push();
    else this.kick();
  }

  /** Whole-globe view. Clears input locks first. */
  resetView() {
    this.releaseInput();
    this.home();
  }

  /** Fullscreen API on the map container. Reports when the browser blocks it. */
  async toggleFullscreen() {
    const el = this.map.getContainer();
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      } else {
        this.onNotice("Full screen is blocked in this browser.");
        return;
      }
    } catch {
      this.onNotice("Full screen is blocked in this browser.");
      return;
    }
    this.onViewport();
  }

  /** Drop tilt and heading. Used when the user switches to the flat map. */
  levelOut() {
    const s = this.rig.state;
    this.flyTo({ lng: s.lng, lat: s.lat, heading: 0, pitch: 0 }, s.altitude, 400);
  }

  /** Direct, per-frame zoom for the slider thumb. `norm` is the normalised zoom. */
  setZoomLive(norm: number) {
    this.stop();
    const lat = this.rig.state.lat;
    const z = Math.min(MAX_ZOOM, Math.max(this.minNorm, this.toReading(norm, lat)));
    const alt = altitudeFor(z, lat, this.rig.state.pitch, this.height());
    this.rig.setAltitude(alt);
    this.push();
  }

  setBearingLive(b: number) {
    this.stop();
    this.rig.state.heading = b;
    this.push();
  }

  northUp() {
    const s = this.rig.state;
    const held = this.rig.pitchUser;
    this.flyTo({ lng: s.lng, lat: s.lat, heading: 0, ...(held != null ? { pitch: held } : {}) }, s.altitude, 420);
  }

  home() {
    const h = this.homeView();
    this.flyTo({ lng: h.lng, lat: h.lat, heading: 0 }, h.altitude, 720);
  }

  /** Cycles through the five fastest-growing outbreaks. */
  nextHotspot(): Hotspot | null {
    const list = this.hotspots().slice(0, 5);
    if (list.length === 0) {
      this.onNotice("No active outbreak yet. Start the scenario to see hotspots.");
      return null;
    }
    this.hotspotCursor = (this.hotspotCursor + 1) % list.length;
    this.hotspotCount = list.length;
    const h = list[this.hotspotCursor]!;
    this.onHotspot(h, this.hotspotCursor + 1, list.length);
    this.flyTo({ lng: h.lng, lat: h.lat }, altitudeFor(5.2, h.lat, 0, this.height()), 700);
    return h;
  }

  /** 1-based position in the current hotspot cycle, 0 before the first press. */
  get hotspotRank(): number {
    return this.hotspotCursor + 1;
  }

  hotspotCount = 0;

  /**
   * Eased flight that lands in under a second. Accepts the older zoom-based
   * target and turns it into an altitude so every caller shares one path.
   */
  fly(t: FlyTarget) {
    const m = this.map;
    let center: [number, number] = [t.lng ?? this.rig.state.lng, t.lat ?? this.rig.state.lat];
    let zoom = t.zoom ?? m.getZoom();
    if (t.bounds) {
      const cam = m.cameraForBounds(
        [
          [t.bounds[0], t.bounds[1]],
          [t.bounds[2], t.bounds[3]],
        ],
        { padding: t.padding ?? 110, maxZoom: t.maxZoom ?? 13 },
      );
      if (cam && cam.center) {
        const c = cam.center as { lng: number; lat: number } | [number, number];
        center = Array.isArray(c) ? [c[0], c[1]] : [c.lng, c.lat];
        zoom = Math.max(cam.zoom ?? zoom, t.zoom ?? 0);
      }
    }
    if (t.minZoom !== undefined) zoom = Math.max(zoom, t.minZoom);
    zoom = Math.min(MAX_ZOOM, zoom);
    const here = this.rig.state;
    const km = haversineKm(here.lng, here.lat, center[0], center[1]);
    const ms =
      t.ms ??
      Math.round(
        Math.min(880, Math.max(420, 420 + 340 * Math.sqrt(Math.min(1, km / 12000)) + 30 * Math.abs(zoom - m.getZoom()))),
      );
    const rough = altitudeFor(zoom, center[1], 0, this.height());
    const pitch = this.rig.flat ? 0 : autoPitch(rough);
    const alt = altitudeFor(zoom, center[1], pitch, this.height());
    this.flyTo(
      { lng: center[0], lat: center[1], heading: t.bearing ?? here.heading },
      alt,
      Math.min(880, ms),
    );
  }
}
