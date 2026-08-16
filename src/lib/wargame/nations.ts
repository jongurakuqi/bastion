import type { Nation } from "./types";

export const NATION_LABEL: Record<Nation, string> = {
  USA: "United States",
  RUS: "Russian Federation",
  CHN: "People's Republic of China",
  GBR: "United Kingdom",
  FRA: "France",
  IND: "India",
  PAK: "Pakistan",
  PRK: "Democratic People's Republic of Korea",
  ISR: "Israel",
};

export const NATION_SHORT: Record<Nation, string> = {
  USA: "USA",
  RUS: "RUS",
  CHN: "CHN",
  GBR: "GBR",
  FRA: "FRA",
  IND: "IND",
  PAK: "PAK",
  PRK: "PRK",
  ISR: "ISR",
};

/**
 * Faction accent colours — flag-aligned where readable on a dark C2 map.
 * USA = blue, Russia = red (explicit product requirement). Others take
 * primary national / flag hues chosen for hue separation from USA/RUS.
 */
export const NATION_COLOR: Record<Nation, { primary: string; glow: string }> = {
  USA: { primary: "#2563eb", glow: "#60a5fa" }, // flag blue
  RUS: { primary: "#dc2626", glow: "#f87171" }, // flag red
  CHN: { primary: "#eab308", glow: "#fde047" }, // gold (flag stars; red reserved for RUS)
  GBR: { primary: "#be123c", glow: "#fb7185" }, // Union Jack crimson
  FRA: { primary: "#0ea5e9", glow: "#7dd3fc" }, // French blue (lighter than USA)
  IND: { primary: "#ea580c", glow: "#fb923c" }, // saffron
  PAK: { primary: "#15803d", glow: "#4ade80" }, // flag green
  PRK: { primary: "#a21caf", glow: "#e879f9" }, // deep magenta (distinct from RUS red)
  ISR: { primary: "#1d4ed8", glow: "#93c5fd" }, // Star-of-David blue (navy vs USA mid-blue)
};
