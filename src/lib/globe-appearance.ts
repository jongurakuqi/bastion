import type { GlobeImageryMode } from "@/lib/globe-imagery";

/** Atmosphere rim — teal console / soft blue satellite. */
export function globeAtmosphere(mode: GlobeImageryMode) {
  return mode === "satellite"
    ? { color: "#8ec8f0", altitude: 0.17 }
    : { color: "#3eb8cc", altitude: 0.15 };
}

export type NationPaintState = {
  hovered: boolean;
  selected: boolean;
  conflictLayer: boolean;
};

export function nationCapColor(state: NationPaintState): string {
  if (state.conflictLayer) {
    if (state.selected) return "rgba(36, 62, 88, 0.92)";
    if (state.hovered) return "rgba(42, 74, 104, 0.88)";
    return "rgba(16, 26, 40, 0.78)";
  }
  if (state.selected) return "rgba(48, 102, 142, 0.9)";
  if (state.hovered) return "rgba(36, 68, 98, 0.84)";
  return "rgba(22, 34, 50, 0.62)";
}

export function nationStrokeColor(state: NationPaintState): string {
  if (state.selected) return "rgba(94, 234, 212, 0.88)";
  if (state.hovered) return "rgba(126, 184, 255, 0.72)";
  return "rgba(94, 234, 212, 0.22)";
}

export function nationSideColor(state: NationPaintState): string {
  if (state.selected) return "rgba(94, 234, 212, 0.38)";
  if (state.hovered) return "rgba(72, 140, 190, 0.26)";
  return "rgba(48, 72, 96, 0.18)";
}

export function nationAltitude(state: NationPaintState): number {
  if (state.selected) return 0.038;
  if (state.hovered) return 0.017;
  return 0.01;
}

export const GLOBE_LABEL_COLORS = {
  country: "rgba(186, 212, 230, 0.8)",
  countryHover: "rgba(94, 234, 212, 0.95)",
  countrySelected: "rgba(224, 242, 255, 0.98)",
} as const;

export function countryPolygonLabelHtml(name: string, iso3: string): string {
  return `<div style="font-family:ui-monospace,monospace;background:linear-gradient(135deg,rgba(6,12,20,0.96),rgba(10,18,28,0.94));border:1px solid rgba(94,234,212,0.35);padding:7px 11px;color:#c8d8e8;font-size:11px;border-radius:3px;box-shadow:0 4px 16px rgba(0,0,0,0.45)">
    <div style="color:#5eead4;letter-spacing:0.1em;font-weight:600;font-size:11px">${name}</div>
    <div style="opacity:0.5;font-size:9px;margin-top:4px;letter-spacing:0.14em">${iso3}</div>
    <div style="opacity:0.42;font-size:9px;margin-top:3px">Click · double-click streets</div>
  </div>`;
}

type GlobeMaterial = {
  color?: { setHex?: (n: number) => void };
  specular?: { setHex?: (n: number) => void };
  emissive?: { setHex?: (n: number) => void };
  shininess?: number;
  bumpScale?: number;
  emissiveIntensity?: number;
  needsUpdate?: boolean;
};

/** Sphere tint — darkens oceans in dark mode, keeps satellite natural. */
export async function applyGlobeSphereMaterial(
  mat: Record<string, unknown>,
  mode: GlobeImageryMode
): Promise<void> {
  const m = mat as GlobeMaterial;
  const { Color } = await import("three");
  if (mode === "satellite") {
    m.color = new Color(0xe8eef4);
    m.specular = new Color(0x3a5068);
    m.emissive = new Color(0x000000);
    m.emissiveIntensity = 0;
    m.shininess = 10;
    m.bumpScale = 9;
  } else {
    m.color = new Color(0x0e1824);
    m.specular = new Color(0x1e4a62);
    m.emissive = new Color(0x061018);
    m.emissiveIntensity = 0.04;
    m.shininess = 22;
    m.bumpScale = 6;
  }
  m.needsUpdate = true;
}
