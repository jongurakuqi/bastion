/** The same short menu for a person, a building, or a scenario. Four to six actions. */

export type MenuItem = { id: string; label: string };

export type MenuState = { x: number; y: number; items: MenuItem[] };

export function personActions(): MenuItem[] {
  return [
    { id: "follow", label: "Follow" },
    { id: "trace", label: "Trace infection" },
    { id: "pin", label: "Pin" },
    { id: "share", label: "Share" },
    { id: "report", label: "Report" },
  ];
}

export function openMenu(x: number, y: number, items: MenuItem[]): MenuState {
  return { x, y, items };
}
