import type { NodeSpec } from "./types";
import { LAYER_TITLES } from "./types";

export type Placed = { id: string; x: number; y: number; layer: number; diameter: number };

export type Column = { layer: number; x: number; title: string };

export type Arrow = { id: string; x: number; y: number; label: string };

export type NetworkLayout = {
  diameter: number;
  nodes: Placed[];
  columns: Column[];
  arrows: Arrow[];
  marginX: number;
  marginY: number;
};

const OUTPUT_LABELS: Record<string, string> = {
  "out-1-frame": "frame",
  "out-2-deaths": "deaths",
  "out-3-beds": "beds",
  "out-4-trust": "trust",
  "out-5-score": "score",
  "out-6-audio": "audio",
  "out-7-ui": "UI",
  "out-8-quality": "quality",
};

/** Same registry, same picture. Columns and rows are evenly spaced and centred. */
export function layoutNetwork(
  nodes: NodeSpec[],
  width: number,
  height: number,
  titles: readonly string[] = LAYER_TITLES,
): NetworkLayout {
  const marginX = Math.max(36, width * 0.07);
  const marginY = Math.max(42, height * 0.1);
  const arrowBand = Math.max(72, width * 0.08);
  const left = marginX;
  const right = width - marginX - arrowBand;
  const top = marginY;
  const bottom = height - marginY;
  const layerCount = titles.length;
  const span = Math.max(1, right - left);
  const columns: Column[] = titles.map((title, layer) => ({
    layer,
    title,
    x: left + (span * layer) / (layerCount - 1),
  }));

  const groups = columns.map((column) =>
    nodes.filter((node) => node.layer === column.layer).slice().sort((a, b) => a.id.localeCompare(b.id)),
  );
  const usable = Math.max(1, bottom - top);
  const gaps = groups.map((group) => usable / (group.length + 1));
  const minGap = Math.min(...gaps.filter((gap) => Number.isFinite(gap) && gap > 0), usable);
  const diameter = Math.max(8, Math.min(18, minGap * 0.58));

  const placed: Placed[] = [];
  groups.forEach((group, layer) => {
    const gap = usable / (group.length + 1);
    group.forEach((node, index) => {
      placed.push({
        id: node.id,
        x: columns[layer]!.x,
        y: top + gap * (index + 1),
        layer,
        diameter,
      });
    });
  });

  const arrows: Arrow[] = placed
    .filter((node) => node.layer === layerCount - 1)
    .map((node) => ({
      id: node.id,
      x: node.x,
      y: node.y,
      label: OUTPUT_LABELS[node.id] ?? nodes.find((item) => item.id === node.id)?.label ?? "output",
    }));

  return { diameter, nodes: placed, columns, arrows, marginX, marginY };
}

/** Kept for older checks that only need point positions. */
export function layoutNodes(nodes: NodeSpec[], width: number, height: number): Placed[] {
  return layoutNetwork(nodes, width, height).nodes;
}
