/** Satellite label collision. Lower priority labels that collide are hidden. */

export type LabelKind = "selected" | "detection" | "water-point" | "settlement" | "road" | "other";

export type MapLabel = {
  id: string;
  kind: LabelKind;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PlacedLabel = MapLabel & { hidden: boolean };

const PRIORITY: Record<LabelKind, number> = {
  selected: 0,
  detection: 1,
  "water-point": 2,
  settlement: 3,
  road: 4,
  other: 5,
};

export const LABEL_CAP: Record<string, number> = {
  GLOBE: 4,
  CONTINENT: 6,
  COUNTRY: 8,
  REGION: 10,
  CITY: 12,
  STREET: 8,
};

type Rect = { x: number; y: number; width: number; height: number };

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function placeLabels(labels: readonly MapLabel[], band: string, panelRects: readonly Rect[] = []): PlacedLabel[] {
  const cap = LABEL_CAP[band] ?? 8;
  const ordered = [...labels].sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.id.localeCompare(b.id));
  const kept: MapLabel[] = [];
  const placed: PlacedLabel[] = [];
  for (const label of ordered) {
    const underPanel = panelRects.some((panel) => overlaps(label, panel));
    const collides = kept.some((other) => overlaps(label, other));
    const hidden = underPanel || collides || kept.length >= cap;
    if (!hidden) kept.push(label);
    placed.push({ ...label, hidden });
  }
  return placed;
}

export function overlappingPairs(labels: readonly PlacedLabel[]): number {
  const visible = labels.filter((label) => !label.hidden);
  let count = 0;
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      if (overlaps(visible[i]!, visible[j]!)) count += 1;
    }
  }
  return count;
}

/** Detection labels sit beside the box, never on top of it. */
export function detectionLabelBox(box: { x: number; y: number; width: number; height: number }, labelWidth: number, labelHeight: number): { x: number; y: number; width: number; height: number } {
  return {
    x: box.x + box.width + 4,
    y: box.y,
    width: labelWidth,
    height: labelHeight,
  };
}
