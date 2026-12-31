/**
 * Parse a GIBS WMTS GetCapabilities document into the layer list the proxy allows.
 * Layer names and tile matrix sets come from the document. Nothing here is a fixed catalogue.
 */

export type GibsLayer = {
  id: string;
  title: string;
  format: string;
  extension: string;
  tileMatrixSet: string;
  maxZoom: number;
  hasTime: boolean;
  timeDefault: string | null;
  timeRanges: string[];
  template: string;
};

const LAYER_ID = /^[A-Za-z0-9_-]+$/;

function tagText(block: string, tag: string): string | null {
  const re = new RegExp(`<(?:[\\w]+:)?${tag}(?:\\s[^>]*)?>([^<]*)</(?:[\\w]+:)?${tag}>`);
  const match = re.exec(block);
  return match?.[1]?.trim() || null;
}

function attr(block: string, name: string): string | null {
  const re = new RegExp(`${name}=['"]([^'"]+)['"]`);
  return re.exec(block)?.[1] ?? null;
}

function extensionFor(format: string, template: string): string {
  const fromTemplate = /\.([a-z0-9]+)$/i.exec(template)?.[1];
  if (fromTemplate) return fromTemplate.toLowerCase();
  if (format.includes("png")) return "png";
  if (format.includes("jpeg") || format.includes("jpg")) return "jpeg";
  return "jpeg";
}

function maxZoomOf(tileMatrixSet: string): number | null {
  const match = /GoogleMapsCompatible_Level(\d+)$/.exec(tileMatrixSet);
  if (!match) return null;
  return Number(match[1]);
}

/** Split the capabilities document into Layer blocks and keep Web Mercator raster layers. */
export function parseCapabilities(xml: string): GibsLayer[] {
  const layers: GibsLayer[] = [];
  const blocks = xml.split(/<(?:[\w]+:)?Layer[\s>]/).slice(1);
  for (const raw of blocks) {
    const block = raw.split(/<\/(?:[\w]+:)?Layer>/)[0] ?? "";
    const id = tagText(block, "Identifier");
    if (!id || !LAYER_ID.test(id)) continue;
    const tileMatrixSet = tagText(block, "TileMatrixSet");
    if (!tileMatrixSet) continue;
    const maxZoom = maxZoomOf(tileMatrixSet);
    if (maxZoom == null) continue;
    const format = tagText(block, "Format") ?? "image/jpeg";
    const templates = [...block.matchAll(/template=['"]([^'"]+)['"]/g)].map((m) => m[1]!);
    const template =
      templates.find((item) => item.includes("{TileRow}") && item.includes("{Time}")) ??
      templates.find((item) => item.includes("{TileRow}")) ??
      "";
    if (!template) continue;
    const timeDefault = tagText(block, "Default");
    const timeRanges = [...block.matchAll(/<(?:[\w]+:)?Value>([^<]+)<\/(?:[\w]+:)?Value>/g)].map((m) => m[1]!.trim());
    const hasTime = Boolean(timeDefault && /^\d{4}-\d{2}-\d{2}/.test(timeDefault));
    layers.push({
      id,
      title: tagText(block, "Title") ?? id,
      format,
      extension: extensionFor(format, template),
      tileMatrixSet,
      maxZoom,
      hasTime,
      timeDefault: hasTime ? timeDefault : null,
      timeRanges: hasTime ? timeRanges : [],
      template,
    });
  }
  return layers;
}

export function layerById(layers: readonly GibsLayer[], id: string): GibsLayer | null {
  return layers.find((layer) => layer.id === id) ?? null;
}

export function isAllowedLayer(layers: readonly GibsLayer[], id: string): boolean {
  return LAYER_ID.test(id) && layers.some((layer) => layer.id === id);
}
