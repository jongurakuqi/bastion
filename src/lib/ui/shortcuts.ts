/** One list of keyboard shortcuts: the "?" overlay renders it, the shell and map handle them. */

export type Shortcut = { keys: string[]; label: string };
export type ShortcutGroup = { title: string; items: Shortcut[] };

export const SHORTCUTS: ShortcutGroup[] = [
  {
    title: "Simulation",
    items: [
      { keys: ["Space"], label: "Pause or resume the clock" },
      { keys: ["M"], label: "Switch Satellite and Simulation" },
      { keys: ["Shift", "M"], label: "Music on or off" },
      { keys: ["1", "2", "3", "4", "5"], label: "Set speed: 1 min/s to 1 day/s" },
      { keys: ["["], label: "Slower" },
      { keys: ["]"], label: "Faster" },
      { keys: ["B"], label: "Open the briefing" },
      { keys: ["S"], label: "Open the scenarios" },
    ],
  },
  {
    title: "Map",
    items: [
      { keys: ["Arrows"], label: "Pan (hold Shift to go faster)" },
      { keys: ["+", "-", "="], label: "Zoom in and out" },
      { keys: ["N"], label: "North up" },
      { keys: ["H"], label: "Home view" },
      { keys: ["0", "Home"], label: "Reset view" },
      { keys: ["F"], label: "Full screen" },
      { keys: ["/"], label: "Search places" },
      { keys: ["Esc"], label: "Cancel a drag and clear the selection" },
    ],
  },
  {
    title: "Panels",
    items: [
      { keys: ["L"], label: "Layers and pathogens" },
      { keys: ["V"], label: "View and focus city" },
      { keys: ["R"], label: "Regions" },
      { keys: ["K"], label: "Hospitals" },
      { keys: ["P"], label: "Policy levers" },
      { keys: [","], label: "Settings" },
      { keys: ["C"], label: "Colour-blind safe palette on or off" },
      { keys: ["T"], label: "Telemetry strip on or off" },
      { keys: ["?"], label: "This list" },
    ],
  },
];
