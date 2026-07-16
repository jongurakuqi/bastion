/**
 * Global maritime / trade route arcs — OSIRIS-style dense cyan great-circle mesh.
 * Shared by 3D globe (globe.gl arcs) and 2D MapLibre line layers.
 */

export type MaritimeArc = {
  startLat: number;
  startLng: number;
  endLat: number;
  endLng: number;
  /** 0–1 draw order weight for opacity layering */
  weight?: number;
};

/** Major container / trade hubs (lat, lng). */
export const MARITIME_HUBS: Record<string, readonly [number, number]> = {
  NYC: [40.71, -74.01],
  MIA: [25.78, -80.19],
  SAO: [-23.55, -46.63],
  LON: [51.5, -0.13],
  ROT: [51.92, 4.48],
  HAM: [53.55, 9.99],
  FRA: [50.11, 8.68],
  PIR: [37.94, 23.64],
  IST: [41.01, 28.97],
  DXB: [25.2, 55.27],
  MUM: [18.96, 72.87],
  SIN: [1.35, 103.82],
  HKG: [22.32, 114.17],
  SHA: [31.23, 121.47],
  BUS: [35.1, 129.04],
  TOK: [35.68, 139.69],
  SYD: [-33.87, 151.21],
  LAX: [33.74, -118.27],
  SEA: [47.6, -122.33],
  VAN: [49.28, -123.12],
  JKT: [-6.12, 106.85],
  MEL: [-37.81, 144.96],
  CAPE: [-33.92, 18.42],
  SUEZ: [30.0, 32.55],
  PAN: [8.98, -79.52],
  GIB: [36.14, -5.35],
  MALTA: [35.9, 14.51],
  HEL: [60.17, 24.94],
  OSL: [59.91, 10.75],
  NING: [29.87, 121.55],
  QIN: [36.07, 120.38],
  TIAN: [39.04, 117.72],
  KAO: [22.62, 120.28],
  COL: [6.93, 79.85],
  DUB: [25.27, 55.33],
  JED: [21.49, 39.19],
  BAH: [26.23, 50.58],
  VAL: [39.45, -0.32],
  BAR: [41.35, 2.17],
  GEN: [44.41, 8.93],
  MAR: [43.3, 5.37],
  ANTW: [51.23, 4.4],
  LEH: [53.53, 8.58],
  BAL: [39.29, -76.61],
  HOU: [29.76, -95.36],
  CHI: [41.88, -87.63],
  MON: [45.5, -73.57],
  YOK: [35.44, 139.64],
  KOB: [34.68, 135.18],
  KEEL: [25.13, 121.74],
  TAI: [25.03, 121.52],
  MAN: [14.59, 120.98],
  BKK: [13.75, 100.5],
  HCM: [10.77, 106.7],
} as const;

function arc(a: keyof typeof MARITIME_HUBS, b: keyof typeof MARITIME_HUBS, weight = 1): MaritimeArc {
  const [latA, lngA] = MARITIME_HUBS[a];
  const [latB, lngB] = MARITIME_HUBS[b];
  return {
    startLat: latA,
    startLng: lngA,
    endLat: latB,
    endLng: lngB,
    weight,
  };
}

