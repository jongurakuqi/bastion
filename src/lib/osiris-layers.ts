/**
 * Map layer IDs for URL `layers=` param and console toggles.
 * Legacy OSIRIS ids are still parsed from URLs but never shown in the UI.
 */

/** Layers Stellar implements and exposes in the console. */
export const CONSOLE_LAYER_IDS = [
  "maritime",
  "ships",
  "cables",
  "earthquakes",
  "global_incidents",
  "day_night",
] as const;

export type ConsoleLayerId = (typeof CONSOLE_LAYER_IDS)[number];

const LEGACY_LAYER_IDS = [
  "cctv",
  "live_news",
  "news_feed",
  "sdk_sea",
  "sdk_air",
  "sdk_naval",
] as const;

export const OSIRIS_LAYER_IDS = [...CONSOLE_LAYER_IDS, ...LEGACY_LAYER_IDS] as const;

export type OsirisLayerId = (typeof OSIRIS_LAYER_IDS)[number];

export type OsirisLayerState = Record<OsirisLayerId, boolean>;

export const DEFAULT_OSIRIS_LAYERS: OsirisLayerState = {
  maritime: true,
  ships: true,
  cables: false,
  earthquakes: true,
  global_incidents: true,
  day_night: true,
  cctv: false,
  live_news: false,
  news_feed: false,
  sdk_sea: false,
  sdk_air: false,
  sdk_naval: false,
};

export const CONSOLE_LAYER_LABELS: Record<
  ConsoleLayerId,
  { label: string; group: string; accent: string; hint?: string }
> = {
  maritime: { label: "Trade routes", group: "MARITIME", accent: "#38bdf8", hint: "Corridors · chokepoints · ports" },
  ships: { label: "Live ships", group: "MARITIME", accent: "#00e5ff", hint: "200 kilometer radius for each key point" },
  cables: { label: "Submarine cables", group: "NETWORK", accent: "#a78bfa", hint: "Telegeography backbone" },
  earthquakes: { label: "Earthquakes", group: "HAZARD", accent: "#f97316", hint: "USGS M2.5+ · 24h" },
  global_incidents: { label: "Incident feed", group: "EVENTS", accent: "#f87171", hint: "GDELT geo events" },
  day_night: { label: "Day / night", group: "DISPLAY", accent: "#94a3b8", hint: "Solar terminator" },
};

/** @deprecated Use CONSOLE_LAYER_LABELS */
export const OSIRIS_LAYER_LABELS: Record<
  OsirisLayerId,
  { label: string; group: string; accent: string; hint?: string }
> = {
  ...CONSOLE_LAYER_LABELS,
  cctv: { label: "CCTV", group: "LEGACY", accent: "#4ade80" },
  live_news: { label: "Live news", group: "LEGACY", accent: "#fbbf24" },
  news_feed: { label: "News feed", group: "LEGACY", accent: "#fbbf24" },
  sdk_sea: { label: "SDK · Sea", group: "LEGACY", accent: "#22d3ee" },
  sdk_air: { label: "SDK · Air", group: "LEGACY", accent: "#22d3ee" },
  sdk_naval: { label: "SDK · Naval", group: "LEGACY", accent: "#22d3ee" },
};

export function parseOsirisLayersParam(raw: string | null): OsirisLayerState {
  const next = { ...DEFAULT_OSIRIS_LAYERS };
  for (const id of OSIRIS_LAYER_IDS) next[id] = false;
  if (!raw) {
    return { ...DEFAULT_OSIRIS_LAYERS };
  }
  const on = new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => (s === "news_intel" ? "news_feed" : s))
  );
  for (const id of OSIRIS_LAYER_IDS) {
    if (on.has(id)) next[id] = true;
  }
  // Legacy URLs: maritime used to include live AIS.
  if (on.has("maritime") && !on.has("ships")) {
    next.ships = true;
  }
  return next;
}

export function osirisLayersToParam(layers: OsirisLayerState): string {
  return CONSOLE_LAYER_IDS.filter((id) => layers[id]).join(",");
}

export function syncOsirisLayersToUrl(layers: OsirisLayerState) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const param = osirisLayersToParam(layers);
  if (param) url.searchParams.set("layers", param);
  else url.searchParams.delete("layers");
  window.history.replaceState({}, "", url);
}
