/**
 * Persistent interface preferences (palette, city style, panel positions).
 * A tiny external store: components subscribe with `usePrefs`, non-React code (WebGL layers)
 * reads `getPrefs()` and listens with `subscribePrefs`.
 */

import { useSyncExternalStore } from "react";

export type PaletteId = "standard" | "cb";
export type CityStyle = "hologram";

export type PanelPrefs = { x: number; y: number; collapsed: boolean };

export type Prefs = {
  palette: PaletteId;
  cityStyle: CityStyle;
  /** Moving scanlines and flicker in the hologram view. Off = a faint scanline only. */
  flicker: boolean;
  /** Removes scanlines and flicker together. */
  reduceMotion: boolean;
  telemetry: boolean;
  legend: boolean;
  panels: Record<string, PanelPrefs>;
};

const KEY = "bastion.prefs.v1";

const DEFAULTS: Prefs = {
  palette: "standard",
  cityStyle: "hologram",
  flicker: false,
  reduceMotion: false,
  telemetry: true,
  legend: true,
  panels: {},
};

let state: Prefs = DEFAULTS;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Prefs>;
      state = { ...DEFAULTS, ...saved, cityStyle: "hologram" };
    }
  } catch {
    /* private mode or corrupt value: keep defaults */
  }
  applyPalette(state.palette);
}

function emit() {
  for (const l of listeners) l();
}

function persist() {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked */
  }
}

export function getPrefs(): Prefs {
  load();
  return state;
}

export function subscribePrefs(fn: () => void) {
  load();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribePrefs, getPrefs, () => DEFAULTS);
}

export function setPref<K extends keyof Omit<Prefs, "panels">>(key: K, value: Prefs[K]) {
  load();
  state = { ...state, [key]: value };
  if (key === "palette") applyPalette(value as PaletteId);
  persist();
  emit();
}

export function setPanelPrefs(id: string, patch: Partial<PanelPrefs>, base: PanelPrefs) {
  load();
  const prev = state.panels[id] ?? base;
  state = { ...state, panels: { ...state.panels, [id]: { ...prev, ...patch } } };
  persist();
  emit();
}

/** Open a remembered panel again (no-op for panels that have never been moved or folded). */
export function unfoldPanel(id: string) {
  load();
  const prev = state.panels[id];
  if (!prev?.collapsed) return;
  state = { ...state, panels: { ...state.panels, [id]: { ...prev, collapsed: false } } };
  persist();
  emit();
}

export function resetPanels() {
  load();
  state = { ...state, panels: {} };
  persist();
  emit();
}

/* -- Infection colour palettes ---------------------------------------------------------- */

export type InfectionStateId = "neutral" | "light" | "serious" | "recovered" | "dead";

export type InfectionPalette = Record<InfectionStateId, string>;

/**
 * Standard: the colours the brief asks for (dim white-blue, green, red, faded grey, dark).
 * Colour-blind safe: Okabe-Ito blue / vermilion pair, which stays distinguishable under
 * deuteranopia, protanopia and tritanopia, and differs in luminance as well as hue.
 */
export const PALETTES: Record<PaletteId, InfectionPalette> = {
  standard: {
    neutral: "#a9c4e8",
    light: "#4ade80",
    serious: "#ff4455",
    recovered: "#7c8799",
    dead: "#241a2e",
  },
  cb: {
    neutral: "#cfd8e6",
    light: "#56b4e9",
    serious: "#e86a00",
    recovered: "#8a94a6",
    dead: "#241a2e",
  },
};

export const INFECTION_LABEL: Record<InfectionStateId, { name: string; detail: string }> = {
  neutral: { name: "Not infected", detail: "Susceptible, no infection" },
  light: { name: "Lightly infected", detail: "Mild illness, still mobile" },
  serious: { name: "Seriously infected", detail: "Needs hospital care" },
  recovered: { name: "Recovered", detail: "Immune, faded" },
  dead: { name: "Dead", detail: "Dark marker" },
};

export function paletteVars(id: PaletteId): Record<string, string> {
  const p = PALETTES[id];
  return {
    "--inf-neutral": p.neutral,
    "--inf-light": p.light,
    "--inf-serious": p.serious,
    "--inf-recovered": p.recovered,
    "--inf-dead": p.dead,
  };
}

function applyPalette(id: PaletteId) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.palette = id;
  for (const [k, v] of Object.entries(paletteVars(id))) root.style.setProperty(k, v);
}

/** "#rrggbb" -> [r, g, b] in 0..1, for shader uniforms. */
export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