/** Curated mesh — transoceanic trunk + regional feeders (not full cartesian product). */
const MARITIME_ROUTE_PAIRS: [keyof typeof MARITIME_HUBS, keyof typeof MARITIME_HUBS][] = [
  ["NYC", "LON"],
  ["NYC", "ROT"],
  ["NYC", "HAM"],
  ["NYC", "MIA"],
  ["NYC", "BAL"],
  ["NYC", "HOU"],
  ["NYC", "LAX"],
  ["NYC", "SAO"],
  ["LON", "ROT"],
  ["LON", "HAM"],
  ["LON", "FRA"],
  ["LON", "PIR"],
  ["LON", "IST"],
  ["LON", "GIB"],
  ["LON", "DXB"],
  ["LON", "SIN"],
  ["LON", "NYC"],
  ["ROT", "HAM"],
  ["ROT", "ANTW"],
  ["ROT", "LEH"],
  ["ROT", "DXB"],
  ["ROT", "SIN"],
  ["HAM", "LEH"],
  ["HAM", "OSL"],
  ["HAM", "HEL"],
  ["FRA", "GEN"],
  ["FRA", "BAR"],
  ["FRA", "VAL"],
  ["FRA", "SHA"],
  ["PIR", "IST"],
  ["PIR", "SUEZ"],
  ["IST", "SUEZ"],
  ["IST", "DXB"],
  ["DXB", "MUM"],
  ["DXB", "SIN"],
  ["DXB", "JED"],
  ["DXB", "BAH"],
  ["SUEZ", "SIN"],
  ["SUEZ", "MUM"],
  ["SUEZ", "JED"],
  ["GIB", "DXB"],
  ["GIB", "NYC"],
  ["MALTA", "PIR"],
  ["MALTA", "IST"],
  ["SIN", "HKG"],
  ["SIN", "SHA"],
  ["SIN", "TOK"],
  ["SIN", "SYD"],
  ["SIN", "JKT"],
  ["SIN", "BKK"],
  ["SIN", "MUM"],
  ["SIN", "COL"],
  ["HKG", "SHA"],
  ["HKG", "NING"],
  ["HKG", "KAO"],
  ["HKG", "TAI"],
  ["SHA", "NING"],
  ["SHA", "QIN"],
  ["SHA", "TIAN"],
  ["SHA", "TOK"],
  ["SHA", "BUS"],
  ["SHA", "YOK"],
  ["TOK", "YOK"],
  ["TOK", "KOB"],
  ["TOK", "SYD"],
  ["TOK", "LAX"],
  ["TOK", "SEA"],
  ["LAX", "SEA"],
  ["LAX", "VAN"],
  ["LAX", "SHA"],
  ["LAX", "PAN"],
  ["SEA", "VAN"],
  ["PAN", "MIA"],
  ["PAN", "LAX"],
  ["PAN", "HOU"],
  ["MIA", "SAO"],
  ["MIA", "HOU"],
  ["HOU", "LAX"],
  ["SYD", "MEL"],
  ["SYD", "JKT"],
  ["SYD", "SIN"],
  ["SYD", "LAX"],
  ["MEL", "JKT"],
  ["CAPE", "ROT"],
  ["CAPE", "DXB"],
  ["CAPE", "SIN"],
  ["JKT", "SIN"],
  ["BKK", "SIN"],
  ["HCM", "SIN"],
  ["MAN", "HKG"],
  ["COL", "SIN"],
  ["MUM", "SIN"],
  ["MUM", "DXB"],
  ["DUB", "DXB"],
  ["GEN", "VAL"],
  ["GEN", "BAR"],
  ["MAR", "BAR"],
  ["MON", "NYC"],
  ["CHI", "NYC"],
  ["KEEL", "HKG"],
  ["NING", "TOK"],
  ["QIN", "TOK"],
  ["LEH", "ROT"],
  ["HEL", "HAM"],
  ["OSL", "HAM"],
  ["NYC", "DXB"],
  ["LON", "SHA"],
  ["ROT", "NYC"],
  ["HAM", "SIN"],
  ["FRA", "DXB"],
  ["SAO", "ROT"],
  ["SAO", "DXB"],
  ["SAO", "CAPE"],
];

/** Extra ring connections around each hub (short hops) for visual density. */
function regionalFeeders(): MaritimeArc[] {
  const out: MaritimeArc[] = [];
  const ring: (keyof typeof MARITIME_HUBS)[][] = [
    ["NYC", "BAL", "MIA", "HOU", "CHI", "MON"],
    ["LON", "ROT", "HAM", "ANTW", "LEH", "FRA"],
    ["SIN", "HKG", "SHA", "JKT", "BKK", "MUM"],
    ["SHA", "NING", "QIN", "TIAN", "KAO", "TAI"],
    ["TOK", "YOK", "KOB", "BUS"],
    ["LAX", "SEA", "VAN"],
  ];
  for (const group of ring) {
    for (let i = 0; i < group.length; i++) {
      const a = group[i];
      const b = group[(i + 1) % group.length];
      out.push(arc(a, b, 0.65));
    }
  }
  return out;
}

let cachedArcs: MaritimeArc[] | null = null;

export function getMaritimeRouteArcs(): MaritimeArc[] {
  if (cachedArcs) return cachedArcs;
  const seen = new Set<string>();
  const out: MaritimeArc[] = [];
  const push = (a: MaritimeArc) => {
    const key = [
      a.startLat.toFixed(2),
      a.startLng.toFixed(2),
      a.endLat.toFixed(2),
      a.endLng.toFixed(2),
    ].join(":");
    const rev = [
      a.endLat.toFixed(2),
      a.endLng.toFixed(2),
      a.startLat.toFixed(2),
      a.startLng.toFixed(2),
    ].join(":");
    if (seen.has(key) || seen.has(rev)) return;
    seen.add(key);
    out.push(a);
  };
  for (const [a, b] of MARITIME_ROUTE_PAIRS) push(arc(a, b, 1));
  for (const a of regionalFeeders()) push(a);
  cachedArcs = out;
  return out;
}

export function maritimeRoutesGeoJson(): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: getMaritimeRouteArcs().map((r, i) => ({
      type: "Feature",
      properties: { weight: r.weight ?? 1, id: `route-${i}` },
      geometry: {
        type: "LineString",
        coordinates: [
          [r.startLng, r.startLat],
          [r.endLng, r.endLat],
        ],
      },
    })),
  };
}

/** OSIRIS-style cyan arc gradient for globe.gl */
export const OSIRIS_MARITIME_ARC_COLOR = [
  "rgba(56,189,248,0.03)",
  "rgba(125,211,252,0.62)",
  "rgba(56,189,248,0.03)",
] as [string, string, string];

export function maritimeArcStroke(weight = 1): number {
  return 0.18 + weight * 0.22;
}
