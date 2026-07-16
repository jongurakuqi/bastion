import type { ConsoleLayerId } from "@/lib/osiris-layers";

export type ConsoleLayerGroupDef = {
  label: string;
  fullLabel: string;
  color: string;
  layers: {
    id: ConsoleLayerId;
    label: string;
    color: string;
    glyph: string;
    hint?: string;
  }[];
};

/** Layer groups shown in the console rail / drawer — Stellar features only. */
export const CONSOLE_LAYER_GROUPS: ConsoleLayerGroupDef[] = [
  {
    label: "MARITIME",
    fullLabel: "Maritime & network",
    color: "#00BCD4",
    layers: [
      {
        id: "maritime",
        label: "Trade routes",
        color: "#00BCD4",
        glyph: "◈",
        hint: "Corridors · chokepoints · ports",
      },
      {
        id: "ships",
        label: "Live ships",
        color: "#00E5FF",
        glyph: "◉",
        hint: "200 kilometer radius for each key point",
      },
      {
        id: "cables",
        label: "Submarine cables",
        color: "#4FC3F7",
        glyph: "⎘",
        hint: "Telegeography backbone",
      },
    ],
  },
  {
    label: "HAZARD",
    fullLabel: "Natural hazards",
    color: "#FF9500",
    layers: [
      {
        id: "earthquakes",
        label: "Earthquakes",
        color: "#FF9500",
        glyph: "〰",
        hint: "USGS M2.5+ · last 24h",
      },
    ],
  },
  {
    label: "EVENTS",
    fullLabel: "Global events",
    color: "#FF3D3D",
    layers: [
      {
        id: "global_incidents",
        label: "Incident feed",
        color: "#FF3D3D",
        glyph: "⚠",
        hint: "GDELT geo events",
      },
    ],
  },
  {
    label: "DISPLAY",
    fullLabel: "Display",
    color: "#448AFF",
    layers: [
      {
        id: "day_night",
        label: "Day / night",
        color: "#448AFF",
        glyph: "◐",
        hint: "Solar terminator",
      },
    ],
  },
];

/** @deprecated Use CONSOLE_LAYER_GROUPS */
export const OSIRIS_LAYER_GROUPS = CONSOLE_LAYER_GROUPS;
